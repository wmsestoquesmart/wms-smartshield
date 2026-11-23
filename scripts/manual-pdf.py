# Gera docs/Manual-do-WMS.pdf a partir de docs/manual/*.md (usa o Chrome instalado).
# Uso: python scripts/manual-pdf.py . docs/Manual-do-WMS.pdf   (precisa: pip install markdown playwright)
import re, sys, pathlib, markdown
from playwright.sync_api import sync_playwright

repo = pathlib.Path(sys.argv[1])
saida = pathlib.Path(sys.argv[2])
man = sorted((repo / 'docs' / 'manual').glob('*.md'))

def slug(nome):
    return 'cap-' + nome.split('-', 1)[0]

caps = []
for f in man:
    t = f.read_text(encoding='utf-8')
    titulo = t.splitlines()[0].lstrip('# ').strip()
    # links entre capítulos viram âncoras internas; links para fora viram texto
    def link(m):
        txt, alvo = m.group(1), m.group(2)
        if alvo.startswith('http'):
            return m.group(0)
        arq = alvo.split('#')[0]
        if arq and (repo / 'docs' / 'manual' / arq).exists():
            return f'[{txt}](#{slug(arq)})'
        if not arq:
            return txt
        return txt
    t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', link, t)
    t = re.sub(r'Veja (a )?decisão[^.]*\.', '', t)
    t = re.sub(r'^ {2,3}(- )', r'    \1', t, flags=re.M)  # sublista: o conversor exige 4 espaços
    corpo = markdown.markdown('\n'.join(t.splitlines()[1:]), extensions=['tables', 'sane_lists'])
    corpo = corpo.replace('<h2', '<h3').replace('</h2>', '</h3>')
    caps.append((slug(f.name), titulo, corpo))

intro = markdown.markdown("""
O WMS é o sistema que organiza o que acontece **dentro do estoque** da Smart Shield: onde cada produto fica,
a separação e a conferência dos pedidos, as contagens, as saídas sem nota e a chegada de mercadoria.

**O estoque oficial é sempre o do Bling.** O WMS lê o saldo de lá e lança as entradas e saídas lá; ele nunca guarda um saldo próprio.
As quantidades por prateleira que o WMS mostra servem só para achar os produtos.

O caminho de um pedido:

1. O pedido entra no Bling e aparece sozinho na **Separação** do WMS (a busca roda a cada 2 minutos).
2. Alguém separa nas prateleiras, bipando a etiqueta de cada endereço.
3. Na bancada, confere bipando os produtos e confirma o brinde.
4. Ao concluir, a etiqueta de envio e a DANFE saem na impressora da bancada, o Bling muda a situação e a planilha PEDIDOS marca PEDIDO PRONTO.

Onde abrir:

- **Computador:** https://wms-smartshield.vercel.app
- **Celular Android:** app WMS (https://wms-smartshield.vercel.app/WMS-Smart-Shield.apk)

Regras que valem em todo o sistema:

- Operador não muda o estoque do Bling sozinho: saídas, entradas e diferenças de contagem esperam um admin aprovar.
- Ajustes lançam **a diferença**, nunca o total, para não apagar vendas feitas no meio do caminho.
- Todo lançamento no Bling vai com valor zero, para não mexer no custo médio.
- Caixa de película é um kit no Bling: tudo o que entra ou sai dela cai nos filmes.
""", extensions=['sane_lists'])

sumario = ''.join(f'<li><a href="#{s}">{t}</a></li>' for s, t, _ in caps)
cap_html = ''.join(f'<section class="cap" id="{s}"><div class="num">Capítulo {i}</div><h2>{t}</h2>{c}</section>'
                   for i, (s, t, c) in enumerate(caps, 1))

css = """
@page { size: A4; margin: 18mm 16mm 20mm; }
* { box-sizing: border-box; }
body { font-family: 'Segoe UI', Arial, sans-serif; color: #1d2430; font-size: 10.5pt; line-height: 1.5; margin: 0; }
.capa { height: 255mm; display: flex; flex-direction: column; justify-content: center; page-break-after: always; }
.capa .marca { color: #0b6b4f; font-weight: 700; letter-spacing: .14em; font-size: 11pt; }
.capa h1 { font-size: 34pt; line-height: 1.1; margin: 10px 0 14px; }
.capa p { font-size: 13pt; color: #4a5566; max-width: 120mm; }
.capa .data { margin-top: 40px; font-size: 10pt; color: #6b7585; }
.sum { page-break-after: always; }
.sum h2, .cap h2 { font-size: 20pt; margin: 0 0 12px; color: #0b6b4f; }
.sum ol { font-size: 12pt; line-height: 2; padding-left: 20px; }
.sum a { color: #1d2430; text-decoration: none; }
.intro { page-break-after: always; }
.cap { page-break-before: always; }
.num { text-transform: uppercase; letter-spacing: .12em; font-size: 8.5pt; color: #6b7585; font-weight: 600; }
h3 { font-size: 13pt; margin: 20px 0 6px; color: #1d2430; border-bottom: 1px solid #dfe4ea; padding-bottom: 3px; page-break-after: avoid; }
p, li { orphans: 3; widows: 3; }
ul, ol { padding-left: 20px; } li { margin: 2px 0; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; font-size: 9.5pt; page-break-inside: auto; }
tr { page-break-inside: avoid; }
th { background: #eef3f1; text-align: left; }
th, td { border: 1px solid #d3dae2; padding: 5px 7px; vertical-align: top; }
code { font-family: Consolas, monospace; background: #f1f3f6; padding: 0 3px; border-radius: 3px; font-size: 9.5pt; }
blockquote { margin: 10px 0; padding: 8px 12px; background: #fff4e5; border-left: 4px solid #e08a00; }
blockquote p { margin: 0; }
a { color: #0b6b4f; }
"""

html = f"""<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Manual do WMS Smart Shield</title><style>{css}</style></head><body>
<div class="capa"><div class="marca">SMART SHIELD</div><h1>Manual do WMS</h1>
<p>Como usar o sistema de estoque no dia a dia: separação, conferência, contagem, endereços, recebimento e administração.</p>
<div class="data">Versão de {__import__('datetime').date.today():%d/%m/%Y}</div></div>
<div class="sum"><h2>Sumário</h2><ol><li><a href="#intro">Como o WMS funciona</a></li>{sumario}</ol></div>
<section class="intro" id="intro"><div class="num">Introdução</div><h2 style="font-size:20pt;color:#0b6b4f;margin:0 0 12px">Como o WMS funciona</h2>{intro}</section>
{cap_html}</body></html>"""

import tempfile
tmp = pathlib.Path(tempfile.gettempdir()) / 'manual-wms.html'
tmp.write_text(html, encoding='utf-8')
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page()
    pg.goto(tmp.as_uri())
    pg.pdf(path=str(saida), format='A4', print_background=True, display_header_footer=True,
           header_template='<span></span>',
           footer_template='<div style="width:100%;font-size:8px;color:#8a93a0;padding:0 16mm;display:flex;justify-content:space-between"><span>Manual do WMS · Smart Shield</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
           margin={'top': '18mm', 'bottom': '20mm', 'left': '16mm', 'right': '16mm'})
    b.close()
print('ok', saida)
