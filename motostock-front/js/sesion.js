// Clave que identifica el token de MotoStock en el navegador.
const CLAVE = 'motostock_token';

// Lee el token guardado para usarlo en las peticiones protegidas.
export const obtenerToken = () => localStorage.getItem(CLAVE);

// Guarda el token que entrega la API al iniciar sesión.
export const guardarToken = token => localStorage.setItem(CLAVE, token);

// Elimina el token de MotoStock del almacenamiento local.
export const borrarToken = () => localStorage.removeItem(CLAVE);

// Cierra la sesión y regresa a la página de acceso.
export function cerrarSesion() {
  borrarToken();
  location.href = 'index.html';
}