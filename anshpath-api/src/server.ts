import fs from 'node:fs';
import path from 'node:path';
import { App } from './app';
import { loadConfig } from './config';
import { makeHttp } from './http';

const cfg = loadConfig();
const app = new App(cfg, process.env.ANSHPATH_FILES || 'data');
const server = makeHttp(app).listen(cfg.port, '127.0.0.1', () => console.log(`anshpath-api on 127.0.0.1:${cfg.port}`));

let busy = false;
const timer = setInterval(async () => {
  if (busy) return; busy = true;
  try { await app.tick(); backup(); domains(); } catch (e) { console.error('background work', e); } finally { busy = false; }
}, 30_000);

/** One copy of the database a day, the last 14 are kept. */
function backup() {
  const dir = path.join(cfg.dataDir, 'backups'); const file = path.join(dir, `${new Date().toISOString().slice(0, 10)}.db`);
  if (fs.existsSync(file)) return; fs.mkdirSync(dir, { recursive: true });
  app.sql.raw.prepare('VACUUM INTO ?').run(`${file}.part`); fs.renameSync(`${file}.part`, file);
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.db')).sort().slice(0, -14)) fs.rmSync(path.join(dir, f));
}

/** Web addresses of approved stores for the server's certificate script (store-domains.sh), and its answer back. */
function domains() {
  // A paused store keeps its address: its page tells customers that it is closed for now.
  const open = [...app.stores.find({ status: 'Live' }), ...app.stores.find({ status: 'Paused' })]; const want = open.filter((s) => s.domain);
  const file = path.join(cfg.dataDir, 'domains.txt'); const text = [...open.map((s) => `${s.slug}.${cfg.baseDomain}`), ...want.map((s) => s.domain)].sort().join('\n');
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) fs.writeFileSync(file, text);
  const live = path.join(cfg.dataDir, 'domains-live.txt'); if (!fs.existsSync(live)) return;
  const ready = new Set(fs.readFileSync(live, 'utf8').split('\n'));
  for (const s of want) if (s.domainStatus !== 'Live' && ready.has(s.domain!)) { s.domainStatus = 'Live'; app.stores.save(s); app.notifyStore(s, { type: 'admin', title: 'Your domain is live', body: s.domain!, link: '/setup' }); app.flush(); }
}

const stop = () => { clearInterval(timer); server.close(() => { app.close(); process.exit(0); }); setTimeout(() => process.exit(0), 5000).unref(); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
