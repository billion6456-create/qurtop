import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isSupabaseConfigured,
  readAllFromSupabase,
  writeChangesToSupabase,
  seedSupabaseIfEmpty,
  checkSupabaseHealth,
} from './supabaseDb.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lokal ishga tushirishda .env faylini o'qish (Render env qiymatlarini bosib ketmaydi)
function loadLocalEnvFile() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch (err) {
    console.warn(".env o'qishda ogohlantirish:", err.message);
  }
}

loadLocalEnvFile();

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.join(__dirname, 'dist');
const SEED_DB_FILE = path.join(__dirname, 'public', 'data', 'cloud_db.json');
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'public', 'data');
const DB_FILE = path.join(DATA_DIR, 'cloud_db.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const sseClients = new Set();
let writeChain = Promise.resolve();
let memoryCache = null;

function ensureDatabaseFile() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    if (SEED_DB_FILE !== DB_FILE && fs.existsSync(SEED_DB_FILE)) {
      fs.copyFileSync(SEED_DB_FILE, DB_FILE);
    } else {
      const initial = {
        products: [],
        orders: [],
        workers: [],
        users: [],
        updatedAt: Date.now(),
      };
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    }
  }
}

function readDbLocal() {
  ensureDatabaseFile();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      products: Array.isArray(parsed.products) ? parsed.products : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      workers: Array.isArray(parsed.workers) ? parsed.workers : [],
      users: Array.isArray(parsed.users) ? parsed.users : [],
      updatedAt: parsed.updatedAt || Date.now(),
    };
  } catch (err) {
    console.error("DB o'qishda xato:", err.message);
    return { products: [], orders: [], workers: [], users: [], updatedAt: Date.now() };
  }
}

function writeDbAtomic(nextData) {
  ensureDatabaseFile();
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(nextData, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

async function initDatabase() {
  ensureDatabaseFile();
  const localSeed = readDbLocal();
  memoryCache = localSeed;

  if (isSupabaseConfigured()) {
    try {
      const seeded = await seedSupabaseIfEmpty(localSeed);
      memoryCache = {
        products: seeded.products,
        orders: seeded.orders,
        workers: seeded.workers,
        users: seeded.users,
        updatedAt: seeded.updatedAt,
      };
      console.log('✅ Supabase ma’lumotlar bazasi faol ulandi.');
    } catch (err) {
      console.error('⚠️ Supabase boshlang‘ich yuklash xatosi (lokal kesh ishlatilmoqda):', err.message);
    }
  } else {
    console.log('ℹ️ Supabase env sozlanmagan — lokal JSON baza (cloud_db.json) ishlatilmoqda.');
  }
}

async function readDbAsync() {
  if (isSupabaseConfigured()) {
    try {
      const remote = await readAllFromSupabase();
      const snapshot = {
        products: remote.products,
        orders: remote.orders,
        workers: remote.workers,
        users: remote.users,
        updatedAt: remote.updatedAt,
      };
      memoryCache = snapshot;
      return snapshot;
    } catch (err) {
      console.error("Supabase o'qish xatosi:", err.message);
      return memoryCache || readDbLocal();
    }
  }
  const local = readDbLocal();
  memoryCache = local;
  return local;
}

const ALLOWED_ORIGINS = new Set([
  'https://qurtop.onrender.com',
  'capacitor://localhost',
  'ionic://localhost',
  'http://localhost',
  'https://localhost',
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
]);

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return (
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
    /^https:\/\/[a-z0-9-]+\.onrender\.com$/i.test(origin)
  );
}

function setCorsHeaders(req, res) {
  const origin = req?.headers?.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cache-Control, Last-Event-ID');
}

function sendJson(req, res, statusCode, payload) {
  setCorsHeaders(req, res);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function broadcastDbSync(meta) {
  const line = `data: ${JSON.stringify(meta)}\n\n`;
  for (const clientRes of sseClients) {
    try {
      clientRes.write(line);
    } catch {
      sseClients.delete(clientRes);
    }
  }
}

function readRequestBody(req, maxBytes = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

function serveStaticFile(res, filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;
    const ext = path.extname(filePath).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    if (ext === '.html') {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
    fs.createReadStream(filePath).pipe(res);
    return true;
  } catch {
    return false;
  }
}

const dbInitPromise = initDatabase();

const server = http.createServer(async (req, res) => {
  await dbInitPromise;
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  if (req.method === 'OPTIONS') {
    setCorsHeaders(req, res);
    res.statusCode = 204;
    res.end();
    return;
  }

  // 1. Healthcheck
  if (pathname === '/api/health' && req.method === 'GET') {
    const [db, sbHealth] = await Promise.all([readDbAsync(), checkSupabaseHealth()]);
    sendJson(req, res, 200, {
      ok: true,
      storage: sbHealth.connected ? 'supabase' : 'json',
      supabase: sbHealth,
      updatedAt: db.updatedAt,
      counts: {
        products: db.products.length,
        orders: db.orders.length,
        workers: db.workers.length,
        users: db.users.length,
      },
    });
    return;
  }

  // 2. Real-time Server-Sent Events (Sayt <-> APK jonli sinxronizatsiya)
  if (pathname === '/api/events' && req.method === 'GET') {
    setCorsHeaders(req, res);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const db = memoryCache || (await readDbAsync());
    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', updatedAt: db.updatedAt })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keep-alive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
    return;
  }

  // 3. Markaziy baza GET / POST
  if (pathname === '/api/sync-all') {
    if (req.method === 'GET') {
      const db = await readDbAsync();
      sendJson(req, res, 200, db);
      return;
    }

    if (req.method === 'POST') {
      try {
        const raw = await readRequestBody(req);
        const parsed = JSON.parse(raw || '{}');
        const senderId = typeof parsed.senderId === 'string' ? parsed.senderId : '';

        const result = await new Promise((resolve, reject) => {
          writeChain = writeChain.then(async () => {
            const existing = memoryCache || (await readDbAsync());
            const changedKeys = [];
            const partialChanges = {};
            const merged = { ...existing };

            if (Array.isArray(parsed.products)) {
              merged.products = parsed.products;
              partialChanges.products = parsed.products;
              changedKeys.push('products');
            }
            if (Array.isArray(parsed.orders)) {
              merged.orders = parsed.orders;
              partialChanges.orders = parsed.orders;
              changedKeys.push('orders');
            }
            if (Array.isArray(parsed.workers)) {
              merged.workers = parsed.workers;
              partialChanges.workers = parsed.workers;
              changedKeys.push('workers');
            }
            if (Array.isArray(parsed.users)) {
              merged.users = parsed.users;
              partialChanges.users = parsed.users;
              changedKeys.push('users');
            }

            merged.updatedAt = Date.now();
            if (isSupabaseConfigured() && changedKeys.length > 0) {
              await writeChangesToSupabase(partialChanges, merged.updatedAt);
            }
            memoryCache = merged;
            try {
              writeDbAtomic(merged);
            } catch (fsErr) {
              console.warn("Lokal zaxira fayliga yozishda ogohlantirish:", fsErr.message);
            }
            resolve({ updatedAt: merged.updatedAt, changedKeys });
          }).catch(reject);
        });

        if (result.changedKeys.length > 0) {
          broadcastDbSync({
            type: 'DB_SYNCED',
            senderId,
            keys: result.changedKeys,
            updatedAt: result.updatedAt,
          });
        }

        sendJson(req, res, 200, { ok: true, updatedAt: result.updatedAt });
      } catch (err) {
        console.error('POST /api/sync-all xatosi:', err.message);
        sendJson(req, res, 400, { ok: false, error: err.message });
      }
      return;
    }

    sendJson(req, res, 405, { ok: false, error: 'Method Not Allowed' });
    return;
  }

  // 4. Built frontend (dist/) + SPA fallback
  if (!fs.existsSync(DIST_DIR)) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('dist/ topilmadi. Avval "npm run build" buyrugini ishga tushiring.');
    return;
  }

  const safeRelPath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const requestedFile = path.join(DIST_DIR, safeRelPath === '/' ? 'index.html' : safeRelPath);
  if (requestedFile.startsWith(DIST_DIR) && serveStaticFile(res, requestedFile)) {
    return;
  }

  // React Router sahifalari (/admin va h.k.)
  const indexFile = path.join(DIST_DIR, 'index.html');
  if (serveStaticFile(res, indexFile)) {
    return;
  }

  res.statusCode = 404;
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 QURTOP markaziy server ishga tushdi: http://0.0.0.0:${PORT}`);
  console.log(`🗄️  Asosiy baza: ${isSupabaseConfigured() ? 'Supabase (PostgreSQL)' : `Lokal JSON (${DB_FILE})`}`);
});
