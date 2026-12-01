import { pedir } from './http.service.js';

// Consulta todos los repuestos del inventario.
export const listar = () =>
  pedir('/repuestos');

// Busca un repuesto por su ID.
export const obtener = id =>
  pedir(`/repuestos/${encodeURIComponent(id)}`);

// Registra un repuesto nuevo.
export const crear = data =>
  pedir('/repuestos', { method: 'POST', data, protected: true });

// Envía los datos completos del repuesto mediante PUT.
export const reemplazar = (id, data) =>
  pedir(`/repuestos/${encodeURIComponent(id)}`, {
    method: 'PUT',
    data,
    protected: true
  });

// Actualiza solo los campos enviados mediante PATCH.
export const actualizar = (id, data) =>
  pedir(`/repuestos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    data,
    protected: true
  });

// Elimina el repuesto identificado por su ID.
export const eliminar = id =>
  pedir(`/repuestos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    protected: true
  });