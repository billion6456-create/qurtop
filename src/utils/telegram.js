// OFTOB QURT — Telegram integratsiyasi (Token faqat backendda saqlanadi!)
import { getApiUrl, getAuthHeaders } from './storage';

const ENV_BOT_WEBHOOK_URL =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_BOT_WEBHOOK_URL
    ? String(import.meta.env.VITE_BOT_WEBHOOK_URL).trim().replace(/\/+$/, '')
    : '';

function getLocalBotBaseUrl() {
  if (ENV_BOT_WEBHOOK_URL) return ENV_BOT_WEBHOOK_URL;
  if (typeof window === 'undefined') return '';
  const isNativeCapacitor = Boolean(window.Capacitor?.isNativePlatform?.());
  const isLocalBrowser =
    !isNativeCapacitor &&
    window.location.protocol === 'http:' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  return isLocalBrowser ? 'http://localhost:8765' : '';
}

// Zakazni Telegramga yuborish (/api/orders avtomatik yuboradi; dev lokal bot bo'lsa unga ham uzatadi)
export async function sendOrderToTelegram(order, explicitRole = '') {
  if (!order) return false;
  const botBaseUrl = getLocalBotBaseUrl();
  if (!botBaseUrl) return true;

  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${botBaseUrl}/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order: { ...order, createdByRole: order.createdByRole || explicitRole || 'client' },
      }),
      signal: controller.signal,
    });
    clearTimeout(t);
    return res.ok;
  } catch {
    return false;
  }
}

// Mahsulot/Ombor o'zgarishini backend orqali botga yuborish
export async function sendInventoryNoteToTelegram(title, details) {
  try {
    const res = await fetch(getApiUrl('/api/telegram/inventory'), {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ title, details }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// Buyurtma bekor qilinganda backend (/api/orders/:id/cancel) Telegramga xabar yuboradi
export async function sendOrderCancelledToTelegram() {
  return true;
}

// Bog'lanish formasidan kelgan murojaatni backend orqali botga yuborish
export async function sendContactMessageToTelegram({ name, phone, message, _hp = '', _formMs }) {
  try {
    const res = await fetch(getApiUrl('/api/telegram/contact'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, phone, message, _hp, _formMs }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// Sayt/APK dagi ma'lumotlarni lokal dev Python botga sinxronlash
export async function syncDataToBot(payload) {
  const botBaseUrl = getLocalBotBaseUrl();
  if (!botBaseUrl) return;
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 1500);
    await fetch(`${botBaseUrl}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(t);
  } catch {
    // Bot lokal ishlamayotgan bo'lsa jim o'tadi
  }
}
