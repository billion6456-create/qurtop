import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

// Markaziy Baza Fayli (barcha telefonlar va kompyuterlar uchun umumiy)
const DB_FILE = path.resolve(__dirname, 'public/data/cloud_db.json');

const sseClients = new Set();

function broadcastDevSync(meta) {
  const line = `data: ${JSON.stringify(meta)}\n\n`;
  for (const clientRes of sseClients) {
    try {
      clientRes.write(line);
    } catch {
      sseClients.delete(clientRes);
    }
  }
}

function syncBackendPlugin() {
  return {
    name: 'qurtop-sync-backend',
    configureServer(server) {
      server.middlewares.use('/api/health', (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.end(JSON.stringify({ ok: true, updatedAt: Date.now() }));
      });

      server.middlewares.use('/api/events', (req, res, next) => {
        if (req.method !== 'GET') return next();
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.write(`data: ${JSON.stringify({ type: 'CONNECTED', updatedAt: Date.now() })}\n\n`);
        sseClients.add(res);
        const hb = setInterval(() => {
          try { res.write(': keep-alive\n\n'); } catch { clearInterval(hb); sseClients.delete(res); }
        }, 25000);
        req.on('close', () => { clearInterval(hb); sseClients.delete(res); });
      });

      // 1. GET /api/sync-all
      server.middlewares.use('/api/sync-all', (req, res, next) => {
        // OPTIONS preflight
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', '*');
          res.statusCode = 204;
          res.end();
          return;
        }

        if (req.method === 'GET') {
          try {
            if (fs.existsSync(DB_FILE)) {
              const data = fs.readFileSync(DB_FILE, 'utf-8');
              res.setHeader('Content-Type', 'application/json');
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.end(data);
              return;
            }
          } catch (e) {
            console.error("DB o'qishda xato:", e);
          }
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'DB_NOT_FOUND' }));
          return;
        }

        // 2. POST /api/sync-all
        if (req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              const senderId = typeof parsed.senderId === 'string' ? parsed.senderId : '';
              let existing = {};
              if (fs.existsSync(DB_FILE)) {
                try { existing = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')); } catch { existing = {}; }
              }
              const changedKeys = [];
              const merged = { ...existing };
              if (Array.isArray(parsed.products)) { merged.products = parsed.products; changedKeys.push('products'); }
              if (Array.isArray(parsed.orders)) { merged.orders = parsed.orders; changedKeys.push('orders'); }
              if (Array.isArray(parsed.workers)) { merged.workers = parsed.workers; changedKeys.push('workers'); }
              if (Array.isArray(parsed.users)) { merged.users = parsed.users; changedKeys.push('users'); }
              merged.updatedAt = Date.now();
              fs.writeFileSync(DB_FILE, JSON.stringify(merged, null, 2), 'utf-8');
              if (changedKeys.length > 0) {
                broadcastDevSync({ type: 'DB_SYNCED', senderId, keys: changedKeys, updatedAt: merged.updatedAt });
              }
              res.setHeader('Content-Type', 'application/json');
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.end(JSON.stringify({ ok: true, updatedAt: merged.updatedAt }));
              return;
            } catch (err) {
              console.error("DB yozishda xato:", err);
              res.statusCode = 500;
              res.end(JSON.stringify({ error: err.message }));
              return;
            }
          });
          return;
        }

        next();
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), syncBackendPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false
  }
});
