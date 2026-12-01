import { miPerfil } from '../services/auth.service.js';
import { cerrarSesion } from '../sesion.js';

// Busca el primer elemento de la página que coincida con el selector.
export const $ = s => document.querySelector(s);

// Muestra los precios en pesos colombianos.
export const money = n =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 2
  }).format(n);

// Escapa los caracteres especiales para mostrar el valor como texto dentro del HTML.
export const esc = value =>
  String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

// Usa la imagen del repuesto si su ruta y extensión son válidas.
export const picture = p =>
  /^assets\/img\/[A-Za-z0-9_.-]+\.(jpg|jpeg|png|webp)$/i.test(p.imagen || '')
    ? p.imagen
    : 'assets/img/sin-imagen.svg';

// Limpia los mensajes y las marcas de error antes de volver a enviar el formulario.
export function limpiar(form) {
  form.querySelectorAll('[data-error]').forEach(n => n.textContent = '');

  form.querySelectorAll('[aria-invalid]').forEach(n =>
    n.removeAttribute('aria-invalid')
  );

  const msg = form.querySelector('[data-message]');
  if (msg) msg.textContent = '';
}

export function errores(form, err) {
  limpiar(form);

  // Coloca cada error de la API junto al campo que le corresponde.
  for (const [field, message] of Object.entries(err.errors || {})) {
    const slot = [...form.querySelectorAll('[data-error]')]
      .find(n => n.dataset.error === field);

    if (slot) slot.textContent = message;

    const input = form.elements.namedItem(field);
    if (input) input.setAttribute('aria-invalid', 'true');
  }

  const msg = form.querySelector('[data-message]');
  if (msg) msg.textContent = err.message;

  // Lleva el cursor al primer campo que necesita corrección.
  const first = form.querySelector('[aria-invalid]');
  if (first) first.focus();
}

export function mensaje(text) {
  const n = $('#page-message');
  if (n) n.textContent = text;
}

// Consulta el perfil y ajusta la página según el rol del usuario.
export async function perfil(admin = false) {
  try {
    const u = await miPerfil();

    if (admin && u.rol !== 'admin') {
      location.replace('cliente.html');
      return null;
    }

    const name = $('#user-name');
    if (name) name.textContent = `${u.nombre} · ${u.rol}`;

    document.querySelectorAll('[data-admin]').forEach(n =>
      n.hidden = u.rol !== 'admin'
    );

    return u;
  } catch (e) {
    if (e.status === 401)
      location.replace('index.html');
    else
      mensaje(e.message);

    return null;
  }
}

// Conecta los botones de salida y vuelve al inicio cuando expira la sesión.
document.querySelectorAll('[data-logout]').forEach(b =>
  b.onclick = cerrarSesion
);

window.addEventListener('sesion-expirada', () =>
  location.replace('index.html')
);

// Cierra el diálogo cuyo ID está indicado en el botón.
document.addEventListener('click', e => {
  const b = e.target.closest('[data-close]');
  if (b) document.getElementById(b.dataset.close).close();
});

// Si una imagen falla, intenta mostrar la de respaldo una sola vez.
document.addEventListener('error', e => {
  if (e.target.tagName === 'IMG' && !e.target.dataset.failed) {
    e.target.dataset.failed = 'true';
    e.target.src = 'assets/img/sin-imagen.svg';
  }
}, true);