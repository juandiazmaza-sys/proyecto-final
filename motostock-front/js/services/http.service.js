import { API_URL } from '../config.js';
import { obtenerToken, borrarToken } from '../sesion.js';

// Guarda el estado HTTP, el mensaje y los errores de cada campo.
export class ApiError extends Error {
    constructor(status, message, errors = {}) {
        super(message);
        this.status = status;
        this.errors = errors;
    }
}

export async function pedir(ruta, { method = 'GET', data, protected: privado = false } = {}) {
    const headers = {};

    if (data !== undefined)
        headers['Content-Type'] = 'application/json';

    // Las peticiones protegidas envían el token en el encabezado Authorization.
    if (privado) {
        const token = obtenerToken();

        if (!token)
            throw new ApiError(401, 'Inicia sesión para continuar.');

        headers.Authorization = `Bearer ${token}`;
    }

    // Envía la petición e incluye un cuerpo JSON cuando recibe datos.
    let response;

    try {
        response = await fetch(API_URL + ruta, {
            method,
            headers,
            ...(data !== undefined ? { body: JSON.stringify(data) } : {})
        });
    } catch {
        throw new ApiError(
            0,
            'No hay conexión con la API. Comprueba que el back-end esté encendido y CORS permita este origen.'
        );
    }

    // Una respuesta 204 indica que la operación terminó sin contenido.
    if (response.status === 204) return null;

    let body;

    try {
        body = await response.json();
    } catch {
        throw new ApiError(response.status, 'La API devolvió una respuesta que no es JSON.');
    }

    if (!response.ok) {
        // Si la API rechaza el token, lo borra y avisa a la página que la sesión expiró.
        if (response.status === 401 && privado) {
            borrarToken();
            window.dispatchEvent(new CustomEvent('sesion-expirada'));
        }

        throw new ApiError(
            response.status,
            body.message || 'La petición no pudo completarse.',
            body.errors || {}
        );
    }

    return body;
}