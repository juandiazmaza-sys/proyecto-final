import * as repuestos from '../services/repuestos.service.js';
import { obtenerToken } from '../sesion.js';
import { $, esc, money, picture, perfil, mensaje } from './ui.js';

// El catálogo se carga desde la API y el carrito se mantiene en memoria.
let products = [],
    cart = new Map();

function draw() {
  // Filtra por categoría, modelo y búsqueda. Los repuestos universales aplican a cualquier modelo.
  let rows = products.filter(p =>
    (!$('#category').value || p.categoria === $('#category').value) &&
    (!$('#model').value || p.modelo === $('#model').value || p.modelo === 'Universal') &&
    `${p.nombre} ${p.codigo} ${p.marca}`
      .toLocaleLowerCase('es')
      .includes($('#search').value.toLocaleLowerCase('es'))
  );

  if ($('#sort').value !== 'default') {
    rows.sort((a, b) =>
      $('#sort').value === 'low' ? a.precio - b.precio : b.precio - a.precio
    );
  }

  // Muestra los resultados y desactiva el botón de agregar cuando el stock está agotado.
  $('#results').textContent = `${rows.length} repuestos`;

  $('#products').innerHTML = rows.map(p => `
    <article class="product">
      <button class="photo" data-detail="${p.id}">
        <img src="${picture(p)}" alt="${esc(p.nombre)}" loading="lazy">
        <span class="badge">${p.stock > 0 ? 'Disponible' : 'Agotado'}</span>
      </button>
      <div class="product-body">
        <small>${esc(p.marca)} / ${esc(p.categoria)}</small>
        <h3>${esc(p.nombre)}</h3>
        <p class="muted">${esc(p.modelo)}</p>
        <div class="section-head">
          <b>${money(p.precio)}</b>
          <button
            data-add="${p.id}"
            ${p.stock <= 0 ? 'disabled' : ''}
            aria-label="Agregar ${esc(p.nombre)}"
          >+</button>
        </div>
      </div>
    </article>
  `).join('') || '<p>No hay productos con esos filtros.</p>';
}

function drawCart() {
  // El contador suma las unidades de todos los repuestos del carrito.
  $('#cart-count').textContent = [...cart.values()].reduce(
    (n, v) => n + v.qty,
    0
  );

  let total = 0;

  $('#cart-body').innerHTML = [...cart.values()].map(({ p, qty }) => {
    total += p.precio * qty;

    return `
      <div class="cart-row">
        <div>
          <b>${esc(p.nombre)}</b>
          <p>${qty} × ${money(p.precio)}</p>
        </div>
        <div class="actions">
          <button data-qty="${p.id}" data-delta="-1" aria-label="Reducir cantidad">−</button>
          <button data-qty="${p.id}" data-delta="1" aria-label="Aumentar cantidad">+</button>
          <button data-remove="${p.id}">Quitar</button>
        </div>
      </div>
    `;
  }).join('') || '<p>Tu carrito está vacío.</p>';

  $('#cart-body').insertAdjacentHTML('beforeend', `<h3>Total: ${money(total)}</h3>`);
}

async function add(id, delta = 1) {
  // Consulta el stock actual antes de cambiar la cantidad. Si llega a cero, retira el repuesto.
  const p = await repuestos.obtener(id),
        current = cart.get(p.id)?.qty || 0,
        next = current + delta;

  if (next > p.stock)
    throw Error('No hay más unidades disponibles.');

  if (next <= 0)
    cart.delete(p.id);
  else
    cart.set(p.id, { p, qty: next });

  drawCart();
  mensaje('Carrito actualizado.');
}

// Los atributos data-* indican qué acción ejecutar y a qué repuesto corresponde.
document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;

  try {
    if (b.dataset.add)
      await add(b.dataset.add);

    if (b.dataset.qty)
      await add(b.dataset.qty, Number(b.dataset.delta));

    if (b.dataset.remove) {
      cart.delete(Number(b.dataset.remove));
      drawCart();
    }

    if (b.dataset.detail) {
      const p = await repuestos.obtener(b.dataset.detail);

      $('#detail-body').innerHTML = `
        <img class="detail-img" src="${picture(p)}" alt="${esc(p.nombre)}">
        <h3>${esc(p.nombre)}</h3>
        <p>${esc(p.descripcion)}</p>
        <p>${esc(p.modelo)} · ${esc(p.anos)} · ${esc(p.codigo)}</p>
        <p><b>${money(p.precio)}</b> · ${p.stock} disponibles</p>
        <button class="button" data-add="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>Agregar al carrito</button>
      `;

      $('#detail-dialog').showModal();
    }
  } catch (err) {
    mensaje(err.message);
  }
});

$('#open-cart').onclick = async () => {
  try {
    // Al abrir el carrito, actualiza los precios y ajusta las cantidades al stock disponible.
    for (const [id, item] of cart) {
      try {
        const p = await repuestos.obtener(id);

        if (!p.stock)
          cart.delete(id);
        else
          cart.set(id, { p, qty: Math.min(item.qty, p.stock) });
      } catch (e) {
        // Si el repuesto fue eliminado del inventario, también se quita del carrito.
        if (e.status === 404)
          cart.delete(id);
        else
          throw e;
      }
    }

    drawCart();
    $('#cart-dialog').showModal();
  } catch (e) {
    mensaje(e.message);
  }
};

// Actualiza el catálogo al escribir en la búsqueda o cambiar un filtro.
for (const id of ['search', 'category', 'model', 'sort']) {
  $('#' + id).addEventListener(id === 'search' ? 'input' : 'change', draw);
}

try {
  if (obtenerToken()) {
    const user = await perfil();

    if (user) {
      $('#access').hidden = true;
      $('#logout').hidden = false;
    }
  }

  // Construye los filtros con las categorías y modelos del catálogo, sin duplicados.
  products = await repuestos.listar();

  for (const [id, key] of [['category', 'categoria'], ['model', 'modelo']]) {
    $('#' + id).insertAdjacentHTML(
      'beforeend',
      [...new Set(products.map(p => p[key]))]
        .sort()
        .map(v => `<option>${esc(v)}</option>`)
        .join('')
    );
  }

  draw();
  drawCart();
} catch (e) {
  mensaje(e.message);
}