import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

test('Registro: errores bajo nombre/correo/clave y retorno al login', async () => {
  // Carga la página de acceso en un navegador simulado para probar el formulario.
  const w = new JSDOM(
    await readFile(new URL('../index.html', import.meta.url), 'utf8'),
    { url: 'http://localhost:5500/' }
  ).window;

  Object.assign(global, {
    window: w,
    document: w.document,
    FormData: w.FormData,
    localStorage: w.localStorage,
    CustomEvent: w.CustomEvent
  });

  // Simula un error por cada campo en el primer envío y un registro exitoso en el segundo.
  let invalid = true;

  global.fetch = async () =>
    invalid
      ? new Response(
          JSON.stringify({
            message: 'Revisa',
            errors: {
              nombre: 'Nombre requerido',
              email: 'Correo inválido',
              password: 'Clave corta'
            }
          }),
          { status: 400 }
        )
      : new Response(JSON.stringify({ id: 1 }), { status: 201 });

  await import('../js/pages/auth.page.js');
  document.querySelector('#show-register').click();

  const f = document.querySelector('#register'),
        button = f.querySelector('button');

  await f.onsubmit({
    preventDefault() {},
    currentTarget: f,
    submitter: button
  });

  // Comprueba que cada campo tenga un mensaje de error en su espacio correspondiente.
  for (const k of ['nombre', 'email', 'password'])
    assert.ok(f.querySelector(`[data-error="${k}"]`).textContent);

  invalid = false;
  f.elements.nombre.value = 'Juan';
  f.elements.email.value = 'juan@example.com';
  f.elements.password.value = 'ClaveCorrecta123';

  await f.onsubmit({
    preventDefault() {},
    currentTarget: f,
    submitter: button
  });

  // Tras el registro, debe verse el login con el correo ya escrito.
  assert.equal(document.querySelector('#login').hidden, false);
  assert.equal(f.hidden, true);
  assert.equal(document.querySelector('#login').elements.email.value, 'juan@example.com');
});