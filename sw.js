/* === BLOQUE 1: CONFIGURACIÓN DEL CACHÉ OFFLINE === */
const CACHE_NAME = 'tiltball-pwa-v4'; // Nombre y versión de la memoria caché
const ASSETS = [                      // Lista de archivos para guardar sin internet
  './',                               // Carpeta raíz de la app
  './index.html',                     // Página principal HTML
  './manifest.json',                  // Archivo instalable de la PWA
  './css/styles.css',                 // Estilos visuales y temas
  './js/storage.js',                  // Módulo de guardado en localStorage
  './js/audio.js',                    // Módulo de sonidos y vibración
  './js/levels.js',                   // Definición de los 6 niveles
  './js/controls.js',                 // Controles de inclinación, táctil y PC
  './js/game.js',                     // Motor de física y dibujo Canvas
  './js/app.js',                      // Controlador principal de la app
  './icons/icon.svg',                 // Ícono vectorial SVG
  './icons/icon-192.png',             // Ícono PNG mediano (192x192)
  './icons/icon-512.png'              // Ícono PNG grande (512x512)
];                                    // Fin de la lista de archivos

/* === BLOQUE 2: INSTALACIÓN (PRECARGAR ARCHIVOS) === */
self.addEventListener('install', (event) => {            // Al instalar el Service Worker
  event.waitUntil(                                       // Espera a terminar antes de cerrar
    caches.open(CACHE_NAME)                              // Abre el espacio de caché actual
      .then((cache) => cache.addAll(ASSETS))             // Guarda todos los archivos listados
      .then(() => self.skipWaiting())                    // Activa esta versión sin esperar
  );                                                     // Fin de waitUntil
});                                                      // Fin del evento install

/* === BLOQUE 3: ACTIVACIÓN (BORRAR CACHÉS VIEJOS) === */
self.addEventListener('activate', (event) => {           // Al activarse el Service Worker
  event.waitUntil(                                       // Espera a limpiar versiones antiguas
    caches.keys()                                        // Lista todos los cachés guardados
      .then((keys) =>                                    // Recibe los nombres encontrados
        Promise.all(                                     // Ejecuta todas las eliminaciones juntas
          keys                                           // Recorre cada nombre de caché
            .filter((key) => key !== CACHE_NAME)         // Deja solo los que son viejos
            .map((key) => caches.delete(key))            // Borra cada caché antiguo
        )                                                // Fin de Promise.all
      )                                                  // Fin del filtro y borrado
      .then(() => self.clients.claim())                  // Toma control inmediato de las pestañas
  );                                                     // Fin de waitUntil
});                                                      // Fin del evento activate

/* === BLOQUE 4: PETICIONES (MODO SIN INTERNET) === */
self.addEventListener('fetch', (event) => {              // Intercepta cada pedido de archivo
  if (event.request.method !== 'GET') return;            // Ignora peticiones que no sean lectura

  event.respondWith(                                     // Define qué respuesta entregar
    caches.match(event.request).then((cached) => {       // Busca el archivo en caché local
      if (cached) return cached;                         // Si existe en caché, lo devuelve ya
      return fetch(event.request)                        // Si no está, lo pide a internet
        .then((response) => {                            // Cuando llega la respuesta de red
          if (response && response.status === 200 && response.type === 'basic') { // Si es válida
            const copy = response.clone();               // Clona la respuesta para guardarla
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)); // La guarda
          }                                              // Fin de validación
          return response;                               // Devuelve la respuesta al navegador
        })                                               // Fin del fetch exitoso
        .catch(() => {                                   // Si no hay conexión a internet
          if (event.request.mode === 'navigate') {       // Si intentaba abrir la página
            return caches.match('./index.html');         // Devuelve el index.html offline
          }                                              // Fin de navegación offline
          return new Response('', { status: 503, statusText: 'Offline' }); // Aviso sin red
        });                                              // Fin del catch
    })                                                   // Fin de caches.match
  );                                                     // Fin de respondWith
});                                                      // Fin del evento fetch
