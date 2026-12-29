"""Teste da tela nova (fetch -> servidor local com Postgres + Bling simulado). Rode depois de `node devserver.mjs`."""
import asyncio, pathlib, re
from playwright.async_api import async_playwright, expect
O = 'http://localhost:8787'
OUT = pathlib.Path(__file__).parent / 'shots'; OUT.mkdir(exist_ok=True)
async def shot(pg, n): await pg.screenshot(path=str(OUT / f'{n}.png'), full_page=True)
async def menu(pg, item):
    """Celular: Início e até 3 atalhos (pelas telas da pessoa) ficam na barra de baixo; o resto abre pelo "Mais" (painel acima da barra).
    Dentro de uma tarefa (contar, pedido, conferir) a barra some: volta primeiro pela seta."""
    if not await pg.locator('#barra').is_visible(): await pg.click('#back'); await expect(pg.locator('#barra')).to_be_visible()
    if await pg.locator(f'[data-barra={item}]').count(): return await pg.click(f'[data-barra={item}]')  # a barra muda conforme as telas da pessoa
    await pg.click('#bmais'); await expect(pg.locator('#gaveta.on')).to_be_visible()
    await pg.click('#msair' if item == 'sair' else f'[data-menu={item}]')

async def main():
    async with async_playwright() as p:
        chrome = '/usr/bin/google-chrome'
        b = await (p.chromium.launch(executable_path=chrome) if pathlib.Path(chrome).exists() else p.chromium.launch(channel='chrome'))
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        # "Bling" de mentira: a tela de autorizar devolve direto para o retorno do servidor
        async def bling_auth(route):
            st = re.search(r'state=(\w+)', route.request.url).group(1)
            await route.fulfill(status=302, headers={'Location': f'{O}/api?code=CODE&state={st}'})
        await ctx.route('https://www.bling.com.br/**', bling_auth)

        await pg.goto(O); await expect(pg.locator('#go')).to_be_visible()
        await pg.fill('#nome', 'Danilo'); await pg.fill('#pin', '1234'); await pg.click('#go')
        await expect(pg.locator('#dApr')).to_be_visible(); await shot(pg, '01_home_admin')
        await menu(pg, 'admin'); await expect(pg.locator('#cid')).to_be_visible()
        await pg.fill('#cid', 'CID'); await pg.fill('#csec', 'SEC'); await pg.click('#salvar')
        await expect(pg.locator('#conectar')).to_be_enabled()
        await pg.click('#conectar')
        async with ctx.expect_page() as nova: await pg.click('a.btn[target=_blank]')
        np = await nova.value; await np.wait_for_load_state()
        assert '?bling=ok' in np.url or np.url.rstrip('/') == O, np.url
        await expect(np.locator('#toast')).to_contain_text('Bling conectado'); await shot(np, '02_volta_bling')
        assert 'bling=' not in np.url, 'limpa a URL depois de mostrar o aviso'
        await np.close()
        await pg.click('[data-t=bling]'); await expect(pg.locator('.ok', has_text=re.compile('Conectado|Funcionando')).first).to_be_visible()
        assert await pg.locator('[data-t]').count() == 2, 'Administração só com Integrações e Usuários'
        await menu(pg, 'produtos'); await pg.click('#titcfg'); await expect(pg.locator('#ttl')).to_have_text('Ajustes dos Produtos'); await pg.click('#sync'); await expect(pg.locator('#toast')).to_contain_text('6 produtos sincronizados', timeout=60000)
        await expect(pg.locator('text=Última sincronização com o Bling')).to_be_visible(); await shot(pg, '03_sync')
        await expect(pg.locator('#lig')).to_contain_text('Ligar os 6')
        await pg.fill('#pf', 'cabo'); await expect(pg.locator('#lig')).to_contain_text('Ligar os 1')
        assert await pg.evaluate("document.activeElement.id") == 'pf', 'filtro mantém o foco ao digitar'
        await pg.fill('#pf', ''); await pg.click('#lig'); await expect(pg.locator('#toast')).to_contain_text('6 produtos ligados')
        await pg.click('[data-pid]:first-of-type >> nth=0'); await pg.wait_for_timeout(600)
        await pg.click('#afil'); await pg.click('#filtros [data-fv=off]'); await pg.click('#flok'); await pg.wait_for_timeout(300); await expect(pg.locator('[data-pid]')).to_have_count(1); await shot(pg, '03b_produtos')
        await pg.locator('[data-pid]').first.check(); await pg.wait_for_timeout(600)
        await pg.click('#afil'); await pg.click('#filtros [data-fv=on]'); await pg.click('#flok'); await pg.wait_for_timeout(300); await expect(pg.locator('[data-pid]')).to_have_count(6)
        await menu(pg, 'admin'); await pg.click('[data-t=users]'); await pg.fill('#nn', 'Eduardo'); await pg.fill('#np', '4321'); await pg.click('#add')
        await expect(pg.locator('.urow', has_text='Eduardo')).to_be_visible()
        # Contagem e Recebimento não vêm mais no padrão do operador (03/12/2026): o admin liga para o Eduardo contar
        await pg.evaluate("(async () => { const e = (await call('usuarios')).find(u => u.nome === 'Eduardo'); await call('salvarUsuario', { id: e.id, permissoes: ['separar', 'receb', 'saida', 'estoque', 'contagem', 'end', 'produtos'] }); })()")
        await menu(pg, 'separar'); await pg.click('#titcfg'); await expect(pg.locator('#ttl')).to_have_text('Ajustes da Separação'); await shot(pg, '04a_ajustes_separacao')
        # "Situações que entram": escolher na janela grava na hora (29/12/2026: antes dava erro de JavaScript e não salvava); depois desfaz
        await pg.click('#sitesc'); await pg.get_by_role('checkbox', name='Em aberto').click(); await pg.get_by_role('button', name='Pronto').click()
        await expect(pg.locator('#sitesc')).to_contain_text('1 de'); await expect(pg.locator('#toast')).to_contain_text('Situações salvas')
        await pg.click('#sitesc'); await pg.get_by_role('checkbox', name='Em aberto').click(); await pg.get_by_role('button', name='Pronto').click(); await expect(pg.locator('#sitesc')).to_contain_text('0 de')
        await expect(pg.locator('#coletas')).to_have_count(0); await pg.click('[data-t=avisos]')  # horários de coleta na aba Avisos (05/12/2026)
        # horários de coleta (04/12/2026): mudar a hora salva na hora; "Voltar aos horários de 04/12/2026" desfaz
        await expect(pg.locator('#coletas')).to_contain_text('Horários de coleta'); await expect(pg.locator('[data-cgf="1"]')).to_contain_text('Correios')
        await pg.fill('[data-cht="1.0"]', '09:45'); await expect(pg.locator('#toast')).to_contain_text('Horários de coleta salvos')  # o fill do campo de hora já dispara o change
        await expect(pg.locator('[data-cht="1.0"]')).to_have_value('09:45'); await pg.wait_for_timeout(400); await shot(pg, '04c_horarios_coleta')
        await pg.click('#colpadrao'); await pg.click('#csim'); await expect(pg.locator('#toast')).to_contain_text('de volta'); await expect(pg.locator('[data-cht="1.0"]')).to_have_value('10:00')
        # minutos do alarme antes da coleta (05/12/2026): 45 no 1º aviso salva; vazio no 2º e 3º = um aviso só; volta a 30 e 10
        await expect(pg.locator('#alarmecol')).to_be_visible(); await expect(pg.locator('#satraso')).to_be_visible()
        await expect(pg.locator('#cam0')).to_have_value('30'); await expect(pg.locator('#cam1')).to_have_value('10')
        await pg.fill('#cam0', '45'); await pg.locator('#cam0').dispatch_event('change'); await expect(pg.locator('#toast')).to_contain_text('Alarme 45 e 10 min')
        await pg.wait_for_timeout(300); await shot(pg, '04d_alarme_coleta_minutos')
        await pg.fill('#cam0', '30'); await pg.locator('#cam0').dispatch_event('change'); await expect(pg.locator('#toast')).to_contain_text('Alarme 30 e 10 min')
        await pg.click('[data-t=brindes]'); await pg.click('#mais')
        await pg.fill('td input[data-k=texto]', 'Plaquinha'); await pg.fill('td input[data-k=codigo]', 'PLAQUINHA'); await pg.click('#salvar')
        await expect(pg.locator('#toast')).to_contain_text('Brindes salvos')
        await menu(pg, 'contagem'); await pg.click('#titcfg'); await expect(pg.locator('#pd')).to_be_visible(); await shot(pg, '04b_ajustes_contagem')
        await menu(pg, 'admin'); await pg.click('[data-t=bling]'); await expect(pg.locator('.integ .code').nth(-2)).to_contain_text('/api'); await shot(pg, '04_ext')
        # operador
        await menu(pg, 'sair'); await pg.click('text=Eduardo')
        for k in '4321': await pg.click(f'[data-k="{k}"]')
        await pg.click('[data-k="ok"]'); await expect(pg.locator('#dSep')).to_be_visible()
        await menu(pg, 'saida'); await pg.fill('#cod', '7898976428323'); await pg.press('#cod', 'Enter')
        await expect(pg.locator('.sel')).to_contain_text('CABO USB-C')
        await pg.click('[data-qdqtd="1"]'); await pg.click('[data-m="Uso interno"]'); await pg.click('#dar')
        await expect(pg.locator('#conf')).to_contain_text('sem nota fiscal'); await shot(pg, '05a_confirma_saida'); await pg.click('#csim')
        await expect(pg.locator('#toast')).to_contain_text('enviada para aprovação')
        await expect(pg.locator('#hist .it').first).to_contain_text('CB-1-CC'); await shot(pg, '05_saida_hist')
        # pesquisa: recentes ao tocar no campo vazio; resultados enquanto digita (sem Enter), ignorando hífen
        await pg.click('#cod'); await expect(pg.locator('.sug')).to_contain_text('Pesquisas recentes'); await expect(pg.locator('.sug .o').first).to_contain_text('CABO USB-C')
        await shot(pg, '05b_recentes')
        await pg.fill('#cod', ''); await pg.type('#cod', 'usb c cabo'); await expect(pg.locator('.sug .o').first).to_contain_text('CABO USB-C'); await shot(pg, '05c_digitando')
        await pg.locator('.sug .o').first.click(); await expect(pg.locator('#res .sel')).to_contain_text('CABO USB-C')
        await pg.fill('#cod', 'xyzxyz'); await expect(pg.locator('.sug')).to_contain_text('Nenhum produto')
        await menu(pg, 'contagem'); await expect(pg.locator('[data-c]').first).to_be_visible()
        idx = await pg.evaluate("LISTA.findIndex(x=>x.codigo==='FPRCEL-HD')")
        await pg.click(f'[data-c="{idx}"]'); await pg.click('#ok'); await expect(pg.locator('#conf')).to_contain_text('Contou zero')
        await pg.click('#cnao'); await expect(pg.locator('#resultado')).to_be_empty()
        await expect(pg.locator('#app')).to_contain_text('CAIXA DE PELÍCULA'); await pg.fill('#cx', '8'); await pg.dispatch_event('#cx', 'input')  # filme conta em caixas
        await expect(pg.locator('#tot')).to_have_text('400')
        await pg.click('#ok'); await expect(pg.locator('#resultado')).to_contain_text('aprovação'); await shot(pg, '06_contagem_pendente')
        await expect(pg.locator('#resultado')).to_contain_text(re.compile('Contar o próximo|Contagem de hoje terminada')); await expect(pg.locator('#fcont')).to_be_hidden()  # segue para o próximo sem voltar à lista
        # admin aprova
        await menu(pg, 'sair'); await pg.click('text=Danilo')
        await pg.keyboard.type('1234'); await pg.keyboard.press('Enter')  # PIN pelo teclado do PC
        await expect(pg.locator('#dApr')).to_have_text('2')  # contagem + saída do operador
        await menu(pg, 'aprov'); await expect(pg.locator('[data-ap]')).to_have_count(2); await shot(pg, '07_aprovacoes')
        await expect(pg.locator('.pc.conta')).to_contain_text('Contagem do dia')  # de onde veio a contagem
        await pg.locator('[data-ap]').first.click(); await expect(pg.locator('#conf')).to_contain_text('Lançar ajuste'); await pg.click('#csim')
        await expect(pg.locator('[data-ap]')).to_have_count(1)
        # Recusar pede confirmação e motivo (sem motivo não recusa)
        await pg.click('[data-rj]'); await expect(pg.locator('#conf')).to_contain_text('Recusar esta saída'); await pg.click('#csim')
        await expect(pg.locator('#toast')).to_contain_text('Escolha o motivo'); await expect(pg.locator('#conf [data-rjm]').first).to_be_visible()
        await pg.click('#conf [data-rjm="Quantidade errada"]'); await shot(pg, '07b_recusar_motivo'); await pg.click('#csim')
        await expect(pg.locator('text=Nada esperando aprovação')).to_be_visible()
        await menu(pg, 'saida'); await expect(pg.locator('#hist .it').first).to_contain_text('Eduardo'); await shot(pg, '08_historico_saidas')  # admin vê de todos
        await expect(pg.locator('#histmais')).to_be_hidden()
        await pg.fill('#cod', 'CXCELHD50'); await pg.press('#cod', 'Enter')  # caixa e filme são um item só: nome da caixa, baixa em filmes
        await expect(pg.locator('#res .sel')).to_contain_text('CAIXA DE PELÍCULA'); await expect(pg.locator('#res .sel')).to_contain_text('FPRCEL-HD')
        await pg.click('[data-qdqtd="1"]'); await expect(pg.locator('#qtdeq')).to_contain_text('100 filmes'); await expect(pg.locator('#dar')).to_contain_text('2 cx (100 filmes)')
        await pg.click('[data-unqtd="un"]'); await expect(pg.locator('#qtd')).to_have_value('100'); await pg.click('[data-unqtd="cx"]'); await shot(pg, '08d_saida_caixas')
        assert await pg.locator('[data-menu=rel]').count() == 0, 'relatório de perdas saiu do menu'
        # entrada e acerto de saldo (admin)
        await menu(pg, 'estoque'); await pg.fill('#cod', 'CB-1-CC'); await pg.press('#cod', 'Enter')
        await expect(pg.locator('.saldobox .saldo')).to_be_visible(); s0 = int(await pg.locator('.saldobox .saldo').inner_text())
        await pg.click('[data-modo=entrada]'); await pg.evaluate("document.querySelector('#cod').dataset.fica = '1'"); await pg.click('[data-qdqtd="1"]')
        assert await pg.evaluate("document.querySelector('#cod').dataset.fica === '1'"), 'o + não redesenha a tela (não pisca)'
        await pg.click('[data-qdqtd="-1"]'); await pg.click('[data-qdqtd="1"]'); await pg.click('[data-m="Devolução de cliente"]'); await pg.click('#lanca')
        await expect(pg.locator('#conf')).to_contain_text('+2'); await shot(pg, '08a_entrada_confirma'); await pg.click('#csim')
        await expect(pg.locator('.saldobox .saldo')).to_have_text(str(s0 + 2)); await expect(pg.locator('#hist .it').first).to_contain_text('+2')
        await pg.click('[data-modo=acerto]'); await pg.fill('#novo', str(s0 - 1)); await expect(pg.locator('#dif')).to_contain_text('saída de 3')
        await pg.click('[data-am="Inventário / conferência"]'); await pg.click('#acerta'); await expect(pg.locator('#conf')).to_contain_text('saída de 3'); await expect(pg.locator('#conf')).to_contain_text('Inventário'); await pg.click('#csim')
        await expect(pg.locator('.saldobox .saldo')).to_have_text(str(s0 - 1)); await shot(pg, '08b_acerto')
        # caixa de película: vira o filme (estoque físico)
        await pg.fill('#cod', 'CXCELHD50'); await pg.press('#cod', 'Enter')
        await expect(pg.locator('#res .sel')).to_contain_text('CAIXA DE PELÍCULA')
        await pg.click('[data-modo=entrada]'); await pg.fill('#qtd', '2'); await pg.dispatch_event('#qtd', 'change'); await expect(pg.locator('#qtdeq')).to_contain_text('100 filmes')
        await expect(pg.locator('.saldobox')).to_contain_text('cx')
        await shot(pg, '08c_caixa_vira_filme')
        # Endereços: produto sem endereço pode ser guardado ali mesmo
        await pg.evaluate("call('gerarEnderecos', { rua: 1, profundidades: 2, niveis: 2, lados: ['LA'] })")
        await menu(pg, 'end'); await pg.click('[data-ea=onde]'); await pg.fill('#cod', 'LIMPATELA250'); await pg.press('#cod', 'Enter')
        await expect(pg.locator('.guardar')).to_contain_text('ainda não tem endereço'); await shot(pg, '09_guardar_sem_endereco')
        await pg.fill('#gEnd', 'r1 la p1 1'); await pg.fill('#gQtd', '5'); await pg.click('#gOk')
        await expect(pg.locator('#eb .end').first).to_have_text('R1-LA-P1-1'); await expect(pg.locator('.guardar')).to_have_count(0)
        # Mapa (planta de cima): a prateleira R1-LA-P1 tem 1 de 2 níveis com produto; tocar abre o painel com os níveis
        await pg.click('[data-ea=mapa]'); await expect(pg.locator('.pl-b[data-baia="R1-LA-P1"]')).to_have_class(re.compile('parte'))
        await pg.click('.pl-b[data-baia="R1-LA-P1"]'); await expect(pg.locator('#plp .pl-niv')).to_have_count(2)
        await expect(pg.locator('#plp')).to_contain_text('5 un'); await shot(pg, '09b_mapa_planta')
        # recarregar a página mantém a sessão
        # cor única (03/12/2026): sem escolha de cor em Configurações; o botão é o laranja da marca
        await menu(pg, 'config'); await expect(pg.locator('#cores')).to_have_count(0)
        assert await pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--acc').trim()") == '#ff4e00', 'botão laranja'
        # Notificações (04/12/2026): o alarme do horário de coleta liga/desliga neste aparelho; a faixa aparece por cima e some no OK
        await expect(pg.locator('#cfcol')).to_be_checked(); await pg.click('label:has(#cfcol)'); await expect(pg.locator('#toast')).to_contain_text('desligado')
        assert await pg.evaluate("localStorage.getItem('wms_coleta')") == '0'
        await pg.click('label:has(#cfcol)'); await expect(pg.locator('#cfcol')).to_be_checked(); assert await pg.evaluate("localStorage.getItem('wms_coleta')") is None
        assert isinstance(await pg.evaluate("call('coletaHoje', {}).then(r => r.marcos)"), list)
        await pg.evaluate("alarmeColeta([{ chave: 'teste|Correios|14:30|10', titulo: 'Coleta Correios às 14:30', texto: 'Faltam 10 min · 5 pedidos (3 sem conferir)', tag: 'coleta|teste' }])")
        await expect(pg.locator('#colalarme')).to_contain_text('Faltam 10 min'); await expect(pg.locator('#colver')).to_be_visible(); await shot(pg, '19_alarme_coleta')
        await pg.click('#colok'); await expect(pg.locator('#colalarme')).to_have_count(0)
        # o aviso novo da mesma coleta troca o anterior; o que venceu sai sozinho (aparelho que ninguém toca)
        await pg.evaluate("""(() => { const em = new Date(Date.now() + 9 * 60000).toISOString(), ve = new Date(Date.now() - 60000).toISOString();
          alarmeColeta([{ chave: 'x|Braspress|14:15|abre', grupo: 'Braspress', em, titulo: 'Já pode pedir a coleta da Braspress', texto: 'Pedir até as 14:15' }], true);
          alarmeColeta([{ chave: 'x|Braspress|14:15|15', grupo: 'Braspress', em, titulo: 'Coleta Braspress às 14:15', texto: 'Faltam 9 min' }], true);
          alarmeColeta([{ chave: 'x|Correios|10:00|10', grupo: 'Correios', em: ve, titulo: 'Coleta Correios às 10:00', texto: 'Faltam 1 min' }], true); })()""")
        await expect(pg.locator('#colalarme .ca-c > div')).to_have_count(2); await expect(pg.locator('#colalarme')).not_to_contain_text('Já pode pedir')
        await pg.evaluate("vencerFaixaColeta()"); await expect(pg.locator('#colalarme .ca-c > div')).to_have_count(1); await expect(pg.locator('#colalarme')).to_contain_text('Braspress às 14:15')
        await pg.click('#colok'); await expect(pg.locator('#colalarme')).to_have_count(0)
        await pg.click('#marca'); await expect(pg.locator('#dSep')).to_be_visible()
        await expect(pg.locator('#dMov')).to_contain_text('Cabo USB-C'); await expect(pg.locator('[data-go=estoque]')).to_be_visible()  # Início: últimas entradas
        await pg.reload(); await expect(pg.locator('#dApr')).to_be_visible()
        # etiqueta dos Correios em ZPL (textos e códigos em comandos): desenha, e um leitor de verdade lê os códigos de volta; comando desconhecido dá erro
        zpl = '^XA^PW799^LL1120^FO8,8^GB783,1104,2^FS^FT284,224^BXN,5,200,40,40,1,\\5f,1^FH\\^FD' + '0123456789' * 8 + 'AP918 PAC-00.000000^FS^BY3,3,144^FT48,512^BCN,,N,N^FH\\^FD>:AP123456789BR^FS^LRY^FO10,601^GB304,40,40^FS^LRN^FT0,632^A0N,31,30^FB320,1,8,C^FH\\^FDDESTINAT\\B5RIO^FS^BY4,3,144^FT48,959^BCN,,N,N^FH\\^FD>;12345678^FS^XZ'
        lidos = await pg.evaluate('''async zpl => { const [u] = await etiquetaZplImgs(btoa(zpl)), im = new Image(); im.src = u; await im.decode(); await carregarScript('html5-qrcode.min.js');
          const d = document.createElement('div'); d.id = 'lz'; document.body.appendChild(d); const out = [];
          for (const [x, y, w, h] of [[269, 9, 230, 230], [14, 372, 720, 130], [14, 819, 720, 130]]) { const cv = document.createElement('canvas'); cv.width = w * 3; cv.height = h * 3; cv.getContext('2d').drawImage(im, x * 3, y * 3, w * 3, h * 3, 0, 0, w * 3, h * 3);
            const b = await new Promise(s => cv.toBlob(s)); out.push(await new Html5Qrcode('lz', { formatsToSupport: [5, 6] }).scanFile(new File([b], 'a.png', { type: 'image/png' }), false)); }
          d.remove(); let er = ''; try { await etiquetaZplImgs(btoa('^XA^FO1,1^BQN,2,5^FDx^FS^XZ')); } catch (e) { er = e.message; } return [...out, er]; }''', zpl)
        assert lidos[:3] == ['0123456789' * 8 + 'AP918 PAC-00.000000', 'AP123456789BR', '12345678'], lidos; assert 'imprima pelo Bling' in lidos[3], lidos
        print('erros no navegador:', errs)
        assert not errs, errs
        await b.close()
asyncio.run(main())
