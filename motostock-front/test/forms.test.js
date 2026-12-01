import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

test('DOM del CRUD: errores individuales, POST válido y GET detalle', async () => {
    // Carga la página del inventario en un navegador simulado.
    const dom = new JSDOM(
        await readFile(new URL('../app.html', import.meta.url), 'utf8'),
        { url: 'http://localhost:5500/app.html' }
    );

    const w = dom.window;

    Object.assign(global, {
        window: w,
        document: w.document,
        localStorage: w.localStorage,
        FormData: w.FormData,
        CustomEvent: w.CustomEvent
    });

    global.location = w.location;

    // Simula la apertura y el cierre de los diálogos para comprobar su estado.
    w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
    };

    w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
    };

    localStorage.setItem('motostock_token', 'test-token');

    const p = {
        id: 1,
        codigo: 'TEST-1',
        nombre: 'Bujía <segura>',
        categoria: 'Motor',
        marca: 'NGK',
        modelo: 'Universal',
        anos: '2026',
        descripcion: 'Ejemplo',
        precio: 35000,
        stock: 8,
        stock_minimo: 3,
        imagen: ''
    };

    // Guarda las peticiones para revisar sus encabezados y simula las respuestas de la API.
    let reject = true;
    const calls = [];

    global.fetch = async (url, options) => {
        calls.push({ url, ...options });

        let data = url.endsWith('/auth/me')
            ? { id: 1, nombre: 'Admin', rol: 'admin' }
            : url.endsWith('/repuestos/1')
                ? p
                : [p];

        let status = 200;

        if (options.method === 'POST') {
            if (reject) {
                status = 400;
                data = {
                    message: 'Revisa los campos',
                    errors: {
                        nombre: 'Nombre obligatorio',
                        precio: 'Precio inválido',
                        stock: 'Stock inválido'
                    }
                };
            } else {
                status = 201;
                data = p;
            }
        }

        return new Response(JSON.stringify(data), { status });
    };

    // Comprueba que «<segura>» se muestra como texto dentro del nombre del repuesto.
    await import('../js/pages/repuestos.page.js');

    assert.equal(
        document.querySelector('#product-rows strong').textContent,
        'Bujía <segura>'
    );
    assert.equal(document.querySelector('#product-rows segura'), null);

    document.querySelector('#new-product').click();

    const f = document.querySelector('#product-form'),
          submit = f.querySelector('button');

    await f.onsubmit({
        preventDefault() {},
        currentTarget: f,
        submitter: submit
    });

    // Tras el primer envío, cada error debe aparecer junto a su campo y el diálogo debe seguir abierto.
    assert.equal(f.querySelector('[data-error="nombre"]').textContent, 'Nombre obligatorio');
    assert.equal(f.querySelector('[data-error="precio"]').textContent, 'Precio inválido');
    assert.equal(f.querySelector('[data-error="stock"]').textContent, 'Stock inválido');
    assert.equal(f.elements.nombre.getAttribute('aria-invalid'), 'true');
    assert.equal(document.querySelector('#product-dialog').open, true);

    // Completa el formulario y simula que la API acepta el segundo envío.
    reject = false;

    for (const k of Object.keys(p))
        if (f.elements.namedItem(k))
            f.elements.namedItem(k).value = p[k];

    await f.onsubmit({
        preventDefault() {},
        currentTarget: f,
        submitter: submit
    });

    assert.equal(document.querySelector('#product-dialog').open, false);
    assert.equal(f.querySelector('[data-error="nombre"]').textContent, '');

    // Verifica que cada POST haya enviado el token en Authorization.
    assert.ok(
        calls.filter(c => c.method === 'POST')
            .every(c => c.headers.Authorization === 'Bearer test-token')
    );

    // Simula el clic en «Ver» y comprueba que el detalle muestra el repuesto seleccionado.
    const b = document.querySelector('[data-action="detail"]');
    await document.querySelector('#product-rows').onclick({ target: b });

    assert.equal(document.querySelector('#detail-dialog').open, true);
    assert.equal(document.querySelector('#detail-body h3').textContent, p.nombre);
});