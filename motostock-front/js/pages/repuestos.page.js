import * as service from '../services/repuestos.service.js';
import { $, esc, money, picture, perfil, mensaje, errores, limpiar } from './ui.js';

let products = [],
    editing = null,
    stockId = null,
    deleteId = null;

const labels = {
  codigo: 'Código',
  nombre: 'Nombre del repuesto',
  categoria: 'Categoría',
  marca: 'Marca',
  modelo: 'Modelo compatible',
  anos: 'Años compatibles',
  descripcion: 'Descripción',
  precio: 'Precio (COP)',
  stock: 'Stock',
  stock_minimo: 'Stock mínimo',
  imagen: 'Ruta de la imagen'
};

// Genera los campos del formulario y deja debajo de cada uno un espacio para su error.
$('#product-fields').innerHTML = Object.entries(labels).map(([k, title]) => `
  <label>${title}${
    k === 'descripcion'
      ? `<textarea name="${k}" required aria-describedby="error-${k}"></textarea>`
      : `<input
          name="${k}"
          ${['precio', 'stock', 'stock_minimo'].includes(k)
            ? `type="number" min="0" step="${k === 'precio' ? '0.01' : '1'}"`
            : 'type="text"'}
          ${k === 'imagen' ? 'placeholder="assets/img/RP-001.jpeg"' : 'required'}
          aria-describedby="error-${k}"
        >`
  }<small data-error="${k}" id="error-${k}"></small></label>
`).join('');

function draw() {
  // Filtra la tabla por nombre, código o categoría mientras se escribe en el buscador.
  const q = $('#search').value.toLocaleLowerCase('es');

  const rows = products.filter(p =>
    `${p.nombre} ${p.codigo} ${p.categoria}`.toLocaleLowerCase('es').includes(q)
  );

  $('#product-rows').innerHTML = rows.map(p => `
    <tr>
      <td>
        <strong>${esc(p.nombre)}</strong>
        <small>${esc(p.codigo)} · ${esc(p.marca)}</small>
      </td>
      <td>${esc(p.categoria)}</td>
      <td>${money(p.precio)}</td>
      <td>
        <span class="badge ${p.stock <= p.stock_minimo ? 'warn' : ''}">${p.stock}</span>
      </td>
      <td class="actions">
        <button data-action="detail" data-id="${p.id}">Ver</button>
        <button data-action="edit" data-id="${p.id}">Editar</button>
        <button data-action="stock" data-id="${p.id}">Stock</button>
        <button data-action="delete" data-id="${p.id}" class="danger-text">Eliminar</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="5">No hay repuestos con esos criterios.</td></tr>';

  // Los indicadores cuentan los repuestos de todo el inventario, incluso al filtrar la tabla.
  $('#stats').innerHTML = [
    ['Repuestos', products.length],
    ['Disponibles', products.filter(p => p.stock > 0).length],
    ['Stock bajo', products.filter(p => p.stock > 0 && p.stock <= p.stock_minimo).length],
    ['Agotados', products.filter(p => p.stock === 0).length]
  ].map(([a, n]) => `<div><small>${a}</small><strong>${n}</strong></div>`).join('');
}

async function load() {
  try {
    products = await service.listar();
    draw();
  } catch (e) {
    mensaje(e.message);
  }
}

$('#search').oninput = draw;

// Al registrar un repuesto, se usa el formulario vacío y se borra el ID de edición.
$('#new-product').onclick = () => {
  editing = null;
  $('#product-form').reset();
  limpiar($('#product-form'));
  $('#form-title').textContent = 'Registrar repuesto';
  $('#product-dialog').showModal();
};

// Consulta el repuesto por ID antes de abrir el diálogo correspondiente al botón.
$('#product-rows').onclick = async e => {
  const b = e.target.closest('[data-action]');
  if (!b) return;

  b.disabled = true;

  try {
    const p = await service.obtener(b.dataset.id);

    if (b.dataset.action === 'detail') {
      $('#detail-body').innerHTML = `
        <img class="detail-img" src="${picture(p)}" alt="${esc(p.nombre)}">
        <h3>${esc(p.nombre)}</h3>
        <p>${esc(p.descripcion)}</p>
        <p>${esc(p.codigo)} · ${esc(p.marca)} · ${esc(p.modelo)} (${esc(p.anos)})</p>
        <p><b>${money(p.precio)}</b> · ${p.stock} unidades</p>
      `;

      $('#detail-dialog').showModal();
    }

    if (b.dataset.action === 'edit') {
      editing = p.id;
      const f = $('#product-form');
      limpiar(f);

      for (const k of Object.keys(labels))
        f.elements[k].value = p[k];

      $('#form-title').textContent = 'Editar repuesto completo (PUT)';
      $('#product-dialog').showModal();
    }

    if (b.dataset.action === 'stock') {
      stockId = p.id;
      limpiar($('#stock-form'));
      $('#stock-form').elements.stock.value = p.stock;
      $('#stock-dialog').showModal();
    }

    if (b.dataset.action === 'delete') {
      deleteId = p.id;
      limpiar($('#delete-form'));
      $('#delete-name').textContent = p.nombre;
      $('#delete-dialog').showModal();
    }
  } catch (err) {
    mensaje(err.message);
  } finally {
    b.disabled = false;
  }
};

// Cada formulario tiene su propia operación y los tres comparten el manejo del envío.
for (const [id, save] of [
  ['product-form', async f => {
    const d = Object.fromEntries(new FormData(f));

    // Un campo numérico vacío se envía como null para distinguirlo de un cero.
    for (const k of ['precio', 'stock', 'stock_minimo'])
      d[k] = d[k].trim() === '' ? null : Number(d[k]);

    // POST crea el repuesto y PUT guarda la edición completa del repuesto seleccionado.
    if (editing)
      await service.reemplazar(editing, d);
    else
      await service.crear(d);

    $('#product-dialog').close();
  }],

  ['stock-form', async f => {
    // PATCH envía únicamente la nueva cantidad de existencias.
    const raw = f.elements.stock.value;

    await service.actualizar(stockId, {
      stock: raw.trim() === '' ? null : Number(raw)
    });

    $('#stock-dialog').close();
  }],

  ['delete-form', async () => {
    await service.eliminar(deleteId);
    $('#delete-dialog').close();
  }]
]) {
  $('#' + id).onsubmit = async e => {
    e.preventDefault();

    const f = e.currentTarget,
          b = e.submitter;

    limpiar(f);
    b.disabled = true;

    try {
      await save(f);
      mensaje('Cambio guardado en MySQL.');
      await load();
    } catch (err) {
      errores(f, err);
    } finally {
      b.disabled = false;
    }
  };
}

// Comprueba el perfil de administrador antes de cargar el inventario.
if (await perfil(true))
  await load();