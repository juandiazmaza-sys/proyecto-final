// Servidor de archivos estáticos sin dependencias. La API se ejecuta por separado.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Usa la carpeta de este archivo como raíz y el puerto 5500 por defecto.
const root = path.dirname(fileURLToPath(import.meta.url)),
      port = Number(process.env.PORT || 5500);

http.createServer(async (req, res) => {
  try {
    // GET solicita el archivo y HEAD solicita únicamente los encabezados.
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405);
      return res.end();
    }

    const pathname = decodeURIComponent(
      new URL(req.url, 'http://localhost').pathname
    );

    // Al abrir la página principal, se carga index.html.
    const file = path.resolve(
      root,
      '.' + (pathname === '/' ? '/index.html' : pathname)
    );

    // Rechaza rutas que resuelven fuera de la raíz o contienen nombres que empiezan por punto.
    if (
      !file.startsWith(root + path.sep) ||
      pathname.split('/').some(p => p.startsWith('.'))
    ) {
      res.writeHead(403);
      return res.end();
    }

    const data = await readFile(file);

    // La extensión indica al navegador cómo interpretar el contenido.
    const types = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.svg': 'image/svg+xml'
    };

    res.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });

    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    res.writeHead(404);
    res.end('Archivo no encontrado');
  }
}).listen(port, () => console.log(`MotoStock Front: http://localhost:${port}`));