import { pedir } from './http.service.js';

// Envía los datos del formulario para registrar una cuenta.
export const registrar = data =>
  pedir('/auth/registro', { method: 'POST', data });

// Envía el correo y la contraseña para iniciar sesión.
export const ingresar = data =>
  pedir('/auth/login', { method: 'POST', data });

// Consulta el perfil del usuario mediante una petición protegida.
export const miPerfil = () =>
  pedir('/auth/me', { protected: true });