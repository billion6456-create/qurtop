// QURTOP — Supabase REST (PostgREST) Baza Moduli
// Tashqi npm paket talab qilmaydi — Node.js built-in fetch orqali ishlaydi.

const TABLES = {
  products: 'qurtop_products',
  orders: 'qurtop_orders',
  workers: 'qurtop_workers',
  users: 'qurtop_users',
  meta: 'qurtop_meta',
};

function getConfig() {
  const url = String(
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim().replace(/\/+$/, '');
  const key = String(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  return { url, key, enabled: Boolean(url && key) };
}

export function isSupabaseConfigured() {
  return getConfig().enabled;
}

let dbFullState = {
  dbFull: false,
  dbFullReason: '',
};

export function getSupabaseQuotaState() {
  return { ...dbFullState };
}

/**
 * Faqat haqiqiy xotira/kvota/limit/read-only xatolarini aniqlaydi.
 * Oddiy tarmoq uzilishi, 404 yoki vaqtinchalik 5xx bilan adashtirmaydi.
 */
export function classifySupabaseError(statusCode, rawText = '') {
  const status = Number(statusCode) || 0;
  const text = String(rawText || '');
  const lower = text.toLowerCase();

  let parsedCode = '';
  let parsedMessage = '';
  try {
    const obj = JSON.parse(text);
    parsedCode = String(obj?.code || '').trim();
    parsedMessage = `${obj?.message || ''} ${obj?.details || ''} ${obj?.hint || ''}`.toLowerCase();
  } catch {
    // plain text error
  }

  const combined = `${lower} ${parsedMessage}`;

  // PostgreSQL disk/config/read-only SQLSTATE kodlari
  if (parsedCode === '53100' || parsedCode === '53400' || parsedCode === '25006') {
    return {
      isDbFull: true,
      reason: parsedCode === '25006'
        ? 'Supabase bazasi read-only (faqat o‘qish) rejimiga o‘tgan.'
        : 'Supabase xotirasi yoki konfiguratsiya limiti to‘lgan.',
    };
  }

  if (status === 507) {
    return { isDbFull: true, reason: 'Supabase xotira limiti to‘lgan (HTTP 507).' };
  }

  const quotaPatterns = [
    /disk\s+full/i,
    /no\s+space\s+left\s+on\s+device/i,
    /could\s+not\s+extend\s+file/i,
    /insufficient\s+storage/i,
    /out\s+of\s+disk/i,
    /tablespace.*full/i,
    /database\s+size\s+limit/i,
    /storage\s+(?:quota|limit|capacity).*?(?:exceeded|reached|full)/i,
    /(?:exceeded|reached)\s+(?:your\s+)?(?:database|storage|project|monthly|free\s+tier)?\s*(?:quota|limit|capacity)/i,
    /quota\s+exceeded/i,
    /read[- ]only\s+(?:mode|transaction|database)/i,
    /project\s+is\s+(?:in\s+)?read[- ]only/i,
  ];

  const matched = quotaPatterns.some((re) => re.test(combined));
  if (matched) {
    return {
      isDbFull: true,
      reason: 'Supabase xotira yoki yozish kvotasi limiti tugagan.',
    };
  }

  if (status === 402) {
    return { isDbFull: true, reason: 'Supabase tarif kvotasi tugagan (HTTP 402).' };
  }

  return { isDbFull: false, reason: '' };
}

function setQuotaErrorState(isDbFull, reason = '') {
  dbFullState = isDbFull
    ? { dbFull: true, dbFullReason: reason || 'Supabase bazasi to‘lgan.' }
    : { dbFull: false, dbFullReason: '' };
}

async function sbFetch(pathWithQuery, options = {}) {
  const { url, key, enabled } = getConfig();
  if (!enabled) {
    throw new Error('Supabase env o‘zgaruvchilari (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) sozlanmagan');
  }

  const res = await fetch(`${url}/rest/v1/${pathWithQuery}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const quota = classifySupabaseError(res.status, text);
    if (quota.isDbFull) {
      setQuotaErrorState(true, quota.reason);
    }
    const err = new Error(`Supabase xatosi (${res.status}): ${text || res.statusText}`);
    err.status = res.status;
    err.isDbFull = quota.isDbFull;
    err.dbFullReason = quota.reason;
    throw err;
  }

  setQuotaErrorState(false, '');

  const contentType = res.headers.get('content-type') || '';
  if (res.status === 204 || !contentType.includes('application/json')) {
    return null;
  }
  return res.json();
}

function encodeInIds(ids) {
  const escaped = ids.map((id) => `"${String(id).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
  return encodeURIComponent(`(${escaped.join(',')})`);
}

const PG_INT_MAX = 2147483647;

function toSafePgInt(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return Math.min(PG_INT_MAX, Math.max(0, Math.round(n)));
}

function toProductRow(p, nowIso) {
  const disc = Number(p.discountPercent);
  return {
    id: String(p.id),
    name: String(p.name || ''),
    category: String(p.category || 'shor'),
    stock_count: toSafePgInt(p.stockCount),
    discount_percent: Number.isFinite(disc) ? Math.min(100, Math.max(0, Math.round(disc))) : 0,
    data: p,
    updated_at: nowIso,
  };
}

function toOrderRow(o, nowIso) {
  const createdIso = o.createdAt && !isNaN(new Date(o.createdAt).getTime())
    ? new Date(o.createdAt).toISOString()
    : nowIso;
  return {
    id: String(o.id),
    shop_name: String(o.shopName || ''),
    contact_person: String(o.contactPerson || ''),
    phone: String(o.phone || ''),
    status: String(o.status || 'yangi'),
    payment_status: String(o.paymentStatus || 'tolandi'),
    total_sum: Number(o.totalSum) || 0,
    paid_amount: Number(o.paidAmount) || 0,
    debt_amount: Number(o.debtAmount) || 0,
    cancel_reason: o.cancelReason ? String(o.cancelReason) : null,
    created_at: createdIso,
    data: o,
    updated_at: nowIso,
  };
}

function toWorkerRow(w, nowIso) {
  return {
    id: String(w.id),
    name: String(w.name || ''),
    login: String(w.login || ''),
    phone: String(w.phone || ''),
    role: String(w.role || 'worker'),
    data: w,
    updated_at: nowIso,
  };
}

function toUserRow(u, nowIso) {
  return {
    id: String(u.id || u.phone),
    phone: String(u.phone || ''),
    name: String(u.name || ''),
    shop_name: String(u.shopName || ''),
    data: u,
    updated_at: nowIso,
  };
}

const ROW_MAPPERS = {
  products: toProductRow,
  orders: toOrderRow,
  workers: toWorkerRow,
  users: toUserRow,
};

async function replaceCollection(collectionKey, items) {
  const table = TABLES[collectionKey];
  const mapper = ROW_MAPPERS[collectionKey];
  const nowIso = new Date().toISOString();

  const list = Array.isArray(items) ? items.filter((item) => item && (item.id || item.phone)) : [];

  if (list.length === 0) {
    await sbFetch(`${table}?id=not.is.null`, { method: 'DELETE' });
    return;
  }

  const rows = list.map((item) => mapper(item, nowIso));
  await sbFetch(`${table}?on_conflict=id`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows),
  });

  const ids = rows.map((r) => r.id);
  await sbFetch(`${table}?id=not.in.${encodeInIds(ids)}`, { method: 'DELETE' });
}

export async function readAllFromSupabase() {
  const [productsRows, ordersRows, workersRows, usersRows, metaRows] = await Promise.all([
    sbFetch(`${TABLES.products}?select=data&order=updated_at.desc`),
    sbFetch(`${TABLES.orders}?select=data&order=created_at.desc`),
    sbFetch(`${TABLES.workers}?select=data&order=updated_at.desc`),
    sbFetch(`${TABLES.users}?select=data&order=updated_at.desc`),
    sbFetch(`${TABLES.meta}?select=key,updated_at,seeded&key=eq.sync`),
  ]);

  return {
    products: (productsRows || []).map((r) => r.data).filter(Boolean),
    orders: (ordersRows || []).map((r) => r.data).filter(Boolean),
    workers: (workersRows || []).map((r) => r.data).filter(Boolean),
    users: (usersRows || []).map((r) => r.data).filter(Boolean),
    updatedAt: Number(metaRows?.[0]?.updated_at) || Date.now(),
    seeded: Boolean(metaRows?.[0]?.seeded),
  };
}

export async function writeChangesToSupabase(partialData, updatedAt) {
  const tasks = [];
  if (Array.isArray(partialData.products)) {
    tasks.push(replaceCollection('products', partialData.products));
  }
  if (Array.isArray(partialData.orders)) {
    tasks.push(replaceCollection('orders', partialData.orders));
  }
  if (Array.isArray(partialData.workers)) {
    tasks.push(replaceCollection('workers', partialData.workers));
  }
  if (Array.isArray(partialData.users)) {
    tasks.push(replaceCollection('users', partialData.users));
  }

  await Promise.all(tasks);

  await sbFetch(`${TABLES.meta}?on_conflict=key`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ key: 'sync', updated_at: Number(updatedAt) || Date.now(), seeded: true }]),
  });
}

export async function seedSupabaseIfEmpty(seedData) {
  const current = await readAllFromSupabase();
  if (current.seeded || current.products.length > 0 || current.orders.length > 0) {
    return current;
  }

  const now = Date.now();
  await writeChangesToSupabase(
    {
      products: Array.isArray(seedData.products) ? seedData.products : [],
      orders: Array.isArray(seedData.orders) ? seedData.orders : [],
      workers: Array.isArray(seedData.workers) ? seedData.workers : [],
      users: Array.isArray(seedData.users) ? seedData.users : [],
    },
    seedData.updatedAt || now
  );

  return readAllFromSupabase();
}

export async function checkSupabaseHealth() {
  if (!isSupabaseConfigured()) {
    return { configured: false, connected: false, dbFull: false, dbFullReason: '' };
  }
  try {
    await sbFetch(`${TABLES.meta}?select=key&limit=1`);
    return { configured: true, connected: true, dbFull: false, dbFullReason: '' };
  } catch (err) {
    const quota = err.isDbFull ? { isDbFull: true, reason: err.dbFullReason } : classifySupabaseError(err.status, err.message);
    return {
      configured: true,
      connected: Boolean(quota.isDbFull),
      dbFull: Boolean(quota.isDbFull),
      dbFullReason: quota.reason || '',
      error: err.message,
    };
  }
}
