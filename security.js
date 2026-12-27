// QURTOP / OFTOB QURT — Xavfsizlik, Validatsiya va Monitoring Helperlari

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const SECURE_COOKIE_DEFAULTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
};

/**
 * Strukturalangan xavfsizlik hodisalarini logga yozadi.
 * Parol, token, authorization header yoki env nomlarini hech qachon yozmaydi.
 */
export function logSecurityEvent(event, req, details = {}) {
  try {
    const safeDetails = {};
    for (const [k, v] of Object.entries(details || {})) {
      if (/pass|token|secret|auth|key/i.test(k)) continue;
      safeDetails[k] = typeof v === 'string' ? v.slice(0, 160) : v;
    }
    const entry = {
      ts: new Date().toISOString(),
      level: 'WARN',
      event,
      ip: req?.ip || req?.socket?.remoteAddress || 'unknown',
      method: req?.method || '',
      path: req?.originalUrl?.split('?')[0] || req?.path || '',
      origin: req?.headers?.origin ? String(req.headers.origin).slice(0, 120) : '',
      ...safeDetails,
    };
    console.warn(JSON.stringify(entry));
  } catch {
    // ignore logging failure
  }
}

/**
 * Prototype pollution (__proto__, constructor, prototype) kalitlarini chuqur tekshiradi.
 */
export function findForbiddenKey(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 12) return null;

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findForbiddenKey(value[i], depth + 1);
      if (hit) return hit;
    }
    return null;
  }

  for (const key of Object.getOwnPropertyNames(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      return key;
    }
    const hit = findForbiddenKey(value[key], depth + 1);
    if (hit) return hit;
  }
  return null;
}

/**
 * Kiruvchi JSON/Query/Params da prototype pollution urinishini bloklovchi middleware.
 */
export function prototypePollutionGuard(req, res, next) {
  const hitBody = findForbiddenKey(req.body);
  const hitQuery = findForbiddenKey(req.query);
  const hitParams = findForbiddenKey(req.params);
  const hit = hitBody || hitQuery || hitParams;

  if (hit) {
    logSecurityEvent('PROTOTYPE_POLLUTION_BLOCKED', req, { key: hit });
    return res.status(400).json({
      ok: false,
      error: "Noto'g'ri so'rov tarkibi",
    });
  }
  return next();
}

export function sanitizeText(value, maxLen = 200) {
  let clean = '';
  for (const ch of String(value ?? '')) {
    const code = ch.charCodeAt(0);
    if (code < 32 || code === 127) {
      clean += ' ';
    } else if (ch !== '<' && ch !== '>') {
      clean += ch;
    }
  }
  return clean.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function sanitizePhone(value) {
  return String(value ?? '')
    .replace(/[^\d+\-\s()]/g, '')
    .trim()
    .slice(0, 24);
}

export function sanitizeId(value, maxLen = 64) {
  return String(value ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, maxLen);
}

export function isValidEmail(email) {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).trim()) && String(email).length <= 120;
}

export function digitsOnly(phone) {
  return String(phone ?? '').replace(/\D/g, '');
}

export function phonesMatch(a, b) {
  const da = digitsOnly(a);
  const db = digitsOnly(b);
  if (!da || !db || da.length < 7 || db.length < 7) return false;
  return da === db || da.endsWith(db) || db.endsWith(da);
}

export function toFiniteNumber(val, fallback = 0) {
  if (typeof val === 'boolean' || val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Oddiy bot/spam tekshiruvi: yashirin honeypot to'ldirilgan bo'lsa yoki forma juda tez (<900ms) yuborilsa.
 */
export function detectBotSubmission(payload, { isStaff = false, minMs = 900 } = {}) {
  const hp = payload?._hp ?? payload?.website ?? '';
  if (typeof hp === 'string' && hp.trim().length > 0) {
    return 'BOT_HONEYPOT_TRIGGERED';
  }
  if (!isStaff && payload?._formMs !== undefined && payload?._formMs !== null) {
    const elapsed = Number(payload._formMs);
    if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < minMs) {
      return 'BOT_TOO_FAST';
    }
  }
  return null;
}
