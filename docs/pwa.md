# Mobile app (PWA)

The web app can be installed on a phone's home screen and then opens full screen like a normal app. There is an "ติดตั้งแอป" card in Settings; on iPhone, use Safari's Share → "เพิ่มไปยังหน้าจอโฮม".

- `public/manifest.webmanifest` holds the app name, colors, shortcuts and icons.
- The icons in `public/icons/` are rendered from `apps/frontend/icons/*.svg`.
- `public/sw.js` is a small hand-written service worker, registered in production builds only. It caches the app files (HTML, JS, CSS, icons) so the app opens quickly, and shows a "no internet" screen when offline.
- **It never caches `/api` responses**, so every number on screen comes live from the server.
- After a deploy, the next page load picks up the new version automatically.
