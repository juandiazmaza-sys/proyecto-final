import { pedir } from './http.service.js';

// Consulta las solicitudes de KM Verde visibles para el usuario.
export const listarSolicitudes = () =>
  pedir('/km-verde', { protected: true });

// Envía los datos del repuesto usado para crear una solicitud.
export const solicitar = data =>
  pedir('/km-verde', { method: 'POST', data, protected: true });

// Guarda la evaluación del personal y el descuento asignado.
export const validar = (id, data) =>
  pedir(`/km-verde/${encodeURIComponent(id)}/validacion`, {
    method: 'PATCH',
    data,
    protected: true
  });

// Consulta el precio del repuesto nuevo, el descuento y el saldo por pagar.
export const cotizar = id =>
  pedir(`/km-verde/${encodeURIComponent(id)}/cotizacion`, { protected: true });