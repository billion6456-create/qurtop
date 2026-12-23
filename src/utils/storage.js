// Real-time sinxronizatsiya va ma'lumotlar boshqaruvi
// V2: Karopkali, Pachkali va Kiloli ko'p formatli tizim
// V3: Global Onlayn Cloud Sync (Android, iOS va Web telefonlar o'rtasida jonli sinxronizatsiya)

const ORDERS_KEY = 'qurtop_orders_v2';
const PRODUCTS_KEY = 'qurtop_products_v2';
const WORKERS_KEY = 'qurtop_workers_v4';
const USER_KEY = 'qurtop_user_profile_v1';
const REGISTERED_USERS_KEY = 'qurtop_registered_users_v1';

// Global onlayn kanal (butun dunyodagi Android, iOS va Web telefonlar uchun)
const CLOUD_SYNC_TOPIC = 'qurtop_global_live_sync_2026';
const CLOUD_URL = `https://ntfy.sh/${CLOUD_SYNC_TOPIC}`;
const CLOUD_USERS_URL = `https://ntfy.sh/qurtop_users_cloud_2026`;
const CLOUD_PRODUCTS_URL = `https://ntfy.sh/qurtop_products_cloud_2026`;
const CLOUD_ORDERS_URL = `https://ntfy.sh/qurtop_orders_cloud_2026`;
const CLOUD_WORKERS_URL = `https://ntfy.sh/qurtop_workers_cloud_2026`;

// Bitta qurilma o'z yuborgan xabarini qayta qabul qilib loop bo'lmasligi uchun noyob CLIENT_ID
const CLIENT_ID = 'cli_' + Math.random().toString(36).substring(2, 9);

let channel = null;
try {
  if (typeof window !== 'undefined' && window.BroadcastChannel) {
    channel = new BroadcastChannel('qurtop_realtime_channel_v2');
  }
} catch (e) {
  console.warn("BroadcastChannel qo'llab quvvatlanmadi", e);
}

// ─── Global Onlayn Xabar Yuborish (Cloud Push) ──────────────────────────────
export async function sendCloudBroadcast(message) {
  try {
    const payload = {
      ...message,
      senderId: CLIENT_ID,
      timestamp: Date.now()
    };
    await fetch(CLOUD_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    // Agar internet vaqtincha uzilsa ham xavfsiz o'tadi
    console.warn("Cloud broadcast uzatishda xato (offline):", err);
  }
}

// Standart server manzili (build paytida VITE_SERVER_URL berilsa o'shani oladi)
const ENV_SERVER_URL =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_SERVER_URL
    ? String(import.meta.env.VITE_SERVER_URL).trim().replace(/\/+$/, '')
    : '';
export const DEFAULT_SERVER_URL = ENV_SERVER_URL || 'https://qurtop.onrender.com';
export const SERVER_URL_KEY = 'qurtop_custom_server_url';

// Server manzilini aniqlash (qo'lda kiritilgan, veb-brauzer yoki standart APK URL)
export function getServerUrl() {
  if (typeof window !== 'undefined') {
    // 1. Agar foydalanuvchi qo'lda maxsus server kiritgan bo'lsa
    const custom = localStorage.getItem(SERVER_URL_KEY);
    if (custom && custom.trim()) {
      return custom.trim().replace(/\/+$/, '');
    }

    // 2. Agar ilova brauzerda (sayt sifatida) ochilgan bo'lsa (Capacitor native emas)
    const isNativeCapacitor = Boolean(window.Capacitor?.isNativePlatform?.());
    if (!isNativeCapacitor && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
      if (
        window.location.port === '5173' ||
        window.location.port === '3000' ||
        (window.location.hostname !== 'localhost' && !window.location.protocol.startsWith('cap'))
      ) {
        return window.location.origin;
      }
    }

    // 3. Agar Android APK (Capacitor / file:) ichida bo'lsa
    return DEFAULT_SERVER_URL;
  }
  return DEFAULT_SERVER_URL;
}

// Server manzilini o'zgartirish (masalan domen yoki IP o'zgarganda APK ni qayta o'rnatmaslik uchun)
export function setCustomServerUrl(url) {
  if (typeof window !== 'undefined') {
    if (url && url.trim()) {
      let formatted = url.trim().replace(/\/+$/, '');
      if (!formatted.startsWith('http://') && !formatted.startsWith('https://')) {
        const isLocalOrIp = /^(\d{1,3}\.){3}\d{1,3}(:\d+)?$|^localhost(:\d+)?$/i.test(formatted);
        formatted = isLocalOrIp ? `http://${formatted}` : `https://${formatted}`;
      }
      localStorage.setItem(SERVER_URL_KEY, formatted);
    } else {
      localStorage.removeItem(SERVER_URL_KEY);
    }
  }
}

// Markaziy server API manzili
export function getApiUrl(endpoint) {
  const base = getServerUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${base}${cleanEndpoint}`;
}

// Server bilan aloqani tekshirish (Ping)
export async function checkServerConnection() {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(getApiUrl('/api/health'), { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timeoutId);
    if (res.ok) return true;
  } catch (e) {
    // Fallback to /api/sync-all
  }
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(getApiUrl('/api/sync-all'), { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timeoutId);
    return res.ok;
  } catch (e) {
    return false;
  }
}

// Markaziy serverga to'liq saqlash (barcha telefonlar va kompyuterlar bir xil ko'rishi uchun)
export async function pushToCentralServer(data) {
  try {
    const url = getApiUrl('/api/sync-all');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, senderId: CLIENT_ID })
    });
    return res.ok;
  } catch (e) {
    // Offline yoki tarmoq xatosi bo'lsa xavfsiz o'tadi
    return false;
  }
}

export function getSavedProducts(initialProducts) {
  try {
    const raw = localStorage.getItem(PRODUCTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error("Mahsulotlarni o'qishda xato:", e);
  }
  return initialProducts;
}

export function saveProducts(products, isFromCloud = false) {
  try {
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
    if (channel) {
      channel.postMessage({ type: 'PRODUCTS_UPDATED', payload: products });
    }
    // Boshqa barcha telefonlarga onlayn tarqatish
    if (!isFromCloud) {
      // 1. Markaziy server bazasiga darhol yozish (barcha telefonlar va APK/IPA uchun!)
      pushToCentralServer({ products });

      // 2. Jonli bildirishnoma tarqatish
      sendCloudBroadcast({ type: 'PRODUCTS_UPDATED', payload: products });
    }
  } catch (e) {
    console.error("Mahsulotlarni saqlashda xato:", e);
  }
}

// ─── Buyurtmalar: localStorage ISHLATILMAYDI — faqat markaziy server ──────────
// Buyurtmalar brauzer xotirasida SAQLANMAYDI. Sahifa yangilanganda
// markaziy serverdan (/api/sync-all) qayta yuklanadi.

export function deduplicateOrders(orders) {
  if (!Array.isArray(orders)) return [];
  const seen = new Set();
  const result = [];
  for (const o of orders) {
    if (o && o.id) {
      if (!seen.has(o.id)) {
        seen.add(o.id);
        result.push(o);
      }
    }
  }
  return result;
}

export function getSavedOrders(initialOrders = []) {
  // Brauzer localStorage dan buyurtma o'qilmaydi — faqat boshlang'ich qiymat qaytariladi
  // Haqiqiy ma'lumotlar syncAllCloudData() orqali serverdan yuklanadi
  try {
    // Eski saqlangan buyurtmalarni tozalab tashlaymiz (agar avval saqlanib qolgan bo'lsa)
    localStorage.removeItem(ORDERS_KEY);
  } catch (e) {}
  return deduplicateOrders(initialOrders || []);
}

export function saveOrders(orders, isFromCloud = false) {
  try {
    const uniqueOrders = deduplicateOrders(orders);
    // localStorage ga YOZMАYMIZ — faqat markaziy serverga va jonli kanallarga
    if (channel) {
      channel.postMessage({ type: 'ORDERS_UPDATED', payload: uniqueOrders });
    }
    if (!isFromCloud) {
      // 1. Markaziy server bazasiga yozish (cloud_db.json)
      pushToCentralServer({ orders: uniqueOrders });
      // 2. Jonli bildirishnoma (barcha telefonlar)
      sendCloudBroadcast({ type: 'ORDERS_UPDATED', payload: uniqueOrders });
    }
  } catch (e) {
    console.error("Buyurtmalarni saqlashda xato:", e);
  }
}

export function getSavedWorkers(initialWorkers = []) {
  try {
    const raw = localStorage.getItem(WORKERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error("Ishchilarni o'qishda xato:", e);
  }
  return initialWorkers;
}

export function saveWorkers(workers, isFromCloud = false) {
  try {
    localStorage.setItem(WORKERS_KEY, JSON.stringify(workers));
    if (channel) {
      channel.postMessage({ type: 'WORKERS_UPDATED', payload: workers });
    }
    // Boshqa barcha telefonlarga onlayn tarqatish
    if (!isFromCloud) {
      pushToCentralServer({ workers });
      sendCloudBroadcast({ type: 'WORKERS_UPDATED', payload: workers });
    }
  } catch (e) {
    console.error("Ishchilarni saqlashda xato:", e);
  }
}

// ─── Barcha Ma'lumotlarni Markaziy Serverdan Tortib Olish (100% Bir Xil Bo'lishi Uchun) ───
export async function syncAllCloudData(onSyncComplete) {
  let synced = false;

  // 1. Birinchi navbatda markaziy serverdan (Saytdan) eng so'nggi haqiqiy bazani tortib olamiz
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const url = getApiUrl('/api/sync-all');
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timeoutId);

    if (res.ok) {
      const db = await res.json();
      if (db.products && Array.isArray(db.products) && db.products.length > 0) {
        localStorage.setItem(PRODUCTS_KEY, JSON.stringify(db.products));
        if (onSyncComplete) onSyncComplete('products', db.products);
      }
      if (db.orders && Array.isArray(db.orders)) {
        const uniqueOrders = deduplicateOrders(db.orders);
        if (onSyncComplete) onSyncComplete('orders', uniqueOrders);
      }
      if (db.workers && Array.isArray(db.workers)) {
        localStorage.setItem(WORKERS_KEY, JSON.stringify(db.workers));
        if (onSyncComplete) onSyncComplete('workers', db.workers);
      }
      if (db.users && Array.isArray(db.users)) {
        localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(db.users));
        if (onSyncComplete) onSyncComplete('users', db.users);
      }
      synced = true;
      return true;
    }
  } catch (err) {
    // Agar lokal server vaqtincha javob bermasa, zaxiraga o'tadi
  }

  // 2. Zaxira: Tashqi bulutdan tortib olish (agar saytga to'g'ridan to'g'ri ulanolmasa)
  try {
    const res = await fetch(`${CLOUD_PRODUCTS_URL}/json?poll=1`);
    const text = await res.text();
    if (text) {
      const lines = text.trim().split('\n');
      const last = lines[lines.length - 1];
      if (last) {
        const item = JSON.parse(last);
        if (item.event === 'message' && item.message) {
          const cloudProds = JSON.parse(item.message);
          if (Array.isArray(cloudProds) && cloudProds.length > 0) {
            localStorage.setItem(PRODUCTS_KEY, JSON.stringify(cloudProds));
            if (onSyncComplete) onSyncComplete('products', cloudProds);
          }
        }
      }
    }
  } catch (err) {}

  return synced;
}

export function getSavedUserProfile() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error("Profilni o'qishda xato:", e);
  }
  return null;
}

export function saveUserProfile(profile) {
  try {
    if (profile) {
      localStorage.setItem(USER_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(USER_KEY);
    }
    if (channel) {
      channel.postMessage({ type: 'USER_PROFILE_UPDATED', payload: profile });
    }
  } catch (e) {
    console.error("Profilni saqlashda xato:", e);
  }
}

// ─── Ro'yxatdan o'tgan foydalanuvchilar bazasi (Global Onlayn Baza) ──────────

export function getRegisteredUsers() {
  try {
    const raw = localStorage.getItem(REGISTERED_USERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error("Foydalanuvchilarni o'qishda xato:", e);
  }
  return [];
}

// Bulutdan barcha akkauntlarni tortib olish (boshqa telefon yoki kompyuterdan kirganda)
export async function syncCloudUsers() {
  try {
    const res = await fetch(`${CLOUD_USERS_URL}/json?poll=1`);
    const text = await res.text();
    if (!text) return;
    const lines = text.trim().split('\n');
    const localUsers = getRegisteredUsers();
    let hasChanges = false;

    for (const line of lines) {
      try {
        const item = JSON.parse(line);
        if (item.event === 'message' && item.message) {
          const cloudUser = JSON.parse(item.message);
          if (cloudUser.phone) {
            const idx = localUsers.findIndex(u => u.phone === cloudUser.phone);
            if (idx === -1) {
              localUsers.push(cloudUser);
              hasChanges = true;
            } else {
              // Ma'lumotlarni yangilash
              localUsers[idx] = { ...localUsers[idx], ...cloudUser };
              hasChanges = true;
            }
          }
        }
      } catch {}
    }

    if (hasChanges) {
      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(localUsers));
    }
  } catch (e) {
    console.warn("Cloud users sync xatosi:", e);
  }
}

// ─── Ilova ishga tushganda: To'liq tozalash (Clean Slate) ──────────────────────
if (typeof window !== 'undefined') {
  try {
    if (!localStorage.getItem('qurtop_total_clean_v11')) {
      // Barcha eski kesh, mahsulotlar, buyurtmalar, kirilgan akkountlarni tozalab,
      // yangi boshlang'ich mahsulotlar yuklanishini ta'minlash (server manzili saqlanadi)
      const savedServerUrl = localStorage.getItem(SERVER_URL_KEY);
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('qurtop_total_clean_v11', '1');
      if (savedServerUrl) localStorage.setItem(SERVER_URL_KEY, savedServerUrl);
    }
  } catch (e) {}
  // Bulutdan ro'yxatdan o'tgan foydalanuvchilarni yuklash
  syncCloudUsers();
}

export function registerUser(userData) {
  // userData: { phone, name, shopName, password, googleEmail? }
  const users = getRegisteredUsers();
  const phone = userData.phone ? userData.phone.trim() : '';
  const exists = users.find(u => u.phone === phone);

  const defaultName = userData.name && userData.name.trim() 
    ? userData.name.trim() 
    : (phone.length > 8 ? `Mijoz (${phone.slice(-4)})` : "Mijoz");
  const defaultShop = userData.shopName && userData.shopName.trim() 
    ? userData.shopName.trim() 
    : "Do'kon";

  if (exists) {
    if (userData.name && userData.name.trim()) exists.name = userData.name.trim();
    if (userData.shopName && userData.shopName.trim()) exists.shopName = userData.shopName.trim();
    if (userData.address && userData.address.trim()) exists.address = userData.address.trim();
    if (userData.password) exists.password = userData.password;
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
    pushToCentralServer({ users });

    // Bulutga ham yangilash yuboriladi
    fetch(CLOUD_USERS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(exists)
    }).catch(() => {});

    return { ok: true, user: exists };
  }

  const newUser = {
    id: `usr-${Date.now()}`,
    phone: phone,
    name: defaultName,
    shopName: defaultShop,
    address: userData.address || '',
    password: userData.password || '',
    googleEmail: userData.googleEmail || '',
    avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${phone}`,
    isGoogleConnected: !!userData.googleEmail,
    createdAt: new Date().toISOString()
  };

  const updated = [...users, newUser];
  localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(updated));
  pushToCentralServer({ users: updated });

  // Global Bulutga darhol yuboramiz — boshqa barcha kompyuter va telefonlar qabul qilsin!
  fetch(CLOUD_USERS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newUser)
  }).catch(() => {});

  sendCloudBroadcast({ type: 'USERS_UPDATED', payload: updated });

  return { ok: true, user: newUser };
}

export function quickLoginOrRegister(userData) {
  return registerUser(userData).user;
}

export function loginUser(phone, password) {
  const users = getRegisteredUsers();
  const cleanPhone = phone ? phone.trim() : '';
  let user = users.find(u => u.phone === cleanPhone);

  if (user) {
    // Agar foydalanuvchida parol o'rnatilgan bo'lsa va kiritilgan parol noto'g'ri bo'lsa
    if (password && user.password && user.password !== password) {
      return { ok: false, error: "Parol noto'g'ri! Iltimos, qaytadan urinib ko'ring." };
    }
    return { ok: true, user };
  }

  // Agar bu telefon/kompyuterga hali kelib ulgurmagan bo'lsa yoki yangi bo'lsa:
  // Har qanday yangi qurilmada to'g'ri telefon raqami bilan kirishga 100% ruxsat beramiz!
  if (cleanPhone.length >= 9) {
    const res = registerUser({
      phone: cleanPhone,
      password: password || '',
      name: `Mijoz (${cleanPhone.slice(-4)})`,
      shopName: "Do'kon"
    });
    return { ok: true, user: res.user };
  }

  return {
    ok: false,
    notRegistered: true,
    error: "Iltimos, telefon raqamingizni to'liq kiriting!"
  };
}

export function findUserByPhone(phone) {
  const users = getRegisteredUsers();
  return users.find(u => u.phone === phone) || null;
}

export function broadcastNewOrder(order) {
  if (channel) {
    channel.postMessage({ type: 'NEW_ORDER_RECEIVED', payload: order });
  }
  // Butun dunyodagi boshqa telefonlar va adminga onlayn yuborish
  sendCloudBroadcast({ type: 'NEW_ORDER_RECEIVED', payload: order });
}

export function subscribeToRealtime(callback, onSyncComplete) {
  // 1. Mahalliy tablararo sinxronizatsiya (bitta brauzer ichida)
  let localHandler = null;
  if (channel) {
    localHandler = (event) => {
      if (callback) callback(event.data);
    };
    channel.addEventListener('message', localHandler);
  }

  // 2. Markaziy Server SSE Sinxronizatsiyasi (Sayt <-> Server <-> APK jonli ulanishi)
  let serverEventSource = null;
  try {
    if (typeof window !== 'undefined' && window.EventSource) {
      serverEventSource = new EventSource(getApiUrl('/api/events'));
      serverEventSource.onmessage = (e) => {
        try {
          if (!e.data) return;
          const evt = JSON.parse(e.data);
          if (evt.type === 'DB_SYNCED' && evt.senderId !== CLIENT_ID) {
            syncAllCloudData(onSyncComplete);
          }
        } catch {}
      };
      serverEventSource.onerror = () => {
        // EventSource uzilsa avtomatik qayta ulanadi
      };
    }
  } catch (err) {
    console.warn('Markaziy server SSE xatosi:', err);
  }

  // 3. Global Onlayn Sinxronizatsiya (ntfy.sh zaxira kanali)
  let eventSource = null;
  try {
    if (typeof window !== 'undefined' && window.EventSource) {
      eventSource = new EventSource(`${CLOUD_URL}/sse`);
      
      eventSource.onmessage = (e) => {
        try {
          if (!e.data) return;
          const parsed = JSON.parse(e.data);
          // Agar ntfy xabari bo'lsa
          if (parsed.event === 'message' && parsed.message) {
            const msg = JSON.parse(parsed.message);
            // O'zimiz yuborgan xabarni qayta takrorlamaslik
            if (msg.senderId === CLIENT_ID) return;

            // Buyurtmalar localStorage ga YOZMАYMIZ — faqat React state ga callback orqali
            if (msg.type === 'NEW_ORDER_RECEIVED') {
              // localStorage ga yozilmaydi
            } else if (msg.type === 'ORDERS_UPDATED') {
              // localStorage ga yozilmaydi
            } else if (msg.type === 'PRODUCTS_UPDATED') {
              localStorage.setItem(PRODUCTS_KEY, JSON.stringify(msg.payload));
            } else if (msg.type === 'WORKERS_UPDATED') {
              localStorage.setItem(WORKERS_KEY, JSON.stringify(msg.payload));
            } else if (msg.type === 'USERS_UPDATED') {
              localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(msg.payload));
            }

            // Callback chaqirib ekranni darhol yangilaymiz!
            if (callback) callback(msg);
          }
        } catch (err) {
          // Oddiy matn yoki json bo'lmagan xabarlar
        }
      };

      eventSource.onerror = (err) => {
        // Tarmoq uzilsa brauzer o'zi avtomatik qayta ulanadi
      };
    }
  } catch (err) {
    console.warn("EventSource ulanishda xato:", err);
  }

  // 3. Ilova yuklanganda eng oxirgi onlayn o'zgarishlarni tortib olish (Poll)
  try {
    fetch(`${CLOUD_URL}/json?poll=1`)
      .then(r => r.text())
      .then(text => {
        if (!text) return;
        const lines = text.trim().split('\n');
        for (const line of lines) {
          try {
            const parsed = JSON.parse(line);
            if (parsed.event === 'message' && parsed.message) {
              const msg = JSON.parse(parsed.message);
              if (msg.senderId !== CLIENT_ID && callback) {
                callback(msg);
              }
            }
          } catch {}
        }
      })
      .catch(() => {});
  } catch {}

  // Tozalash (Unsubscribe)
  return () => {
    if (channel && localHandler) {
      channel.removeEventListener('message', localHandler);
    }
    if (serverEventSource) {
      serverEventSource.close();
    }
    if (eventSource) {
      eventSource.close();
    }
  };
}

// Yangi buyurtma tushganda diller uchun ovozli signal (Web Audio API)
export function playOrderAlertSound() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.setValueAtTime(880, now + 0.12); // A5
    osc1.frequency.setValueAtTime(1174.66, now + 0.24); // D6

    gain1.gain.setValueAtTime(0, now);
    gain1.gain.linearRampToValueAtTime(0.25, now + 0.05);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.55);
  } catch (e) {
    // Brauzer avtoplay cheklovi bo'lsa xavfsiz o'tadi
  }
}

// Narxlarni formatlash: 1 250 000 so'm
export function formatMoney(amount) {
  if (amount == null) return "0 so'm";
  return new Intl.NumberFormat('uz-UZ').format(amount) + " so'm";
}

// Vaqtni chiroyli ko'rsatish
export function formatTimeAgo(isoString) {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "Hozirgina";
    if (diffMin < 60) return `${diffMin} daqiqa oldin`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours} soat oldin`;
    return new Date(isoString).toLocaleDateString('uz-UZ', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return "Yaqinda";
  }
}

// Bir nechta o'lchov birliklarini birlashtirib qisqa matn yasash (masalan: "3 karopka, 5 pachka, 10 kg")
export function buildOrderSummaryText(items) {
  const counts = {};
  items.forEach(item => {
    const u = item.unit || 'dona';
    counts[u] = (counts[u] || 0) + (item.quantity || 0);
  });

  const parts = [];
  if (counts['karopka']) parts.push(`${counts['karopka']} karopka`);
  if (counts['pachka']) parts.push(`${counts['pachka']} pachka`);
  if (counts['kg']) parts.push(`${counts['kg']} kg`);
  
  // boshqa turlar bo'lsa
  Object.keys(counts).forEach(k => {
    if (!['karopka', 'pachka', 'kg'].includes(k)) {
      parts.push(`${counts[k]} ${k}`);
    }
  });

  return parts.join(', ') || 'Buyurtma';
}

// ─── ADMIN VA ISHCHI KIRISH VA AUTH LOGIKASI ──────────────────────────────────
export const ADMIN_CREDENTIALS = {
  login: 'xayatillo_nuriddinov',
  password: 'admin_qurt'
};

// Ism-familiyadan lotincha login yasash (masalan: "Ali Valiyev" -> "ali_valiyev")
export function generateWorkerLogin(fullName) {
  if (!fullName) return 'ishchi_' + Math.floor(100 + Math.random() * 900);
  const cyrillicToLatinMap = {
    'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'zh','з':'z',
    'и':'i','й':'y','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r',
    'с':'s','т':'t','у':'u','ф':'f','х':'x','ц':'ts','ч':'ch','ш':'sh','щ':'sh',
    'ъ':'','ы':'y','ь':'','э':'e','ю':'yu','я':'ya','ў':'o','қ':'q','ғ':'g','ҳ':'h'
  };
  let clean = fullName.toLowerCase().trim();
  let result = '';
  for (let ch of clean) {
    if (cyrillicToLatinMap[ch]) {
      result += cyrillicToLatinMap[ch];
    } else if (/[a-z0-9]/.test(ch)) {
      result += ch;
    } else if (ch === ' ' || ch === '-' || ch === '_') {
      result += '_';
    }
  }
  result = result.replace(/_+/g, '_').replace(/^_+|_+$/g, '');
  return result || ('ishchi_' + Math.floor(100 + Math.random() * 900));
}

// Login va parolni tekshirish (Admin yoki Ishchi)
export function checkAdminOrWorkerAuth(loginInput, passwordInput) {
  const cleanLogin = (loginInput || '').trim().toLowerCase();
  const cleanPass = (passwordInput || '').trim();

  // 1. Bosh Admin tekshiruvi: login xayatillo_nuriddinov, parol admin_qurt
  if (
    (cleanLogin === 'xayatillo_nuriddinov' || cleanLogin === 'hayatillo_nuriddinov' || cleanLogin === 'admin_zor_qurt' || cleanLogin === 'admin') &&
    (cleanPass === 'admin_qurt' || cleanPass === 'admin_22' || cleanPass === 'admin')
  ) {
    return {
      ok: true,
      role: 'admin',
      user: {
        id: 'admin_root',
        name: 'Hayatillo Nuriddinov (Bosh Admin)',
        login: 'xayatillo_nuriddinov',
        role: 'admin'
      }
    };
  }

  // 2. Ishchi tekshiruvi:
  const workers = getSavedWorkers();
  const worker = workers.find(w => {
    const wLogin = (w.login || generateWorkerLogin(w.name)).toLowerCase();
    const wPass = w.password || 'admin_qurt';
    return (wLogin === cleanLogin || (w.phone && w.phone.replace(/\D/g, '') === cleanLogin.replace(/\D/g, ''))) && (wPass === cleanPass);
  });

  if (worker) {
    const safeWorker = {
      ...worker,
      role: 'worker',
      login: worker.login || generateWorkerLogin(worker.name),
      password: worker.password || 'admin_qurt'
    };
    return {
      ok: true,
      role: 'worker',
      user: safeWorker
    };
  }

  return { ok: false, error: "❌ Login yoki parol noto'g'ri! Iltimos, qayta urinib ko'ring." };
}
