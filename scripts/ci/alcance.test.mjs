import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { planPruebas, publicar } from './alcance.mjs';
import { selectScope } from './ci-scope.mjs';

const raiz = fileURLToPath(new URL('../..', import.meta.url));
const mapa = JSON.parse(readFileSync(new URL('./mapa.json', import.meta.url)));
const elegir = (rutas, evento = 'pull_request') => selectScope(mapa, rutas, { event: evento });

test('los documentos y pruebas conocidos se seleccionan por nombre exacto', () => {
  assert.equal(elegir(['README.md']).mode, 'affected');
  for (const prueba of ['tests/nginx-log.test.mjs', 'tests/parche-config.test.mjs']) {
    assert.ok(elegir([prueba]).tests.includes(prueba));
  }
  for (const ruta of ['src/web/Dockerfile', 'src/senal/limites.cjs', 'tests/humo-senal.mjs', 'tests/nueva.test.mjs', '.github/workflows/imagen.yml', 'docs/decisiones/nuevo.sh']) {
    assert.equal(elegir(['README.md', ruta]).mode, 'full', ruta);
  }
  for (const evento of ['push','schedule','workflow_dispatch']) assert.equal(elegir(['README.md'], evento).mode, 'full');
});

test('los diffs reales preservan el alcance y los antiguos disparadores de publicación', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'vdo-ci-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const git = (...args) => execFileSync('git', args, {cwd, encoding:'utf8'}).trim();
  git('init','--quiet');
  git('config','user.name','CI');
  git('config','user.email','ci@example.invalid');
  cpSync(join(raiz,'scripts/ci'),join(cwd,'scripts/ci'),{recursive:true});
  mkdirSync(join(cwd,'tests'),{recursive:true});
  for (const archivo of mapa.smoke) writeFileSync(join(cwd,archivo),'// prueba\n');
  function cambio(archivo, contenido) {
    const ruta = join(cwd,archivo);
    mkdirSync(dirname(ruta),{recursive:true});
    if (contenido === null) rmSync(ruta);
    else writeFileSync(ruta,contenido);
    git('add','-A'); git('commit','--quiet','-m','fixture');
    return git('rev-parse','HEAD');
  }
  const base=cambio('README.md','uno'), docs=cambio('README.md','dos');
  const app=cambio('src/web/Dockerfile','FROM scratch');
  const borrado=cambio(mapa.smoke[0],null);
  const plan = (a,b) => JSON.parse(execFileSync(process.execPath, ['--input-type=module','-e',
    "import {planPruebas} from './scripts/ci/alcance.mjs'; console.log(JSON.stringify(planPruebas('pull_request',process.argv[1],process.argv[2])));",
    a,b],{cwd,encoding:'utf8'}));
  assert.equal(plan(base,docs).mode,'full'); // Se borró una prueba de humo del checkout.
  assert.equal(plan(docs,app).mode,'full');
  assert.equal(plan(app,borrado).mode,'full');
  git('checkout','--quiet',docs);
  assert.equal(plan(base,docs).mode,'affected');
  assert.equal(plan('f'.repeat(40),docs).mode,'full');
  for (const evento of ['pull_request','schedule']) assert.equal(publicar(evento,'refs/heads/main',docs,app,cwd),false);
  assert.equal(publicar('workflow_dispatch','refs/heads/main','','',cwd),true);
  assert.equal(publicar('workflow_dispatch','refs/heads/otra','','',cwd),false);
  assert.equal(publicar('push','refs/heads/main',base,docs,cwd),false);
  assert.equal(publicar('push','refs/heads/main',docs,app,cwd),true);
  assert.equal(publicar('push','refs/heads/main','0'.repeat(40),app,cwd),true);
  assert.throws(() => publicar('push','refs/heads/main','sin-historial',app,cwd));
});
