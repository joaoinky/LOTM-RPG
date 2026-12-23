import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8').trimEnd();
const rules = JSON.parse(read('src/shared/rules.json'));
const cards = rules.paths.map((p) => '### ' + p.name + ' · Sequência 9\n\n' + [p.role, p.power, p.limit].join(' '));
const revision = rules.version + '+' + createHash('sha256').update(JSON.stringify(rules)).digest('hex').slice(0, 12);
const catalog = JSON.parse(read('src/worker/artifacts.json'));
const inventory = catalog.filter((a) => a.status !== 'example');
const archiveVersion = createHash('sha256').update(JSON.stringify(catalog)).digest('hex').slice(0, 12);
const factions=JSON.parse(read('src/worker/factions.json'));
const factionVersion=createHash('sha256').update(JSON.stringify(factions)).digest('hex').slice(0,12);
const toolkit=JSON.parse(read('src/worker/toolkit.json'));
const toolkitVersion=createHash('sha256').update(JSON.stringify(toolkit)).digest('hex').slice(0,12);
const coverage =
  'Oficina · '+toolkitVersion+' · '+toolkit.scenes.length+' cenas e '+toolkit.regions.length+' contextos originais. '+
  'Facções · '+factionVersion+' · '+factions.length+' modelos privados de campanha. '+
  'Acervo do Livro 1 · ' +
  archiveVersion +
  ' · ' +
  inventory.length +
  ' fichas, ' +
  inventory.filter((a) => a.primary).length +
  ' com menção direta localizada. Referências parciais, sem garantia de cobertura total.';
const section = rules.paths
  .map(({ name, eight }) =>
    [
      '#### ' + name + ' → ' + eight.name + ' (' + eight.original + ')',
      '**Tema da obra.** ' + eight.theme,
      '**Regra da Mesa.** ' + eight.power + ' ' + eight.limit,
    ].join('\n\n'),
  )
  .join('\n\n');
const manualPath = new URL('../docs/MESTRE.md', import.meta.url);
const currentManual = readFileSync(manualPath, 'utf8');
const block = /<!-- cards:start -->[\s\S]*?<!-- cards:end -->/;
if (!block.test(currentManual)) throw new Error('Faltam os marcadores de fichas no manual.');
const manual = currentManual.replace(
  block,
  () => '<!-- cards:start -->\nRegras ' + revision + '\n\n' + coverage + '\n\n' + section + '\n<!-- cards:end -->',
);
const target = new URL('../docs/MESTRE-IA.md', import.meta.url);
const output =
  [
    '<!-- Gerado por npm run guides. Edite IA-FONTE.md, MESTRE.md e src/shared/rules.json. -->',
    read('docs/IA-FONTE.md'),
    '## Regras da Mesa · versão ' + revision,
    'Digestão necessária para 9 → 8 — ' + rules.marks + ' marcas confirmadas.',
    ...rules.table,
    ...cards,
    '## Anexo privado · manual e piloto com solução',
    manual.trimEnd(),
    '## Fim do prompt copiável',
  ].join('\n\n') + '\n';
// JSON é importado exclusivamente pelo Worker. O navegador solicita um documento por vez.
const serverPath = new URL('../src/worker/manuals.json',import.meta.url);
const documents = JSON.stringify({manual, prompt:output},null,2)+'\n';
if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(target, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (current !== output || manual !== currentManual || readFileSync(serverPath,'utf8') !== documents) {
    console.error('Guias desatualizados. Revise os guias e rode npm run guides.');
    process.exitCode = 1;
  }
} else {
  if (manual !== currentManual) writeFileSync(manualPath, manual);
  writeFileSync(target, output);
  writeFileSync(serverPath,documents);
}
