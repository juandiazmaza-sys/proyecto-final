import * as km from '../services/kmverde.service.js';
import { listar } from '../services/repuestos.service.js';
import { $, esc, money, perfil, mensaje, errores, limpiar } from './ui.js';

let user,
    rows = [],
    reviewing;

// Carga las solicitudes y muestra las acciones disponibles según el rol y el estado.
async function load() {
  try {
    rows = await km.listarSolicitudes();

    $('#requests').innerHTML = rows.map(r => `
      <article class="request">
        <div class="section-head">
          <small class="badge">KV-${r.id} · ${esc(r.estado)}</small>
          <small>${esc(r.creada_en?.slice(0, 10))}</small>
        </div>

        <h3>${esc(r.repuesto_usado)}</h3>
        <p>${esc(r.cliente_nombre)} · ${r.entrega === 'envio' ? 'Envío' : 'Entrega en taller'}</p>
        <p>${esc(r.descripcion)}</p>
        <p>Repuesto nuevo: <b>${esc(r.producto_nombre)}</b> · ${money(r.precio_actual)}</p>

        ${r.observaciones ? `
          <p>Evaluación: ${esc(r.condicion)}. ${esc(r.observaciones)}</p>
          <p>Descuento autorizado: <b>${money(r.descuento)}</b></p>
        ` : ''}

        ${user.rol === 'admin' && r.estado === 'pendiente' ? `
          <button class="button green-button" data-review="${r.id}">Validar repuesto</button>
        ` : ''}

        ${r.estado === 'aprobada' ? `
          <button class="button green-button" data-quote="${r.id}">Ver descuento y restante</button>
        ` : ''}
      </article>
    `).join('') || '<p>Aún no hay solicitudes.</p>';
  } catch (e) {
    mensaje(e.message);
  }
}

$('#reload').onclick = load;

// Envía la solicitud del cliente y actualiza la lista cuando la API confirma el registro.
$('#request-form').onsubmit = async e => {
  e.preventDefault();

  const f = e.currentTarget,
        b = e.submitter;

  limpiar(f);
  b.disabled = true;

  try {
    const data = Object.fromEntries(new FormData(f));
    data.producto_id = Number(data.producto_id);

    await km.solicitar(data);
    f.reset();

    mensaje('Solicitud enviada. El personal debe inspeccionar tu repuesto antes de aprobar el descuento.');
    await load();
  } catch (err) {
    errores(f, err);
  } finally {
    b.disabled = false;
  }
};

$('#requests').onclick = async e => {
  const b = e.target.closest('button');
  if (!b) return;

  b.disabled = true;

  try {
    // La cotización muestra el precio, el descuento aprobado y el saldo que devuelve la API.
    if (b.dataset.quote) {
      const q = await km.cotizar(b.dataset.quote);

      $('#quote-body').innerHTML = `
        <h3>${esc(q.producto)}</h3>
        <div class="quote">
          <p>Precio del repuesto nuevo <b>${money(q.precio)}</b></p>
          <p>Descuento autorizado <b>− ${money(q.descuento)}</b></p>
          <p class="remaining">Restante por pagar <b>${money(q.restante)}</b></p>
        </div>
      `;

      $('#quote-dialog').showModal();
    }

    // Prepara el formulario de evaluación para la solicitud que eligió el administrador.
    if (b.dataset.review) {
      reviewing = rows.find(r => r.id === Number(b.dataset.review));

      limpiar($('#review-form'));
      $('#review-form').reset();

      $('#review-info').textContent =
        `${reviewing.repuesto_usado} → ${reviewing.producto_nombre} (${money(reviewing.precio_actual)})`;

      $('#review-preview').textContent = '';
      $('#review-dialog').showModal();
    }
  } catch (err) {
    mensaje(err.message);
  } finally {
    b.disabled = false;
  }
};

// Calcula una vista previa mientras el personal evalúa el repuesto.
// Si elige «rechazada», la vista previa usa un descuento de cero.
$('#review-form').oninput = () => {
  const f = $('#review-form'),
        d = f.elements.estado.value === 'rechazada'
          ? 0
          : Number(f.elements.descuento.value);

  $('#review-preview').textContent =
    `Vista previa: ${money(reviewing.precio_actual)} − ${money(d)} = ${money(Math.max(0, reviewing.precio_actual - d))}`;
};

$('#review-form').onsubmit = async e => {
  e.preventDefault();

  const f = e.currentTarget,
        b = e.submitter;

  limpiar(f);
  b.disabled = true;

  try {
    const d = Object.fromEntries(new FormData(f));

    // Envía null si el descuento quedó vacío para distinguirlo de un cero ingresado.
    d.descuento = d.descuento.trim() === '' ? null : Number(d.descuento);

    await km.validar(reviewing.id, d);
    $('#review-dialog').close();

    mensaje('Validación guardada. El cliente puede consultar el descuento.');
    await load();
  } catch (err) {
    errores(f, err);
  } finally {
    b.disabled = false;
  }
};

user = await perfil();

if (user) {
  if (user.rol === 'admin') {
    $('#requests-title').textContent = 'Solicitudes de clientes';
  } else {
    // El cliente puede elegir como repuesto nuevo uno que tenga existencias.
    $('#customer-panel').hidden = false;

    try {
      $('#request-form').elements.producto_id.innerHTML =
        '<option value="">Selecciona</option>' +
        (await listar())
          .filter(p => p.stock > 0)
          .map(p => `<option value="${p.id}">${esc(p.nombre)} · ${money(p.precio)}</option>`)
          .join('');
    } catch (e) {
      mensaje(e.message);
    }
  }

  await load();
}