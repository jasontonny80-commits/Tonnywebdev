// Service worker: lets the app install (PWA) and open offline.
// Bump VERSION whenever you publish new files so phones drop the old cache.
const VERSION = 'wb-v30';
const SHELL = [
  'bench.jpg',
  'icon-192.png',
  'icon-maskable-512.png',
  './',
  'images/cards/arduino-blink.jpg',
  'images/cards/consumer-unit.jpg',
  'images/cards/door-bell.jpg',
  'images/cards/first-light.jpg',
  'images/cards/parallel-lamps.jpg',
  'images/cards/solar-inverter.jpg',
  'images/cards/solar-lamp.jpg',
  'images/cards/staircase-light.jpg',
  'images/cards/transistor-switch.jpg',
  'js/arduino.js',
  'js/barToggle.js',
  'js/canvas2d.js',
  'js/canvasRenderer.js',
  'js/circuit.js',
  'js/cloud.js',
  'js/cloudUI.js',
  'js/config.js',
  'js/core.js',
  'js/ghost.js',
  'js/home.js',
  'js/images.js',
  'js/interaction.js',
  'js/joystick.js',
  'js/lcd.js',
  'js/main.js',
  'js/meter.js',
  'js/meterProp.js',
  'js/meterUI.js',
  'js/offline.js',
  'js/parts/arduinoBoard.js',
  'js/parts/basic.js',
  'js/parts/bulbModel.js',
  'js/parts/consumerUnit.js',
  'js/parts/controller.js',
  'js/parts/advanced.js',
  'js/parts/advanced-core.js',
  'images/tray/acbulb.png',
  'images/tray/arduino.png',
  'images/tray/battery.png',
  'images/tray/button.png',
  'images/tray/buzzer.png',
  'images/tray/cap.png',
  'images/tray/cc.png',
  'images/tray/cu.png',
  'images/tray/dcbulb.png',
  'images/tray/diode.png',
  'images/tray/fuse.png',
  'images/tray/gate.png',
  'images/tray/inter.png',
  'images/tray/iron.png',
  'images/tray/jbox.png',
  'images/tray/lamp.png',
  'images/tray/ldr.png',
  'images/tray/led.png',
  'images/tray/motor.png',
  'images/tray/ne555.png',
  'images/tray/node.png',
  'images/tray/npn.png',
  'images/tray/pot.png',
  'images/tray/resistor.png',
  'images/tray/seg7.png',
  'images/tray/socket.png',
  'images/tray/solar.png',
  'images/tray/switch.png',
  'images/tray/switch2.png',
  'images/tray/transformer.png',
  'images/tray/wire.png',
  'images/tray/zener.png',
  'js/parts/extras.js',
  'js/parts/helpers.js',
  'js/parts/jointBox.js',
  'js/parts/textures.js',
  'js/parts/transistor.js',
  'js/projects.js',
  'js/members.js',
  'js/rank.js',
  'js/score.js',
  'js/simulation.js',
  'js/state.js',
  'js/table.js',
  'js/toolbox.js',
  'js/ui.js',
  'js/uiScale.js',
  'js/view.js',
  'js/workbench.js',
  'manifest.webmanifest',
  'styles.css',
  'vendor/capacitor/core/index.js',
  'vendor/three/build/three.module.js',
  'vendor/three/examples/jsm/controls/OrbitControls.js'
];
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // add one by one so a single failed file never blocks the install
    await Promise.all(SHELL.map(u => cache.add(u).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co')) {
    if (!url.pathname.startsWith('/storage/v1/object/public/')) return; // Never cache auth or database responses.
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(req);
      if (hit) {
        fetch(req).then(res => { if (res.ok || res.type === 'opaque') cache.put(req, res); }).catch(() => {});
        return hit;
      }
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') await cache.put(req, res.clone());
        return res;
      } catch { return Response.error(); }
    })());
    return;
  }

  // Pages, scripts and styles: newest copy when online, cached copy when offline.
  if (url.origin === location.origin && (req.mode === 'navigate' || /\.(html|js|css|webmanifest|sql)$/.test(url.pathname))) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) (await caches.open(VERSION)).put(req, res.clone());
        return res;
      } catch {
        return (await caches.match(req)) || (req.mode === 'navigate' ? await caches.match('index.html') : Response.error());
      }
    })());
    return;
  }

  // Images, icons and the pinned CDN libraries: cached copy first.
  e.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') (await caches.open(VERSION)).put(req, res.clone());
      return res;
    } catch { return Response.error(); }
  })());
});


