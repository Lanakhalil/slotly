import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createApp } from './app.mjs';

const demo = process.argv.includes('--demo');
const dbPath = resolve(
  process.env.SLOTLY_DB_PATH || (demo ? 'data/slotly-demo.sqlite' : 'data/slotly.sqlite'),
);
mkdirSync(dirname(dbPath), { recursive: true });
const { app, close } = createApp({
  dbPath,
  demo,
  adminEmail: process.env.SLOTLY_ADMIN_EMAIL,
  adminPassword: process.env.SLOTLY_ADMIN_PASSWORD,
  secureCookies: process.env.SLOTLY_SECURE_COOKIES === 'true',
  staticDir: resolve('dist/slotly/browser'),
});
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const server = app.listen(port, host, () =>
  console.log(`Slotly API listening at http://${host}:${port}`),
);
function shutdown() {
  close();
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
