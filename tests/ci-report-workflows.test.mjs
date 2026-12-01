import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('el observador de main escucha los tres controles por su nombre publicado', () => {
  const leer = (archivo) => readFileSync(new URL('../.github/workflows/' + archivo + '.yml', import.meta.url), 'utf8');
  const aviso = leer('ci-report');
  const lista = aviso.match(/^    workflows: \[(.+)\]$/m)[1].split(',').map(nombre => nombre.trim());
  for (const archivo of ['harness-ci', 'imagen', 'impeccable']) {
    const nombre = leer(archivo).match(/^name: (.+)$/m)[1];
    assert.ok(lista.includes(nombre), 'Falta el workflow ' + nombre);
  }
  assert.match(aviso, /branches: \[main\]/);
  assert.match(aviso, /workflow_run\.event == 'push'/);
});
