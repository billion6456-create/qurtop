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
    throw new Error(`Supabase xatosi (${res.status}): ${text || res.statusText}`);
  }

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

function toProductRow(p, nowIso) {
  return {
    id: String(p.id),
    name: String(p.name || ''),
    category: String(p.category || 'shor'),
    stock_count: (p.stockCount !== null && p.stockCount !== undefined && p.stockCount !== '')
      ? Number(p.stockCount)
      : null,
    discount_percent: Number(p.discountPercent) || 0,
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
  if (!isSupabaseConfigured()) return { configured: false, connected: false };
  try {
    await sbFetch(`${TABLES.meta}?select=key&limit=1`);
    return { configured: true, connected: true };
  } catch (err) {
    return { configured: true, connected: false, error: err.message };
  }
}
