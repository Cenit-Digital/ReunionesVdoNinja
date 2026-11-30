import { appendFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from './ci-scope.mjs';

export function planPruebas(evento, base, head) {
  const plan = run(['--event', evento, '--base', base || 'none', '--head', head || 'none', '--config', 'scripts/ci/mapa.json']);
  if (plan.mode === 'affected' && !plan.tests.every(file => /^tests\/[a-z-]+\.test\.mjs$/.test(file) && existsSync(file))) {
    return { mode: 'full', reason: 'missing-test', tests: [], families: [] };
  }
  return plan;
}

// Conservar los disparadores históricos de publicación de Imagen, independientemente del modo de verificación.
export function publicar(evento, ref, base, head, cwd = process.cwd()) {
  if (ref !== 'refs/heads/main') return false;
  if (evento === 'workflow_dispatch') return true;
  if (evento !== 'push') return false;
  if (![base, head].every(sha => typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha))) throw new Error('Faltan los SHA del push de integración');
  const args = base === '0'.repeat(40) ? ['ls-tree','-r','--name-only','-z',head] : ['diff','--no-renames','--name-only','-z',base,head,'--'];
  const rutas = execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:16*1024*1024}).split('\0');
  return rutas.some(file => file.startsWith('src/') || file.startsWith('tests/') || file === '.github/workflows/imagen.yml');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'seleccionar') {
    const plan = planPruebas(process.env.GITHUB_EVENT_NAME,process.env.BASE_SHA,process.env.HEAD_SHA);
    appendFileSync(process.env.GITHUB_OUTPUT, 'modo=' + plan.mode + '\npruebas=' + JSON.stringify(plan.tests) + '\n');
    console.log(JSON.stringify(plan));
  } else if (process.argv[2] === 'publicar') {
    const flag = publicar(process.env.GITHUB_EVENT_NAME,process.env.GITHUB_REF,process.env.BEFORE,process.env.GITHUB_SHA);
    appendFileSync(process.env.GITHUB_OUTPUT,'publicar=' + flag + '\n');
  } else if (process.argv[2] === 'probar') {
    const pruebas = JSON.parse(process.env.PRUEBAS);
    if (!Array.isArray(pruebas) || !pruebas.length || !pruebas.every(file => /^tests\/[a-z-]+\.test\.mjs$/.test(file) && existsSync(file))) throw new Error('No hay pruebas seleccionadas válidas');
    execFileSync(process.execPath,['--test',...pruebas],{stdio:'inherit'});
  } else throw new Error('Se esperaba seleccionar, publicar o probar');
}
