import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import {
  isSupabaseConfigured,
  readAllFromSupabase,
  writeChangesToSupabase,
  seedSupabaseIfEmpty,
  checkSupabaseHealth,
  getSupabaseQuotaState,
  classifySupabaseError,
} from './supabaseDb.js';
import {
  logSecurityEvent,
  prototypePollutionGuard,
  sanitizeText,
  sanitizePhone,
  sanitizeId,
  isValidEmail,
  digitsOnly,
  phonesMatch,
  toFiniteNumber,
  detectBotSubmission,
} from './security.js';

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
const SUBSCRIBERS_FILE = path.join(__dirname, 'bot', 'subscribers.json');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const ALLOWED_ORDER_STATUSES = new Set([
  'yangi',
  'tayyorlanmoqda',
  'yetkazilmoqda',
  'yetib_bordi',
  'yetkazildi',
  'bekor_qilindi',
]);

function getAuthSecret() {
  const explicit = String(process.env.AUTH_SECRET || '').trim();
  if (explicit) return explicit;
  const seed = `${process.env.ADMIN_PASSWORD || ''}:${process.env.SUPABASE_SERVICE_ROLE_KEY || ''}:qurtop`;
  return crypto.createHash('sha256').update(seed).digest('hex');
}

function safeCompareText(a, b) {
  const bufA = Buffer.from(String(a ?? ''), 'utf-8');
  const bufB = Buffer.from(String(b ?? ''), 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signSessionToken(payload) {
  const body = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');

  if (!safeCompareText(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.exp || Date.now() > Number(parsed.exp)) return null;
    if (parsed.role !== 'admin' && parsed.role !== 'worker') return null;
    return parsed;
  } catch {
    return null;
  }
}

function getBearerUser(req) {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return null;
  return verifySessionToken(authHeader.slice(7).trim());
}

function generateWorkerLogin(fullName) {
  if (!fullName) return 'ishchi_' + Math.floor(100 + Math.random() * 900);
  const map = {
    'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'zh','з':'z',
    'и':'i','й':'y','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r',
    'с':'s','т':'t','у':'u','ф':'f','х':'x','ц':'ts','ч':'ch','ш':'sh','щ':'sh',
    'ъ':'','ы':'y','ь':'','э':'e','ю':'yu','я':'ya','ў':'o','қ':'q','ғ':'g','ҳ':'h',
  };
  let result = '';
  for (const ch of String(fullName).toLowerCase().trim()) {
    if (map[ch]) result += map[ch];
    else if (/[a-z0-9]/.test(ch)) result += ch;
    else if (ch === ' ' || ch === '-' || ch === '_') result += '_';
  }
  result = result.replace(/_+/g, '_').replace(/^_+|_+$/g, '');
  return result || 'ishchi';
}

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

async function persistChanges(partialChanges, merged) {
  merged.updatedAt = Date.now();
  if (isSupabaseConfigured()) {
    await writeChangesToSupabase(partialChanges, merged.updatedAt);
  }
  memoryCache = merged;
  try {
    writeDbAtomic(merged);
  } catch (fsErr) {
    console.warn('Lokal zaxira fayliga yozishda ogohlantirish:', fsErr.message);
  }
  return merged.updatedAt;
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

// ─── Telegram Server-Side Integratsiyasi ────────────────────────────────────
function escapeTgHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function fmtMoney(val) {
  return `${Math.round(Number(val) || 0).toLocaleString('ru-RU')} so'm`;
}

function loadLocalSubscriberIds() {
  try {
    if (fs.existsSync(SUBSCRIBERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SUBSCRIBERS_FILE, 'utf-8'));
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    }
  } catch {
    // ignore
  }
  return [];
}

async function sendTelegramMessage(htmlText) {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!token) return false;
  const apiBase = `https://api.telegram.org/bot${token}`;

  const chatIds = new Set(loadLocalSubscriberIds());
  if (process.env.TELEGRAM_CHAT_IDS) {
    for (const id of String(process.env.TELEGRAM_CHAT_IDS).split(',')) {
      if (id.trim()) chatIds.add(id.trim());
    }
  }

  if (chatIds.size === 0) {
    try {
      const updRes = await fetch(`${apiBase}/getUpdates?limit=50`);
      const updData = await updRes.json();
      if (updData?.ok && Array.isArray(updData.result)) {
        for (const u of updData.result) {
          const cid = u?.message?.chat?.id || u?.callback_query?.message?.chat?.id;
          if (cid) chatIds.add(String(cid));
        }
      }
    } catch {
      // ignore
    }
  }

  if (chatIds.size === 0) return false;

  let sent = false;
  for (const chatId of chatIds) {
    try {
      const r = await fetch(`${apiBase}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: htmlText,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      });
      if (r.ok) sent = true;
    } catch {
      // ignore
    }
  }
  return sent;
}

async function notifyOrderCreated(order) {
  const role = String(order.createdByRole || '').toLowerCase();
  const header = role === 'worker'
    ? '🚚 <b>DILLER SAVDOSI (YANGI ZAKAZ)</b>'
    : role === 'admin'
      ? '👑 <b>ADMIN ZAKAZI (URIB KETILDI)</b>'
      : '🛒 <b>YANGI MIJOZ ZAKAZI</b>';

  const itemsText = (order.items || [])
    .map((it, idx) => `  ${idx + 1}. ${escapeTgHtml(it.name)} — <b>${it.quantity} ${escapeTgHtml(it.unit)}</b> (${fmtMoney(it.sum)})`)
    .join('\n');

  const debt = Number(order.debtAmount || 0);
  const text =
    `${header}\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `🆔 <b>ID:</b> <code>${escapeTgHtml(order.id)}</code>\n` +
    `🏪 <b>Do'kon:</b> ${escapeTgHtml(order.shopName)}\n` +
    `👤 <b>Mijoz:</b> ${escapeTgHtml(order.contactPerson)}\n` +
    `📞 <b>Telefon:</b> ${escapeTgHtml(order.phone)}\n` +
    `📍 <b>Manzil:</b> ${escapeTgHtml(order.address)}\n\n` +
    `📦 <b>Mahsulotlar:</b>\n${itemsText}\n\n` +
    `💰 <b>Jami summa:</b> ${fmtMoney(order.totalSum)}\n` +
    `💵 <b>To'langan:</b> ${fmtMoney(order.paidAmount)}\n` +
    `${debt > 0 ? `🔴 <b>Nasiya (Qarz):</b> ${fmtMoney(debt)}` : `🟢 <b>To'lov:</b> To'liq / Kutilmoqda`}\n` +
    `━━━━━━━━━━━━━━━━━━━━`;

  await sendTelegramMessage(text);
}

async function notifyOrderCancelled(order, actorLabel) {
  const text =
    `❌ <b>BUYURTMA BEKOR QILINDI (${escapeTgHtml(actorLabel)})</b>\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `🆔 <b>ID:</b> <code>${escapeTgHtml(order.id)}</code>\n` +
    `🏪 <b>Do'kon:</b> ${escapeTgHtml(order.shopName)}\n` +
    `📞 <b>Telefon:</b> ${escapeTgHtml(order.phone)}\n` +
    `💰 <b>Summa (daromadga kirmaydi):</b> ${fmtMoney(order.totalSum)}\n` +
    `✍️ <b>Sabab:</b> ${escapeTgHtml(order.cancelReason)}\n` +
    `━━━━━━━━━━━━━━━━━━━━`;

  await sendTelegramMessage(text);
}

// ─── Buyurtma va Ma'lumot Validatsiyasi ─────────────────────────────────────
function sanitizeLocation(loc) {
  if (!loc || typeof loc !== 'object') {
    return null;
  }
  const lat = Number(loc.lat);
  const lng = Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return {
    lat,
    lng,
    accuracy: Number.isFinite(Number(loc.accuracy)) ? Number(loc.accuracy) : null,
    address: loc.address ? sanitizeText(loc.address, 250) : undefined,
    addressText: loc.addressText ? sanitizeText(loc.addressText, 250) : undefined,
    source: sanitizeText(loc.source || "GPS Joylashuv", 80),
  };
}

function buildValidatedOrder(rawOrder, { dbProducts, staffUser }) {
  const isStaff = Boolean(staffUser);
  const shopName = sanitizeText(rawOrder?.shopName, 120);
  if (!shopName) throw new Error("Do'kon nomi kiritilishi shart");

  const phone = sanitizePhone(rawOrder?.phone);
  if (digitsOnly(phone).length < 9) {
    throw new Error("Telefon raqami noto'g'ri");
  }

  const contactPerson = sanitizeText(rawOrder?.contactPerson || shopName, 120);
  const address = sanitizeText(rawOrder?.address || "Do'konga yetkazish", 260);
  const comment = sanitizeText(rawOrder?.comment || rawOrder?.notes || '', 300);
  const userEmail = sanitizeText(rawOrder?.userEmail || '', 120);
  if (!isValidEmail(userEmail)) {
    throw new Error("Email manzili noto'g'ri");
  }

  const rawItems = Array.isArray(rawOrder?.items) ? rawOrder.items : [];
  if (rawItems.length === 0 || rawItems.length > 100) {
    throw new Error("Buyurtmada kamida 1 ta mahsulot bo'lishi kerak");
  }

  const normalizedItems = [];
  for (const item of rawItems) {
    const qty = toFiniteNumber(item?.quantity, 0);
    if (qty <= 0 || qty > 100000) {
      throw new Error("Mahsulot miqdori musbat son bo'lishi kerak");
    }

    const dbProd = (dbProducts || []).find(
      (p) => (item?.id && p.id === item.id) || (item?.name && p.name === item.name)
    );
    const pkgType = sanitizeText(item?.packageType || item?.unit || '', 30);
    const dbOpt = dbProd?.packageOptions?.find(
      (o) => o.type === pkgType || o.unit === pkgType
    ) || dbProd?.packageOptions?.[0];

    let unitPrice = 0;
    if (isStaff) {
      unitPrice = toFiniteNumber(item?.price, -1);
      if (unitPrice < 0 || unitPrice > 100000000) {
        throw new Error("Mahsulot narxi manfiy bo'lmasligi kerak");
      }
    } else {
      if (!dbProd || !dbOpt) {
        throw new Error("Tanlangan mahsulot katalogda topilmadi");
      }
      const discount = Math.min(90, Math.max(0, toFiniteNumber(dbProd.discountPercent, 0)));
      const basePrice = Math.max(0, toFiniteNumber(dbOpt.originalPrice || dbOpt.price, 0));
      unitPrice = Math.round((basePrice * (100 - discount)) / 100);
    }

    const itemSum = Math.round(unitPrice * qty);
    normalizedItems.push({
      id: dbProd?.id || sanitizeText(item?.id || '', 64),
      name: dbProd?.name || sanitizeText(item?.name || 'Qurt', 120),
      packageType: dbOpt?.type || pkgType || 'dona',
      formatLabel: sanitizeText(item?.formatLabel || dbOpt?.label || pkgType || 'dona', 60),
      unit: dbOpt?.unit || sanitizeText(item?.unit || pkgType || 'dona', 24),
      quantity: qty,
      price: unitPrice,
      sum: itemSum,
    });
  }

  const totalSum = normalizedItems.reduce((acc, it) => acc + it.sum, 0);

  let paidAmount = 0;
  let debtAmount = totalSum;
  let paymentStatus = 'tolanmagan';
  let status = 'yangi';

  if (isStaff) {
    const reqPaid = toFiniteNumber(rawOrder?.paidAmount, 0);
    if (reqPaid < 0) throw new Error("To'langan summa manfiy bo'lmasligi kerak");
    paidAmount = Math.min(totalSum, Math.round(reqPaid));
    debtAmount = Math.max(0, totalSum - paidAmount);
    paymentStatus = debtAmount === 0 ? 'tolandi' : 'qarz';
    if (rawOrder?.status && ALLOWED_ORDER_STATUSES.has(rawOrder.status)) {
      status = rawOrder.status;
    }
  }

  const summaryCounts = {};
  for (const it of normalizedItems) {
    summaryCounts[it.unit] = (summaryCounts[it.unit] || 0) + it.quantity;
  }
  const summaryText = Object.entries(summaryCounts)
    .map(([u, q]) => `${q} ${u}`)
    .join(', ') || 'Buyurtma';

  const orderId = sanitizeId(rawOrder?.id, 40) ||
    `ORD-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;

  return {
    id: orderId,
    createdAt: new Date().toISOString(),
    shopName,
    contactPerson,
    phone,
    address,
    comment,
    notes: comment,
    userEmail,
    location: sanitizeLocation(rawOrder?.location),
    items: normalizedItems,
    summaryText,
    totalSum,
    paidAmount,
    debtAmount,
    paymentMethod: sanitizeText(rawOrder?.paymentMethod || 'Naqd pul (Yetkazilganda)', 60),
    paymentStatus,
    status,
    assignedWorker: isStaff ? sanitizeText(rawOrder?.assignedWorker || '', 100) : '',
    createdByRole: isStaff ? staffUser.role : 'client',
    createdByName: isStaff ? sanitizeText(staffUser.name, 100) : contactPerson,
    source: isStaff ? (staffUser.role === 'worker' ? 'ishchi_urgan' : 'admin_urgan') : 'client_app',
  };
}

function sanitizeOrdersForStaffSync(rawOrders, existingOrders) {
  if (!Array.isArray(rawOrders)) return [];
  const existingMap = new Map((existingOrders || []).map((o) => [o.id, o]));
  const result = [];
  for (const raw of rawOrders) {
    if (!raw || !raw.id) continue;
    const prev = existingMap.get(raw.id);
    const items = Array.isArray(raw.items) ? raw.items.map((it) => {
      const qty = Math.max(0, toFiniteNumber(it?.quantity, 0));
      const price = Math.max(0, toFiniteNumber(it?.price, 0));
      return {
        ...it,
        id: sanitizeText(it?.id || '', 64),
        name: sanitizeText(it?.name || 'Mahsulot', 120),
        unit: sanitizeText(it?.unit || 'dona', 24),
        quantity: qty,
        price,
        sum: Math.round(qty * price),
      };
    }) : (prev?.items || []);

    const computedTotal = items.length > 0
      ? items.reduce((s, it) => s + (Number(it.sum) || 0), 0)
      : Math.max(0, toFiniteNumber(raw.totalSum, prev?.totalSum || 0));

    const paid = Math.min(computedTotal, Math.max(0, toFiniteNumber(raw.paidAmount, 0)));
    const debt = Math.max(0, computedTotal - paid);
    const status = ALLOWED_ORDER_STATUSES.has(raw.status) ? raw.status : (prev?.status || 'yangi');

    result.push({
      ...raw,
      id: sanitizeText(raw.id, 48),
      shopName: sanitizeText(raw.shopName || prev?.shopName || "Do'kon", 120),
      contactPerson: sanitizeText(raw.contactPerson || prev?.contactPerson || '', 120),
      phone: sanitizePhone(raw.phone || prev?.phone || ''),
      address: sanitizeText(raw.address || prev?.address || '', 260),
      cancelReason: raw.cancelReason ? sanitizeText(raw.cancelReason, 300) : '',
      items,
      totalSum: computedTotal,
      paidAmount: paid,
      debtAmount: debt,
      paymentStatus: raw.paymentStatus === 'tolanmagan' && paid === 0 ? 'tolanmagan' : (debt === 0 ? 'tolandi' : 'qarz'),
      status,
    });
  }
  return result;
}

function sanitizeProductsForAdminSync(rawProducts) {
  if (!Array.isArray(rawProducts)) return [];
  return rawProducts.filter((p) => p && p.id).map((p) => ({
    ...p,
    id: sanitizeText(p.id, 64),
    name: sanitizeText(p.name, 140),
    description: sanitizeText(p.description || '', 500),
    badge: sanitizeText(p.badge || '', 60),
    xatolik: p.xatolik ? sanitizeText(p.xatolik, 300) : null,
    discountPercent: Math.min(90, Math.max(0, toFiniteNumber(p.discountPercent, 0))),
    stockCount: p.stockCount === null || p.stockCount === undefined || p.stockCount === ''
      ? null
      : Math.min(2147483647, Math.max(0, Math.round(toFiniteNumber(p.stockCount, 0)))),
    packageOptions: Array.isArray(p.packageOptions)
      ? p.packageOptions.map((opt) => ({
          ...opt,
          type: sanitizeText(opt.type, 24),
          label: sanitizeText(opt.label, 60),
          sublabel: sanitizeText(opt.sublabel, 120),
          unit: sanitizeText(opt.unit, 24),
          price: Math.max(0, Math.round(toFiniteNumber(opt.price, 0))),
          minOrder: Math.max(1, Math.round(toFiniteNumber(opt.minOrder, 1))),
          step: Math.max(1, Math.round(toFiniteNumber(opt.step, 1))),
        }))
      : [],
  }));
}

function sanitizeWorkersForAdminSync(rawWorkers, existingWorkers) {
  if (!Array.isArray(rawWorkers)) return [];
  const prevMap = new Map((existingWorkers || []).map((w) => [w.id, w]));
  return rawWorkers.filter((w) => w && w.id).map((w) => {
    const prev = prevMap.get(w.id);
    const defaultPass = String(process.env.WORKER_DEFAULT_PASSWORD || process.env.ADMIN_PASSWORD || 'admin_qurt');
    return {
      ...w,
      id: sanitizeText(w.id, 64),
      name: sanitizeText(w.name, 120),
      role: sanitizeText(w.role || 'Kuryer', 80),
      phone: sanitizePhone(w.phone || ''),
      region: sanitizeText(w.region || '', 120),
      vehicle: sanitizeText(w.vehicle || '', 80),
      login: sanitizeText(w.login || generateWorkerLogin(w.name), 64),
      password: String(w.password || prev?.password || defaultPass).slice(0, 64),
    };
  });
}

function stripSensitiveData(db, staffUser, clientPhone) {
  const isAdmin = staffUser?.role === 'admin';
  const isStaff = staffUser?.role === 'admin' || staffUser?.role === 'worker';

  const safeWorkers = (db.workers || []).map((w) => {
    if (isAdmin) return w;
    return {
      id: w.id,
      name: w.name,
      role: w.role,
      region: w.region,
      vehicle: w.vehicle,
      phone: w.phone,
    };
  });

  const safeUsers = isStaff
    ? (db.users || []).map(({ password: _pwd, ...rest }) => rest)
    : [];

  let safeOrders = [];
  if (isStaff) {
    safeOrders = db.orders || [];
  } else if (clientPhone && digitsOnly(clientPhone).length >= 7) {
    safeOrders = (db.orders || []).filter((o) => phonesMatch(o.phone, clientPhone));
  }

  return {
    products: db.products || [],
    orders: safeOrders,
    ordersCount: (db.orders || []).filter((o) => o.status !== 'bekor_qilindi').length,
    workers: safeWorkers,
    users: safeUsers,
    updatedAt: db.updatedAt,
  };
}

// ─── Express Ilova va Xavfsizlik Middlewarelari ──────────────────────────────
const ALLOWED_ORIGINS = new Set([
  'https://qurtop.onrender.com',
  'capacitor://localhost',
  'ionic://localhost',
  'http://localhost',
  'https://localhost',
  'http://localhost:3000',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
  ...(process.env.ALLOWED_ORIGINS
    ? String(process.env.ALLOWED_ORIGINS).split(',').map((s) => s.trim()).filter(Boolean)
    : []),
]);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://telegram.org'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://api.dicebear.com', 'https:'],
        connectSrc: [
          "'self'",
          'https://qurtop.onrender.com',
          'https://*.supabase.co',
          'https://ntfy.sh',
          'https://nominatim.openstreetmap.org',
          'http://localhost:*',
          'http://127.0.0.1:*',
        ],
        frameSrc: ["'self'", 'https://www.openstreetmap.org'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    noSniff: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin || ALLOWED_ORIGINS.has(origin)) {
      callback(null, true);
      return;
    }
    const err = new Error('CORS_FORBIDDEN');
    err.statusCode = 403;
    callback(err);
  },
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control', 'Last-Event-ID', 'X-User-Phone'],
  optionsSuccessStatus: 204,
});

app.use(corsMiddleware);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(prototypePollutionGuard);

function createRateLimitHandler(scope, message) {
  return (req, res) => {
    logSecurityEvent('RATE_LIMIT_EXCEEDED', req, { scope });
    return res.status(429).json({ ok: false, error: message });
  };
}

// 1-daraja: Umumiy API himoyasi (SSE streamdan tashqari)
const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/events',
  handler: createRateLimitHandler('api', "So'rovlar soni juda ko'p. Biroz kutib qayta urinib ko'ring."),
});

// 2-daraja: Auth / Login brute-force himoyasi (15 daqiqada 8 urinish)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler('auth', "Juda ko'p kirish urinishi. 15 daqiqadan keyin qayta urinib ko'ring."),
});

// 3-daraja: Buyurtma va yozish endpointlari (daqiqasiga cheklov)
const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler('write', "Juda tez-tez so'rov yuborilmoqda. 1 daqiqa kuting."),
});

app.use('/api', generalApiLimiter);

const dbInitPromise = initDatabase();
app.use(async (_req, _res, next) => {
  await dbInitPromise;
  next();
});

// 1. Healthcheck (faqat umumiy holat — counts/SQL/env yo'q)
app.get('/api/health', async (_req, res) => {
  const [, sbHealth] = await Promise.all([readDbAsync(), checkSupabaseHealth()]);
  const quota = getSupabaseQuotaState();
  const dbFull = Boolean(sbHealth.dbFull || quota.dbFull);
  const dbFullReason = sbHealth.dbFullReason || quota.dbFullReason || '';
  const connected = isSupabaseConfigured() ? Boolean(sbHealth.connected) : true;

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    storage: sbHealth.connected ? 'supabase' : 'json',
    connected,
    dbFull,
    ...(dbFull ? { dbFullReason } : {}),
  });
});

// 2. Autentifikatsiya (Admin & Xodim)
app.post('/api/login', authLimiter, async (req, res) => {
  const login = sanitizeText(req.body?.login || '', 80).toLowerCase();
  const password = String(req.body?.password || '').trim();

  if (!login || !password) {
    return res.status(400).json({ ok: false, error: "Login va parol kiritilishi shart!" });
  }

  const adminLogin = String(process.env.ADMIN_LOGIN || 'xayatillo_nuriddinov').trim().toLowerCase();
  const adminPassword = String(process.env.ADMIN_PASSWORD || 'admin_qurt').trim();

  if ((login === adminLogin || login === 'hayatillo_nuriddinov') && safeCompareText(password, adminPassword)) {
    const adminUser = {
      id: 'admin_root',
      name: 'Hayatillo Nuriddinov (Bosh Admin)',
      login: adminLogin,
      role: 'admin',
    };
    const token = signSessionToken(adminUser);
    return res.json({ ok: true, role: 'admin', token, user: adminUser });
  }

  const db = await readDbAsync();
  const defaultWorkerPass = String(process.env.WORKER_DEFAULT_PASSWORD || adminPassword);
  const worker = (db.workers || []).find((w) => {
    const wLogin = String(w.login || generateWorkerLogin(w.name)).toLowerCase();
    const wPass = String(w.password || defaultWorkerPass);
    const matchesLogin = wLogin === login || (w.phone && digitsOnly(w.phone) === digitsOnly(login));
    return matchesLogin && safeCompareText(password, wPass);
  });

  if (worker) {
    const { password: _pwd, ...safeWorker } = worker;
    const workerInfo = {
      ...safeWorker,
      role: 'worker',
      login: worker.login || generateWorkerLogin(worker.name),
    };
    const token = signSessionToken({
      id: workerInfo.id,
      name: workerInfo.name,
      login: workerInfo.login,
      role: 'worker',
    });
    return res.json({ ok: true, role: 'worker', token, user: workerInfo });
  }

  logSecurityEvent('AUTH_FAILED', req, { attemptedLogin: login });
  return res.status(401).json({
    ok: false,
    error: "❌ Login yoki parol noto'g'ri! Iltimos, qayta urinib ko'ring.",
  });
});

app.get('/api/auth/me', (req, res) => {
  const user = getBearerUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Sessiya faol emas' });
  return res.json({ ok: true, role: user.role, user });
});

// 3. Real-time Server-Sent Events
app.get('/api/events', async (req, res) => {
  res.status(200);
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
});

// 4. Buyurtma yaratish (Mijoz va Staff uchun — backend narx/summa va stokni qayta hisoblaydi)
app.post('/api/orders', writeLimiter, async (req, res) => {
  try {
    const staffUser = getBearerUser(req);
    const senderId = sanitizeId(req.body?.senderId || '', 32);
    const rawOrder = (req.body?.order && typeof req.body.order === 'object') ? req.body.order : req.body;

    const botReason = detectBotSubmission(rawOrder, { isStaff: Boolean(staffUser) }) ||
      detectBotSubmission(req.body, { isStaff: Boolean(staffUser) });
    if (botReason) {
      logSecurityEvent(botReason, req);
      return res.status(400).json({ ok: false, error: "So'rov tasdiqlanmadi" });
    }

    const result = await new Promise((resolve, reject) => {
      writeChain = writeChain.then(async () => {
        const existing = memoryCache || (await readDbAsync());
        const normalizedOrder = buildValidatedOrder(rawOrder, {
          dbProducts: existing.products,
          staffUser,
        });

        const nextOrders = existing.orders.some((o) => o.id === normalizedOrder.id)
          ? existing.orders
          : [normalizedOrder, ...(existing.orders || [])];

        const nextProducts = (existing.products || []).map((p) => {
          if (p.stockCount === null || p.stockCount === undefined) return p;
          const orderedQty = normalizedOrder.items
            .filter((it) => (it.id && it.id === p.id) || it.name === p.name)
            .reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
          if (orderedQty <= 0) return p;
          return { ...p, stockCount: Math.max(0, Number(p.stockCount) - orderedQty) };
        });

        const nextUsers = Array.isArray(existing.users) ? [...existing.users] : [];
        const orderPhoneDigits = digitsOnly(normalizedOrder.phone);
        if (orderPhoneDigits.length >= 9) {
          const uIdx = nextUsers.findIndex((u) => phonesMatch(u.phone, normalizedOrder.phone));
          if (uIdx >= 0) {
            nextUsers[uIdx] = {
              ...nextUsers[uIdx],
              name: normalizedOrder.contactPerson || nextUsers[uIdx].name,
              shopName: normalizedOrder.shopName || nextUsers[uIdx].shopName,
              address: normalizedOrder.address || nextUsers[uIdx].address,
              location: normalizedOrder.location || nextUsers[uIdx].location || null,
            };
          } else {
            nextUsers.push({
              id: `usr-${Date.now()}`,
              phone: normalizedOrder.phone,
              name: normalizedOrder.contactPerson || 'Mijoz',
              shopName: normalizedOrder.shopName || "Do'kon",
              address: normalizedOrder.address || '',
              location: normalizedOrder.location || null,
              avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(normalizedOrder.phone)}`,
              createdAt: new Date().toISOString(),
            });
          }
        }

        const merged = {
          ...existing,
          orders: nextOrders,
          products: nextProducts,
          users: nextUsers,
        };
        const updatedAt = await persistChanges({ orders: nextOrders, products: nextProducts, users: nextUsers }, merged);
        resolve({ order: normalizedOrder, updatedAt });
      }).catch(reject);
    });

    broadcastDbSync({
      type: 'DB_SYNCED',
      senderId,
      keys: ['orders', 'products', 'users'],
      updatedAt: result.updatedAt,
    });
    notifyOrderCreated(result.order).catch(() => {});

    const quota = getSupabaseQuotaState();
    return res.json({
      ok: true,
      order: result.order,
      updatedAt: result.updatedAt,
      dbFull: quota.dbFull,
      dbFullReason: quota.dbFullReason,
    });
  } catch (err) {
    const quota = err?.isDbFull
      ? { isDbFull: true, reason: err.dbFullReason }
      : classifySupabaseError(err?.status, err?.message);
    if (quota.isDbFull) {
      return res.status(507).json({ ok: false, dbFull: true, dbFullReason: quota.reason, error: quota.reason });
    }
    logSecurityEvent('VALIDATION_FAILED', req, { endpoint: '/api/orders', detail: err.message });
    return res.status(400).json({ ok: false, dbFull: false, error: err.message || "Buyurtma ma'lumotlari noto'g'ri" });
  }
});

// 5. Buyurtmani bekor qilish (Admin/Worker tokeni yoki mijozning mos telefoni bilan)
app.post('/api/orders/:id/cancel', writeLimiter, async (req, res) => {
  try {
    const staffUser = getBearerUser(req);
    const orderId = sanitizeId(req.params.id, 64);
    const reason = sanitizeText(req.body?.reason || req.body?.cancelReason || '', 300);
    const clientPhone = sanitizePhone(req.body?.phone || req.headers['x-user-phone'] || '');
    const senderId = sanitizeId(req.body?.senderId || '', 32);

    if (!reason) {
      return res.status(400).json({ ok: false, error: "Bekor qilish sababini kiriting" });
    }

    const result = await new Promise((resolve, reject) => {
      writeChain = writeChain.then(async () => {
        const existing = memoryCache || (await readDbAsync());
        const target = (existing.orders || []).find((o) => o.id === orderId);
        if (!target) {
          const notFound = new Error('Buyurtma topilmadi');
          notFound.statusCode = 404;
          throw notFound;
        }

        if (!staffUser && !phonesMatch(target.phone, clientPhone)) {
          const unauth = new Error("Buyurtmani bekor qilishga ruxsat yo'q");
          unauth.statusCode = 403;
          throw unauth;
        }

        if (target.status === 'yetkazildi') {
          throw new Error("Yetkazilgan buyurtmani bekor qilib bo'lmaydi");
        }
        if (target.status === 'bekor_qilindi') {
          return { order: target, updatedAt: existing.updatedAt, changed: false };
        }

        const cancelledOrder = {
          ...target,
          status: 'bekor_qilindi',
          cancelReason: reason,
          cancelledAt: new Date().toISOString(),
          cancelledBy: staffUser ? staffUser.role : 'client',
        };

        const nextOrders = (existing.orders || []).map((o) => (o.id === orderId ? cancelledOrder : o));
        const nextProducts = (existing.products || []).map((p) => {
          if (p.stockCount === null || p.stockCount === undefined) return p;
          const restoreQty = (target.items || [])
            .filter((it) => (it.id && it.id === p.id) || it.name === p.name)
            .reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
          if (restoreQty <= 0) return p;
          return { ...p, stockCount: Number(p.stockCount) + restoreQty };
        });

        const merged = { ...existing, orders: nextOrders, products: nextProducts };
        const updatedAt = await persistChanges({ orders: nextOrders, products: nextProducts }, merged);
        resolve({ order: cancelledOrder, updatedAt, changed: true });
      }).catch(reject);
    });

    if (result.changed) {
      broadcastDbSync({
        type: 'DB_SYNCED',
        senderId,
        keys: ['orders', 'products'],
        updatedAt: result.updatedAt,
      });
      const actorLabel = staffUser ? (staffUser.role === 'worker' ? 'Diller' : 'Admin') : 'Mijoz';
      notifyOrderCancelled(result.order, actorLabel).catch(() => {});
    }

    const quota = getSupabaseQuotaState();
    return res.json({
      ok: true,
      order: result.order,
      updatedAt: result.updatedAt,
      dbFull: quota.dbFull,
      dbFullReason: quota.dbFullReason,
    });
  } catch (err) {
    const quota = err?.isDbFull
      ? { isDbFull: true, reason: err.dbFullReason }
      : classifySupabaseError(err?.status, err?.message);
    if (quota.isDbFull) {
      return res.status(507).json({ ok: false, dbFull: true, dbFullReason: quota.reason, error: quota.reason });
    }
    return res.status(err.statusCode || 400).json({ ok: false, error: err.message || "Bekor qilishda xato" });
  }
});

// 6. Mijoz yukni qabul qilganini tasdiqlash
app.post('/api/orders/:id/confirm-received', writeLimiter, async (req, res) => {
  try {
    const staffUser = getBearerUser(req);
    const orderId = sanitizeId(req.params.id, 64);
    const clientPhone = sanitizePhone(req.body?.phone || req.headers['x-user-phone'] || '');
    const senderId = sanitizeId(req.body?.senderId || '', 32);

    const result = await new Promise((resolve, reject) => {
      writeChain = writeChain.then(async () => {
        const existing = memoryCache || (await readDbAsync());
        const target = (existing.orders || []).find((o) => o.id === orderId);
        if (!target) {
          const notFound = new Error('Buyurtma topilmadi');
          notFound.statusCode = 404;
          throw notFound;
        }
        if (!staffUser && !phonesMatch(target.phone, clientPhone)) {
          const unauth = new Error("Tasdiqlashga ruxsat yo'q");
          unauth.statusCode = 403;
          throw unauth;
        }
        const nextOrders = (existing.orders || []).map((o) =>
          o.id === orderId ? { ...o, status: 'yetkazildi' } : o
        );
        const merged = { ...existing, orders: nextOrders };
        const updatedAt = await persistChanges({ orders: nextOrders }, merged);
        resolve({ updatedAt });
      }).catch(reject);
    });

    broadcastDbSync({
      type: 'DB_SYNCED',
      senderId,
      keys: ['orders'],
      updatedAt: result.updatedAt,
    });
    return res.json({ ok: true, updatedAt: result.updatedAt });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ ok: false, error: err.message || "Tasdiqlashda xato" });
  }
});

// 7. Mijoz ro'yxatdan o'tishi
app.post('/api/users/register', authLimiter, async (req, res) => {
  try {
    const phone = sanitizePhone(req.body?.phone);
    if (digitsOnly(phone).length < 9) {
      return res.status(400).json({ ok: false, error: "Telefon raqami noto'g'ri" });
    }
    const name = sanitizeText(req.body?.name || 'Mijoz', 100);
    const shopName = sanitizeText(req.body?.shopName || "Do'kon", 120);
    const address = sanitizeText(req.body?.address || '', 240);
    const location = sanitizeLocation(req.body?.location);

    const saved = await new Promise((resolve, reject) => {
      writeChain = writeChain.then(async () => {
        const existing = memoryCache || (await readDbAsync());
        const users = Array.isArray(existing.users) ? [...existing.users] : [];
        const idx = users.findIndex((u) => phonesMatch(u.phone, phone));
        let userObj;
        if (idx >= 0) {
          userObj = {
            ...users[idx],
            name: name || users[idx].name,
            shopName: shopName || users[idx].shopName,
            address: address || users[idx].address,
            location: location || users[idx].location || null,
          };
          users[idx] = userObj;
        } else {
          userObj = {
            id: `usr-${Date.now()}`,
            phone,
            name,
            shopName,
            address,
            location: location || null,
            avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(phone)}`,
            createdAt: new Date().toISOString(),
          };
          users.push(userObj);
        }
        const merged = { ...existing, users };
        const updatedAt = await persistChanges({ users }, merged);
        const { password: _pwd, ...safeUser } = userObj;
        resolve({ user: safeUser, updatedAt });
      }).catch(reject);
    });

    broadcastDbSync({
      type: 'DB_SYNCED',
      keys: ['users'],
      updatedAt: saved.updatedAt,
    });

    return res.json({ ok: true, user: saved.user, updatedAt: saved.updatedAt });
  } catch (err) {
    const quota = err?.isDbFull
      ? { isDbFull: true, reason: err.dbFullReason }
      : classifySupabaseError(err?.status, err?.message);
    if (quota.isDbFull) {
      return res.status(507).json({ ok: false, dbFull: true, dbFullReason: quota.reason, error: quota.reason });
    }
    return res.status(400).json({ ok: false, error: "Ro'yxatdan o'tishda xato" });
  }
});

// 8. Bog'lanish formasini Telegramga yuborish (bot token faqat backendda!)
app.post('/api/telegram/contact', writeLimiter, async (req, res) => {
  const botReason = detectBotSubmission(req.body);
  if (botReason) {
    logSecurityEvent(botReason, req);
    return res.status(400).json({ ok: false, error: "So'rov tasdiqlanmadi" });
  }
  const name = sanitizeText(req.body?.name || '', 100);
  const phone = sanitizePhone(req.body?.phone || '');
  const message = sanitizeText(req.body?.message || '', 800);

  if (!name || !phone || !message) {
    return res.status(400).json({ ok: false, error: "Barcha maydonlarni to'ldiring" });
  }

  const text =
    `📩 <b>YANGI MUROJAAT (BOG'LANISH)</b>\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `👤 <b>Ism:</b> ${escapeTgHtml(name)}\n` +
    `📞 <b>Telefon:</b> ${escapeTgHtml(phone)}\n` +
    `💬 <b>Xabar:</b>\n${escapeTgHtml(message)}\n` +
    `━━━━━━━━━━━━━━━━━━━━`;

  const ok = await sendTelegramMessage(text);
  return res.json({ ok });
});

app.post('/api/telegram/inventory', writeLimiter, async (req, res) => {
  const staffUser = getBearerUser(req);
  if (!staffUser || staffUser.role !== 'admin') {
    logSecurityEvent('AUTH_ROLE_DENIED', req, { target: '/api/telegram/inventory', role: staffUser?.role || 'anonymous' });
    return res.status(403).json({ ok: false, error: 'Faqat admin uchun' });
  }
  const title = sanitizeText(req.body?.title || '', 120);
  const details = sanitizeText(req.body?.details || '', 500);
  if (!title || !details) return res.status(400).json({ ok: false, error: "Ma'lumot to'liq emas" });
  const ok = await sendTelegramMessage(`📦 <b>${escapeTgHtml(title)}</b>\n${escapeTgHtml(details)}`);
  return res.json({ ok });
});

// 9. Markaziy baza GET / POST (POST faqat autentifikatsiya qilingan Admin/Worker uchun!)
app.route('/api/sync-all')
  .get(async (req, res) => {
    const db = await readDbAsync();
    const quota = getSupabaseQuotaState();
    const staffUser = getBearerUser(req);
    const clientPhone = sanitizePhone(req.query?.phone || req.headers['x-user-phone'] || '');
    const safePayload = stripSensitiveData(db, staffUser, clientPhone);

    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      ...safePayload,
      dbFull: quota.dbFull,
      dbFullReason: quota.dbFullReason,
    });
  })
  .post(writeLimiter, async (req, res) => {
    const staffUser = getBearerUser(req);
    if (!staffUser) {
      logSecurityEvent('AUTH_ROLE_DENIED', req, { target: '/api/sync-all', role: 'anonymous' });
      return res.status(401).json({ ok: false, error: 'Ruxsat berilmadi. Qayta tizimga kiring.' });
    }

    try {
      const parsed = req.body || {};
      const senderId = sanitizeId(parsed.senderId || '', 32);

      // Faqat admin products/workers/users ni o'zgartira oladi
      if (
        staffUser.role !== 'admin' &&
        (Array.isArray(parsed.products) || Array.isArray(parsed.workers) || Array.isArray(parsed.users))
      ) {
        logSecurityEvent('AUTH_ROLE_DENIED', req, { target: '/api/sync-all', role: staffUser.role });
        return res.status(403).json({ ok: false, error: 'Bu amal faqat bosh admin uchun ruxsat etilgan.' });
      }

      const result = await new Promise((resolve, reject) => {
        writeChain = writeChain.then(async () => {
          const existing = memoryCache || (await readDbAsync());
          const changedKeys = [];
          const partialChanges = {};
          const merged = { ...existing };

          if (Array.isArray(parsed.products)) {
            const cleanProds = sanitizeProductsForAdminSync(parsed.products);
            merged.products = cleanProds;
            partialChanges.products = cleanProds;
            changedKeys.push('products');
          }
          if (Array.isArray(parsed.orders)) {
            const cleanOrders = sanitizeOrdersForStaffSync(parsed.orders, existing.orders);
            merged.orders = cleanOrders;
            partialChanges.orders = cleanOrders;
            changedKeys.push('orders');
          }
          if (Array.isArray(parsed.workers)) {
            const cleanWorkers = sanitizeWorkersForAdminSync(parsed.workers, existing.workers);
            merged.workers = cleanWorkers;
            partialChanges.workers = cleanWorkers;
            changedKeys.push('workers');
          }
          if (Array.isArray(parsed.users)) {
            merged.users = parsed.users.filter((u) => u && (u.id || u.phone));
            partialChanges.users = merged.users;
            changedKeys.push('users');
          }

          const updatedAt = changedKeys.length > 0
            ? await persistChanges(partialChanges, merged)
            : (existing.updatedAt || Date.now());
          resolve({ updatedAt, changedKeys });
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

      const quota = getSupabaseQuotaState();
      return res.json({
        ok: true,
        updatedAt: result.updatedAt,
        dbFull: quota.dbFull,
        dbFullReason: quota.dbFullReason,
      });
    } catch (err) {
      const quota = err?.isDbFull
        ? { isDbFull: true, reason: err.dbFullReason }
        : classifySupabaseError(err?.status, err?.message);
      console.error('POST /api/sync-all xatosi:', err.message);
      if (quota.isDbFull) {
        return res.status(507).json({
          ok: false,
          dbFull: true,
          dbFullReason: quota.reason,
          error: quota.reason,
        });
      }
      return res.status(400).json({ ok: false, dbFull: false, error: "Ma'lumotlarni saqlashda xato" });
    }
  });

// 10. Built frontend (dist/) + SPA fallback
if (fs.existsSync(DIST_DIR)) {
  app.use(
    express.static(DIST_DIR, {
      setHeaders(res, filePath) {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );

  app.get(/^\/(?!api\/).*/, (_req, res) => {
    const indexFile = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(indexFile)) {
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(indexFile);
    }
    return res.status(404).send('Not Found');
  });
} else {
  app.get(/^\/(?!api\/).*/, (_req, res) => {
    res.status(503).send('dist/ topilmadi. Avval "npm run build" buyrugini ishga tushiring.');
  });
}

// Global xato handler — mijozga hech qachon stack trace, ichki yo'l yoki env nomi chiqarmaydi
app.use((err, req, res, _next) => {
  if (err?.message === 'CORS_FORBIDDEN') {
    logSecurityEvent('CORS_BLOCKED', req);
    return res.status(403).json({ ok: false, error: 'CORS ruxsat etilmagan' });
  }
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    logSecurityEvent('PAYLOAD_TOO_LARGE', req);
    return res.status(413).json({ ok: false, error: "So'rov hajmi juda katta (maksimum 100KB)" });
  }
  if (err?.type === 'entity.parse.failed') {
    logSecurityEvent('INVALID_JSON', req);
    return res.status(400).json({ ok: false, error: "JSON formati noto'g'ri" });
  }
  logSecurityEvent('SERVER_ERROR', req, { status: err?.statusCode || 500 });
  return res.status(err?.statusCode || 500).json({
    ok: false,
    error: 'Server xatosi yuz berdi',
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 OFTOB QURT markaziy server ishga tushdi: http://0.0.0.0:${PORT}`);
  console.log(`🗄️  Asosiy baza: ${isSupabaseConfigured() ? 'Supabase (PostgreSQL)' : `Lokal JSON (${DB_FILE})`}`);
});
