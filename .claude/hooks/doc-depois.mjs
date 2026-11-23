// Gatilho do Claude Code (PostToolUse, ferramenta Skill): quando a skill writing-plans ou process-doc é usada,
// lembra de rodar a documentation-and-adrs no fim, para registrar as decisões do plano/manual.
let txt = '';
process.stdin.on('data', d => (txt += d));
process.stdin.on('end', () => {
  let skill = '';
  try { skill = String((JSON.parse(txt).tool_input || {}).skill || ''); } catch (e) { return; }
  if (!/(^|:)(writing-plans|process-doc)$/.test(skill)) return;
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: `Gatilho do projeto WMS: a skill "${skill}" foi usada. Quando o plano/manual estiver pronto, rode a skill documentation-and-adrs para registrar as decisões tomadas (o que foi decidido, por quê e o que foi descartado), em docs/decisoes/, antes de encerrar a tarefa.`
    }
  }));
});
