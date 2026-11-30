// Las copias aisladas conservan fixtures y rutas relativas de los tests del proyecto.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const objetivos = new Map([
  ['scripts/ci/alcance.mjs', ['if (ref !==', 'if (ref ===', 'scripts/ci/alcance.test.mjs', 'los diffs reales']],
  ['src/web/parche-config.sh', ['if [ "$n" != "1" ]; then', 'if [ "$n" = "1" ]; then', 'tests/parche-config.test.mjs', 'configura la señalización']],
  ['src/web/nginx/default.conf', ['error_log /dev/stderr crit;', 'error_log /dev/stderr notice;', 'tests/nginx-log.test.mjs', 'el error log no baja']],
]);
const objetivo = process.argv[2];
if (!objetivos.has(objetivo)) throw new Error('Objetivo de mutación desconocido: ' + objetivo);
const [original, mutante, test, motivo] = objetivos.get(objetivo);
const copia = mkdtempSync(join(tmpdir(), 'reuniones-mutacion-'));
try {
  for (const dir of ['scripts/ci','src','tests']) cpSync(dir,join(copia,dir),{recursive:true});
  const ruta = join(copia,objetivo);
  const fuente = readFileSync(ruta,'utf8');
  if (!fuente.includes(original)) throw new Error('El objetivo ha cambiado, revisar mutante: '+objetivo);
  writeFileSync(ruta,fuente.replace(original,mutante));
  const resultado = spawnSync(process.execPath,['--test','--test-reporter=tap',test],{cwd:copia,encoding:'utf8'});
  if (resultado.status !== 1 || !resultado.stdout.split('\n').some(linea => /^not ok \d+ - /.test(linea) && linea.includes(motivo))) {
    throw new Error('El test esperado no mató el mutante de '+objetivo+'\n'+resultado.stdout);
  }
  console.log('Mutante detectado por '+test+' en '+objetivo);
} finally {
  rmSync(copia,{recursive:true,force:true});
}
