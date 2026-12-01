import { test } from 'node:test';
import assert from 'node:assert/strict';

// Simula localStorage en memoria para guardar y consultar el token durante la prueba.
const store = new Map();

global.localStorage = {
  getItem: k => store.get(k) || null,
  setItem: (k, v) => store.set(k, v),
  removeItem: k => store.delete(k)
};

// Simula las funciones del navegador que se usan cuando expira la sesión.
global.window = {
  dispatchEvent() {}
};

global.CustomEvent = class {
  constructor(type) {
    this.type = type;
  }
};

const service = await import('../js/services/repuestos.service.js');
const { guardarToken, obtenerToken } = await import('../js/sesion.js');

test('Fetch de los 6 endpoints, Bearer, 204 y errores por campo', async () => {
  const calls = [];
  guardarToken('token-de-prueba');

  // Registra cada petición y simula las respuestas de la API según el método HTTP.
  global.fetch = async (url, options) => {
    calls.push({ url, ...options });

    return options.method === 'DELETE'
      ? new Response(null, { status: 204 })
      : new Response(
          JSON.stringify({ id: 4 }),
          { status: options.method === 'POST' ? 201 : 200 }
        );
  };

  await service.listar();
  await service.obtener(4);
  await service.crear({ nombre: 'A' });
  await service.reemplazar(4, { nombre: 'B' });
  await service.actualizar(4, { stock: 5 });

  // Una eliminación exitosa devuelve 204 sin contenido y el servicio entrega null.
  assert.equal(await service.eliminar(4), null);

  assert.deepEqual(
    calls.map(c => c.method),
    ['GET', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE']
  );

  // La consulta del listado es pública. Las cuatro operaciones de escritura envían el token.
  assert.equal(calls[0].headers.Authorization, undefined);

  for (const c of calls.slice(2))
    assert.equal(c.headers.Authorization, 'Bearer token-de-prueba');

  // Comprueba que el servicio conserva los errores de nombre y precio que devuelve la API.
  global.fetch = async () =>
    new Response(
      JSON.stringify({
        message: 'Revisa',
        errors: {
          nombre: 'Falta nombre',
          precio: 'No puede ser negativo'
        }
      }),
      { status: 400 }
    );

  await assert.rejects(
    () => service.crear({}),
    e => e.errors.nombre === 'Falta nombre' && !!e.errors.precio
  );

  // Si la API responde 401 en una petición protegida, el servicio borra el token.
  global.fetch = async () =>
    new Response(JSON.stringify({ message: 'Venció' }), { status: 401 });

  await assert.rejects(
    () => service.crear({}),
    e => e.status === 401
  );

  assert.equal(obtenerToken(), null);
});