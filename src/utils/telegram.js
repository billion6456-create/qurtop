// QURTOP — Telegram Bot integratsiyasi (@qurt_savdo_bot)
export const TELEGRAM_BOT_TOKEN = '8963003455:AAHq1gW_8agH5jo68OlhgcbDmBJOnBoS-Rs';
const TG_API_BASE = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;
const TG_CHAT_IDS_KEY = 'qurtop_tg_chat_ids';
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

function fmtMoney(val) {
  try {
    return `${Math.round(Number(val) || 0).toLocaleString('ru-RU')} so'm`;
  } catch {
    return `${val} so'm`;
  }
}

export function getSavedChatIds() {
  try {
    const raw = localStorage.getItem(TG_CHAT_IDS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveChatIds(ids) {
  try {
    const unique = [...new Set(ids.map(String).filter(Boolean))];
    localStorage.setItem(TG_CHAT_IDS_KEY, JSON.stringify(unique));
    return unique;
  } catch {
    return [];
  }
}

// Botga /start bosgan barcha chat_id larni avtomatik aniqlash
export async function discoverTelegramChatIds() {
  // 1. Avval lokal Python botdan chatId larni so'rash (faqat lokal dev muhitda)
  const botBaseUrl = getLocalBotBaseUrl();
  if (botBaseUrl) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 1200);
      const localRes = await fetch(`${botBaseUrl}/notify`, { signal: controller.signal });
      clearTimeout(t);
      if (localRes.ok) {
        const localData = await localRes.json();
        if (Array.isArray(localData?.chatIds) && localData.chatIds.length > 0) {
          return saveChatIds([...getSavedChatIds(), ...localData.chatIds]);
        }
      }
    } catch {
      // Lokal bot ishlamayotgan bo'lsa TG API dan tekshiramiz
    }
  }

  // 2. Agar lokal bot o'chiq bo'lsa TG API getUpdates dan olish
  try {
    const res = await fetch(`${TG_API_BASE}/getUpdates?limit=50`);
    const data = await res.json();
    if (data?.ok && Array.isArray(data.result)) {
      const found = [];
      for (const upd of data.result) {
        const cid = upd?.message?.chat?.id || upd?.callback_query?.message?.chat?.id;
        if (cid) found.push(String(cid));
      }
      if (found.length > 0) {
        const existing = getSavedChatIds();
        return saveChatIds([...existing, ...found]);
      }
    }
  } catch {
    // Internet yoki CORS xatosi bo'lsa jim o'tadi
  }
  return getSavedChatIds();
}

function classifyOrderRole(order, explicitRole) {
  const r = (explicitRole || order?.createdByRole || order?.creatorRole || '').toLowerCase();
  if (r === 'worker' || r === 'diller' || order?.workerId || order?.workerName) return 'diller';
  if (r === 'admin' || order?.isAdminOrder) return 'admin';
  return 'client';
}

function formatOrderTelegramText(order, explicitRole) {
  const kind = classifyOrderRole(order, explicitRole);
  let header = '🛒 <b>YANGI MIJOZ ZAKAZI</b>';
  let actorLine = '';

  if (kind === 'diller') {
    header = '🚚 <b>DILLER SAVDOSI (YANGI ZAKAZ)</b>';
    const actor = order.workerName || order.createdByName || 'Diller';
    actorLine = `🧑‍💼 <b>Diller:</b> ${actor}\n`;
  } else if (kind === 'admin') {
    header = '👑 <b>ADMIN ZAKAZI (URIB KETILDI)</b>';
    const actor = order.createdByName || 'Admin';
    actorLine = `👑 <b>Admin:</b> ${actor}\n`;
  }

  const market = order.marketName || order.shopName || "Do'kon";
  const contact = order.contactPerson || order.clientName || 'Mijoz';
  const phone = order.phone || '—';
  const loc = order.location || {};
  const address = loc.address || order.address || "Manzil ko'rsatilmagan";

  const items = Array.isArray(order.items) ? order.items : [];
  const itemsText = items.length > 0
    ? items.map((it, i) => `  ${i + 1}. ${it.name} — <b>${it.quantity} ${it.unit}</b> (${fmtMoney(it.sum)})`).join('\n')
    : `  • ${order.summaryText || '—'}`;

  const total = fmtMoney(order.totalSum || 0);
  const paid = fmtMoney(order.paidAmount || 0);
  const debt = Number(order.debtAmount || 0);
  const debtLine = debt > 0
    ? `🔴 <b>Nasiya (Qarz):</b> ${fmtMoney(debt)}`
    : `🟢 <b>To'lov:</b> To'liq / Naqd`;

  let mapLine = '';
  if (loc.lat && loc.lng) {
    mapLine = `\n🗺 <a href="https://maps.google.com/?q=${loc.lat},${loc.lng}">Google Xarita</a> | <a href="https://yandex.uz/maps/?pt=${loc.lng},${loc.lat}&z=16">Yandex Xarita</a>`;
  }

  return (
    `${header}\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `🆔 <b>ID:</b> <code>${order.id || '—'}</code>\n` +
    `${actorLine}` +
    `🏪 <b>Do'kon:</b> ${market}\n` +
    `👤 <b>Mijoz:</b> ${contact}\n` +
    `📞 <b>Telefon:</b> ${phone}\n` +
    `📍 <b>Manzil:</b> ${address}${mapLine}\n\n` +
    `📦 <b>Mahsulotlar:</b>\n${itemsText}\n\n` +
    `💰 <b>Jami summa:</b> ${total}\n` +
    `💵 <b>To'langan:</b> ${paid}\n` +
    `${debtLine}\n` +
    `━━━━━━━━━━━━━━━━━━━━`
  );
}

async function sendHtmlToTelegramChats(text, disablePreview = false) {
  let chatIds = getSavedChatIds();
  if (chatIds.length === 0) {
    chatIds = await discoverTelegramChatIds();
  }
  if (chatIds.length === 0) return false;

  let sentAny = false;
  for (const chatId of chatIds) {
    try {
      const r = await fetch(`${TG_API_BASE}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
          disable_web_page_preview: disablePreview,
        }),
      });
      if (r.ok) sentAny = true;
    } catch {
      // ignore single chat error
    }
  }
  return sentAny;
}

function escapeTelegramHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Zakazni Telegram botga yuborish (avval Python webhook, bo'lmasa to'g'ridan-to'g'ri TG API)
export async function sendOrderToTelegram(order, explicitRole = '') {
  if (!order) return false;
  const enrichedOrder = {
    ...order,
    createdByRole: order.createdByRole || explicitRole || 'client',
  };

  // 1. Agar mahalliy Python bot ishlab turgan bo'lsa unga yuborish (faqat lokal dev muhitda)
  const botBaseUrl = getLocalBotBaseUrl();
  if (botBaseUrl) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 1800);
      const res = await fetch(`${botBaseUrl}/notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order: enrichedOrder }),
        signal: controller.signal,
      });
      clearTimeout(t);
      if (res.ok) {
        const json = await res.json();
        if (json?.ok) return true;
      }
    } catch {
      // Python bot o'chiq yoki APK dan kirilmoqda — to'g'ridan-to'g'ri TG API ga o'tamiz
    }
  }

  // 2. To'g'ridan-to'g'ri Telegram Bot API orqali yuborish
  const text = formatOrderTelegramText(enrichedOrder, explicitRole);
  return sendHtmlToTelegramChats(text, true);
}

// Mahsulot/Ombor o'zgarishini botga yuborish
export async function sendInventoryNoteToTelegram(title, details) {
  const text = `📦 <b>${title}</b>\n${details}`;
  return sendHtmlToTelegramChats(text, false);
}

// Buyurtma bekor qilinganda botga xabar yuborish
export async function sendOrderCancelledToTelegram(order, cancelledByLabel = 'Mijoz') {
  if (!order) return false;
  const text =
    `❌ <b>BUYURTMA BEKOR QILINDI (${escapeTelegramHtml(cancelledByLabel)})</b>\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `🆔 <b>ID:</b> <code>${escapeTelegramHtml(order.id || '—')}</code>\n` +
    `🏪 <b>Do'kon:</b> ${escapeTelegramHtml(order.shopName || "Do'kon")}\n` +
    `📞 <b>Telefon:</b> ${escapeTelegramHtml(order.phone || '—')}\n` +
    `💰 <b>Summa (daromadga kirmaydi):</b> ${fmtMoney(order.totalSum || 0)}\n` +
    `✍️ <b>Sabab:</b> ${escapeTelegramHtml(order.cancelReason || "Ko'rsatilmagan")}\n` +
    `━━━━━━━━━━━━━━━━━━━━`;
  return sendHtmlToTelegramChats(text, true);
}

// Bog'lanish formasidan kelgan murojaatni botga yuborish
export async function sendContactMessageToTelegram({ name, phone, message }) {
  const text =
    `📩 <b>YANGI MUROJAAT (BOG'LANISH)</b>\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `👤 <b>Ism:</b> ${escapeTelegramHtml(name)}\n` +
    `📞 <b>Telefon:</b> ${escapeTelegramHtml(phone)}\n` +
    `💬 <b>Xabar:</b>\n${escapeTelegramHtml(message)}\n` +
    `━━━━━━━━━━━━━━━━━━━━`;
  return sendHtmlToTelegramChats(text, true);
}

// Sayt/APK dagi barcha ma'lumotlarni bot bazasiga sinxronlash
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
