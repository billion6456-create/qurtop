import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import ShopCatalog from './components/ShopCatalog';
import CartCheckoutModal from './components/CartCheckoutModal';
import AuthModal from './components/AuthModal';
import MyOrdersModal from './components/MyOrdersModal';
import OrderHistoryModal from './components/OrderHistoryModal';
import AdminRoute from './components/AdminRoute';
import DbFullBanner from './components/DbFullBanner';
import { INITIAL_PRODUCTS, INITIAL_ORDERS, INITIAL_WORKERS } from './data/qurtData';
import {
  getSavedProducts, saveProducts,
  getSavedOrders, saveOrders,
  getSavedWorkers, saveWorkers,
  getSavedUserProfile, saveUserProfile,
  broadcastNewOrder, subscribeToRealtime,
  syncAllCloudData, pushToCentralServer,
  playOrderAlertSound, buildOrderSummaryText,
  deduplicateOrders,
  formatMoney, formatTimeAgo,
  createOrderOnServer, cancelOrderOnServer, confirmOrderReceivedOnServer,
  clearAuthToken, subscribeToDbFull, getDbFullState, getDbFullMessage
} from './utils/storage';
import { IconShoppingBag, IconClose, IconPhone } from './components/Icons';
import { sendOrderToTelegram, sendContactMessageToTelegram, syncDataToBot, sendOrderCancelledToTelegram } from './utils/telegram';
import './index.css';

// ─── BIZ HAQIMIZDA sahifasi ──────────────────
function HaqimizPage({ workers = [], orders = [] }) {
  const [activeModal, setActiveModal] = useState(null); // 'workers' | 'regions' | null

  const totalWorkersCount = workers.length;
  const totalOrdersCount = orders.filter(o => o.status !== 'bekor_qilindi').length;

  // Buyurtmalar soni oshgan sari dinamik ko'rsatish:
  // 100 gacha real son (0, 1, 2, ... 100)
  // 100 dan oshsa 100+
  // 1000 dan oshsa 1000+
  const formatOrderBadge = (count) => {
    const n = Number(count) || 0;
    if (n >= 1000) return `${Math.floor(n / 1000) * 1000}+`;
    if (n > 100) return '100+';
    return `${n}`;
  };

  // 12 ta viloyat bo'yicha yetkazib berish
  const regionsList = [
    { name: "Toshkent shahri va viloyati", time: "24 soat ichida", badge: "Markaziy Hub", icon: "🏙️" },
    { name: "Samarqand viloyati", time: "12 soat ichida", badge: "Ishlab chiqarish", icon: "🕌" },
    { name: "Jizzax va Sirdaryo", time: "24 soat ichida", badge: "Tezkor liniya", icon: "🌾" },
    { name: "Farg'ona, Andijon, Namangan", time: "24-48 soat", badge: "Vodiy Dillerlik", icon: "🏔️" },
    { name: "Buxoro va Navoiy", time: "24 soat ichida", badge: "G'arbiy filial", icon: "🏜️" },
    { name: "Qashqadaryo va Surxondaryo", time: "24-48 soat", badge: "Janubiy qamrov", icon: "🌄" },
    { name: "Xorazm va Qoraqalpog'iston", time: "48 soat ichida", badge: "Shimoliy diller", icon: "🏰" },
  ];

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', padding: '32px 20px', color: '#f8fafc' }}>
      {/* Hero */}
      <div style={{
        background: 'linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%)',
        borderRadius: '24px', padding: '44px 32px',
        textAlign: 'center', marginBottom: '32px',
        border: '1px solid #334155',
        boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
      }}>
        <div style={{ fontSize: '64px', marginBottom: '14px' }}>🧀</div>
        <h1 style={{ fontSize: '32px', fontWeight: '900', margin: '0 0 12px', color: '#f8fafc' }}>
          OFTOB QURT Haqida
        </h1>
        <p style={{ fontSize: '15px', color: '#94a3b8', maxWidth: '620px', margin: '0 auto', lineHeight: '1.7' }}>
          O'zbekistonning birinchi raqamli qurt distribyutorlik platformasi — Samarqand qurtini to'g'ridan-to'g'ri ishlab chiqaruvchidan do'koningiz eshigigacha yetkazamiz.
        </p>
      </div>

      {/* Statistik Kartalar */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '16px', marginBottom: '32px'
      }}>
        {/* 1. Oylik Buyurtmalar */}
        <div
          style={{
            background: 'linear-gradient(145deg, #0f172a 0%, #1e293b 100%)',
            borderRadius: '18px', padding: '22px 16px',
            textAlign: 'center', border: '1px solid #1e293b',
            boxShadow: '0 10px 25px rgba(0,0,0,0.3)'
          }}
        >
          <div style={{ fontSize: '36px', marginBottom: '8px' }}>📦</div>
          <div style={{ fontSize: '30px', fontWeight: '900', color: '#38bdf8' }}>
            {formatOrderBadge(totalOrdersCount)}
          </div>
          <div style={{ fontSize: '14px', fontWeight: '700', color: '#f8fafc', marginTop: '4px' }}>
            Oylik buyurtma
          </div>
          <div style={{
            fontSize: '11px', color: '#94a3b8', marginTop: '8px',
            background: '#1e293b', padding: '4px 8px', borderRadius: '6px',
            display: 'inline-block', fontWeight: '600'
          }}>
            Doimiy yetkazish
          </div>
        </div>

        {/* 2. Faol Dillerlar */}
        <div
          onClick={() => setActiveModal('workers')}
          style={{
            background: '#0f172a', borderRadius: '18px', padding: '22px 16px',
            textAlign: 'center', border: '1px solid #1e293b',
            cursor: 'pointer', transition: 'all 0.2s'
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-4px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
          <div style={{ fontSize: '36px', marginBottom: '8px' }}>🤝</div>
          <div style={{ fontSize: '30px', fontWeight: '900', color: '#34d399' }}>
            {workers.length}
          </div>
          <div style={{ fontSize: '14px', fontWeight: '700', color: '#f8fafc', marginTop: '4px' }}>
            Faol diller
          </div>
          <div style={{
            fontSize: '11px', color: '#34d399', marginTop: '8px',
            background: '#05966920', padding: '4px 8px', borderRadius: '6px',
            display: 'inline-block', fontWeight: '600'
          }}>
            Dillerlar tarmog'i ↗
          </div>
        </div>

        {/* 3. Viloyatlar */}
        <div
          onClick={() => setActiveModal('regions')}
          style={{
            background: '#0f172a', borderRadius: '18px', padding: '22px 16px',
            textAlign: 'center', border: '1px solid #1e293b',
            cursor: 'pointer', transition: 'all 0.2s'
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-4px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
          <div style={{ fontSize: '36px', marginBottom: '8px' }}>🏙️</div>
          <div style={{ fontSize: '30px', fontWeight: '900', color: '#fbbf24' }}>
            12+
          </div>
          <div style={{ fontSize: '14px', fontWeight: '700', color: '#f8fafc', marginTop: '4px' }}>
            Viloyat
          </div>
          <div style={{
            fontSize: '11px', color: '#fbbf24', marginTop: '8px',
            background: '#d9770620', padding: '4px 8px', borderRadius: '6px',
            display: 'inline-block', fontWeight: '600'
          }}>
            Hududlar qamrovi ↗
          </div>
        </div>

        {/* 4. Mijoz Bahosi */}
        <div style={{
          background: '#0f172a', borderRadius: '18px', padding: '22px 16px',
          textAlign: 'center', border: '1px solid #1e293b'
        }}>
          <div style={{ fontSize: '36px', marginBottom: '8px' }}>⭐</div>
          <div style={{ fontSize: '30px', fontWeight: '900', color: '#f59e0b' }}>
            4.9
          </div>
          <div style={{ fontSize: '14px', fontWeight: '700', color: '#f8fafc', marginTop: '4px' }}>
            Mijoz bahosi
          </div>
          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '8px' }}>
            100% tabiiy va sifatli
          </div>
        </div>
      </div>

      {/* Afzalliklar */}
      <div style={{
        background: '#0f172a', borderRadius: '20px', padding: '32px',
        border: '1px solid #1e293b', marginBottom: '24px'
      }}>
        <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#f8fafc', margin: '0 0 20px' }}>
          🏆 Nima uchun OFTOB QURT?
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
          {[
            { icon: '🧀', title: '100% Tabiiy Mahsulot', desc: "Kimyoviy qo'shimchalarsiz, an'anaviy Samarqand usulida tayyorlangan sara qurt." },
            { icon: '🚚', title: 'Tezkor Yetkazib Berish', desc: "Buyurtma berilgan zahoti 24 soat ichida do'koningiz eshigiga yetib boradi." },
            { icon: '📦', title: 'Karopka, Pachka va Kiloli', desc: 'Kassa javonlari uchun bloklar yoki ulgurji savdo uchun katta hajmda.' },
            { icon: '💰', title: 'Ulgurji Narxlar', desc: "To'g'ridan-to'g'ri ishlab chiqaruvchi zavod narxida — ortiqcha ustamalarsiz." },
          ].map(item => (
            <div key={item.title} style={{
              display: 'flex', gap: '14px', alignItems: 'flex-start',
              padding: '16px', background: '#020617', borderRadius: '14px',
              border: '1px solid #1e293b'
            }}>
              <span style={{ fontSize: '28px', flexShrink: 0 }}>{item.icon}</span>
              <div>
                <div style={{ fontSize: '15px', fontWeight: '700', color: '#f8fafc', marginBottom: '4px' }}>{item.title}</div>
                <div style={{ fontSize: '13px', color: '#64748b', lineHeight: '1.5' }}>{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>



      {/* ─── MODAL 2: FAOL DILLERLAR RO'YXATI ──────────────────────────────── */}
      {activeModal === 'workers' && (
        <div style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.85)',
          zIndex: 999999,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '16px'
        }} onClick={() => setActiveModal(null)}>
          <div style={{
            background: '#0f172a',
            border: '1px solid #334155',
            borderRadius: '20px',
            width: '100%', maxWidth: '540px',
            maxHeight: '80vh',
            display: 'flex', flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 60px rgba(0,0,0,0.95)',
            color: '#f8fafc'
          }} onClick={e => e.stopPropagation()}>
            <div style={{
              padding: '18px 20px',
              borderBottom: '1px solid #1e293b',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              background: '#090d16'
            }}>
              <div style={{ fontSize: '17px', fontWeight: '800', color: '#f8fafc' }}>
                🤝 Faol Dillerlar va Haydovchilar ({workers.length} nafar)
              </div>
              <button onClick={() => setActiveModal(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <IconClose size={22} />
              </button>
            </div>
            <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {workers.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b' }}>
                  <span style={{ fontSize: '42px', display: 'block', marginBottom: '10px' }}>🤝</span>
                  <div style={{ fontSize: '15px', fontWeight: '700', color: '#f8fafc', marginBottom: '6px' }}>
                    Hozircha dillerlar biriktirilmagan
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8', lineHeight: '1.5' }}>
                    Admin panel orqali yangi dillerlar qo'shilgach, bu yerda ularning ro'yxati va aloqa ma'lumotlari paydo bo'ladi.
                  </div>
                </div>
              ) : (
                workers.map(w => (
                  <div key={w.id} style={{
                    background: '#020617', padding: '12px 16px', borderRadius: '12px',
                    border: '1px solid #1e293b', display: 'flex', gap: '12px', alignItems: 'center'
                  }}>
                    <div style={{ fontSize: '28px' }}>👨‍💼</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', fontWeight: '700', color: '#f8fafc' }}>{w.name}</div>
                      <div style={{ fontSize: '12px', color: '#38bdf8' }}>{w.role} &nbsp;•&nbsp; 📍 {w.region}</div>
                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                        🚗 {w.vehicle} &nbsp;|&nbsp; 📞 {w.phone}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL 3: VILOYATLAR QAMROVI ──────────────────────────────────── */}
      {activeModal === 'regions' && (
        <div style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.85)',
          zIndex: 999999,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '16px'
        }} onClick={() => setActiveModal(null)}>
          <div style={{
            background: '#0f172a',
            border: '1px solid #334155',
            borderRadius: '20px',
            width: '100%', maxWidth: '540px',
            maxHeight: '80vh',
            display: 'flex', flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 60px rgba(0,0,0,0.95)',
            color: '#f8fafc'
          }} onClick={e => e.stopPropagation()}>
            <div style={{
              padding: '18px 20px',
              borderBottom: '1px solid #1e293b',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              background: '#090d16'
            }}>
              <div style={{ fontSize: '17px', fontWeight: '800', color: '#f8fafc' }}>
                🏙️ Yetkazib Berish Hududlari (12 ta Viloyat)
              </div>
              <button onClick={() => setActiveModal(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <IconClose size={22} />
              </button>
            </div>
            <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {regionsList.map(r => (
                <div key={r.name} style={{
                  background: '#020617', padding: '12px 16px', borderRadius: '12px',
                  border: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                }}>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <span style={{ fontSize: '24px' }}>{r.icon}</span>
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: '700', color: '#f8fafc' }}>{r.name}</div>
                      <div style={{ fontSize: '11px', color: '#34d399' }}>⏱️ {r.time}</div>
                    </div>
                  </div>
                  <span style={{
                    background: '#1e3a5f', color: '#38bdf8',
                    fontSize: '11px', padding: '4px 8px', borderRadius: '6px', fontWeight: '700'
                  }}>
                    {r.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const TELEGRAM_CONTACT_URL = 'https://t.me/Oftobqurt';

// ─── BOG'LANISH sahifasi ─────────────────────────────────────────────────────
function BoglanishPage() {
  const [form, setForm] = useState({ name: '', phone: '', message: '' });
  const [honeypot, setHoneypot] = useState('');
  const [openedAt] = useState(() => Date.now());
  const [sentInfo, setSentInfo] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (honeypot.trim()) return;
    const name = form.name.trim();
    const phone = form.phone.trim();
    const message = form.message.trim();
    if (!name || !phone || !message) return;

    const combinedText = [
      "📩 OFTOB QURT — Yangi murojaat!",
      `👤 Ism: ${name}`,
      `📞 Telefon: ${phone}`,
      `💬 Xabar: ${message}`,
    ].join('\n');

    const tgUrl = `${TELEGRAM_CONTACT_URL}?text=${encodeURIComponent(combinedText)}`;

    // Bot obunachilariga ham fon rejimida yuborish
    sendContactMessageToTelegram({
      name,
      phone,
      message,
      _hp: honeypot,
      _formMs: Math.max(0, Date.now() - openedAt),
    }).catch(() => {});

    // Telegram linkiga bitta tayyor xabar qilib yo'naltirish
    window.open(tgUrl, '_blank', 'noopener,noreferrer');

    setSentInfo({ tgUrl, combinedText });
    setCopied(false);
    setForm({ name: '', phone: '', message: '' });
  };

  const handleCopyMessage = async () => {
    if (!sentInfo?.combinedText) return;
    try {
      await navigator.clipboard.writeText(sentInfo.combinedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '32px 20px', color: '#f8fafc' }}>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%)',
        borderRadius: '24px', padding: '40px 32px',
        textAlign: 'center', marginBottom: '28px',
        border: '1px solid #334155'
      }}>
        <div style={{ fontSize: '56px', marginBottom: '12px' }}>📞</div>
        <h1 style={{ fontSize: '28px', fontWeight: '900', margin: '0 0 10px', color: '#f8fafc' }}>
          Biz bilan bog'laning
        </h1>
        <p style={{ fontSize: '14px', color: '#94a3b8', margin: 0 }}>
          Savol, taklif yoki sheriklik uchun murojaat qiling
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
        {/* Aloqa ma'lumotlari */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2 style={{ fontSize: '17px', fontWeight: '800', color: '#f8fafc', margin: '0 0 4px' }}>
            📌 Aloqa ma'lumotlari
          </h2>
          {[
            {
              icon: '📱',
              label: 'Telefon',
              value: '+998 33 808 37 37',
              sub: 'Ish vaqti: 24/7',
              href: 'tel:+998338083737'
            },
            {
              icon: '💬',
              label: 'Telegram',
              value: '@Oftobqurt',
              sub: 'Tezkor javob 24/7',
              href: TELEGRAM_CONTACT_URL
            },
            {
              icon: '📍',
              label: 'Markaziy ombor',
              value: "Andijon shahar, Oltinko'l tumani ichida",
              sub: 'Asosiy ombor va ofis',
              href: null
            },
          ].map(item => (
            <div key={item.label} style={{
              background: '#0f172a', borderRadius: '14px',
              padding: '16px', border: '1px solid #1e293b',
              display: 'flex', gap: '14px', alignItems: 'flex-start'
            }}>
              <span style={{ fontSize: '24px', flexShrink: 0 }}>{item.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', marginBottom: '2px' }}>
                  {item.label}
                </div>
                {item.href ? (
                  <a
                    href={item.href}
                    target={item.href.startsWith('http') ? '_blank' : undefined}
                    rel={item.href.startsWith('http') ? 'noreferrer' : undefined}
                    style={{
                      fontSize: '14px', fontWeight: '700',
                      color: '#38bdf8', textDecoration: 'none'
                    }}
                  >
                    {item.value}
                  </a>
                ) : (
                  <div style={{ fontSize: '14px', fontWeight: '700', color: '#f8fafc' }}>{item.value}</div>
                )}
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>{item.sub}</div>
              </div>
            </div>
          ))}

          {/* Ijtimoiy tarmoqlar */}
          <div style={{
            background: '#0f172a', borderRadius: '14px',
            padding: '16px', border: '1px solid #1e293b'
          }}>
            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '700', marginBottom: '12px' }}>
              🌐 Ijtimoiy tarmoqlar
            </div>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {[
                { label: 'Telegram', href: TELEGRAM_CONTACT_URL, bg: '#0088cc' },
                { label: 'Instagram', href: 'https://www.instagram.com/oftobqurt/', bg: '#e1306c' },

              ].map(s => (
                <a key={s.label} href={s.href} target="_blank" rel="noreferrer" style={{
                  background: s.bg, color: '#fff', textDecoration: 'none',
                  padding: '8px 14px', borderRadius: '8px',
                  fontSize: '12px', fontWeight: '700'
                }}>
                  {s.label}
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Murojaat formasi */}
        <div style={{
          background: '#0f172a', borderRadius: '20px',
          padding: '24px', border: '1px solid #1e293b'
        }}>
          <h2 style={{ fontSize: '17px', fontWeight: '800', color: '#f8fafc', margin: '0 0 20px' }}>
            ✉️ Xabar jo'natish (Telegram orqali)
          </h2>

          {sentInfo ? (
            <div style={{
              background: '#052e16', border: '1px solid #10b98150',
              borderRadius: '14px', padding: '24px',
              textAlign: 'center', color: '#34d399'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '10px' }}>✅</div>
              <div style={{ fontSize: '16px', fontWeight: '800' }}>Xabar Telegramga tayyorlandi!</div>
              <div style={{ fontSize: '13px', color: '#6ee7b7', marginTop: '8px', lineHeight: '1.5' }}>
                Ism, telefon va xabaringiz bitta qilib @Oftobqurt Telegram sahifasiga uzatildi.
              </div>
              <pre style={{
                marginTop: '14px', padding: '12px', borderRadius: '10px',
                background: '#020617', border: '1px solid #1e293b',
                color: '#cbd5e1', fontSize: '12px', textAlign: 'left',
                whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'inherit'
              }}>
                {sentInfo.combinedText}
              </pre>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px' }}>
                <a
                  href={sentInfo.tgUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    background: '#0088cc', color: '#fff', textDecoration: 'none',
                    borderRadius: '10px', padding: '12px 16px', fontWeight: '800', fontSize: '13px'
                  }}
                >
                  💬 Telegramda ochish (@Oftobqurt)
                </a>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    style={{
                      flex: 1, background: '#1e293b', color: '#e2e8f0',
                      border: '1px solid #334155', borderRadius: '10px',
                      padding: '10px 14px', cursor: 'pointer', fontWeight: '700', fontSize: '12px'
                    }}
                  >
                    {copied ? '✅ Nusxalandi' : '📋 Nusxalash'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSentInfo(null)}
                    style={{
                      flex: 1, background: '#10b981', color: '#fff',
                      border: 'none', borderRadius: '10px',
                      padding: '10px 14px', cursor: 'pointer', fontWeight: '700', fontSize: '12px'
                    }}
                  >
                    Yana yuborish
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px', position: 'relative' }}>
              <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}>
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={e => setHoneypot(e.target.value)} />
              </div>
              <div>
                <label style={frmLabel}>Ism-Familiya *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="Sizning ismingiz"
                  style={frmInput}
                />
              </div>
              <div>
                <label style={frmLabel}>Telefon raqam *</label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={e => setForm({ ...form, phone: e.target.value })}
                  placeholder="+998 90 123 45 67"
                  style={frmInput}
                />
              </div>
              <div>
                <label style={frmLabel}>Xabar *</label>
                <textarea
                  required
                  rows={4}
                  value={form.message}
                  onChange={e => setForm({ ...form, message: e.target.value })}
                  placeholder="Savol, taklif yoki hamkorlik haqida yozing..."
                  style={{ ...frmInput, resize: 'vertical', lineHeight: '1.5' }}
                />
              </div>
              <button
                type="submit"
                style={{
                  background: 'linear-gradient(135deg, #0088cc, #0284c7)',
                  color: '#fff', border: 'none', borderRadius: '12px',
                  padding: '14px', fontSize: '14px', fontWeight: '800',
                  cursor: 'pointer'
                }}
              >
                📤 Telegram orqali yuborish (@Oftobqurt)
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Ish vaqti */}
      <div style={{
        marginTop: '24px', background: '#0f172a',
        borderRadius: '16px', padding: '20px 24px',
        border: '1px solid #1e293b',
        display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'center'
      }}>
        <span style={{ fontSize: '28px' }}>🕐</span>
        <div>
          <div style={{ fontSize: '14px', fontWeight: '800', color: '#f8fafc', marginBottom: '4px' }}>
            Ish vaqti
          </div>
          <div style={{ fontSize: '13px', color: '#94a3b8' }}>
            Har kuni (Dushanba – Yakshanba): <strong style={{ color: '#38bdf8' }}>24/7 (Tun-u kun xizmatdamiz)</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

const frmLabel = {
  display: 'block', fontSize: '12px',
  color: '#94a3b8', fontWeight: '700', marginBottom: '6px'
};
const frmInput = {
  width: '100%', padding: '11px 14px',
  background: '#020617', border: '1px solid #334155',
  borderRadius: '10px', color: '#f8fafc',
  fontSize: '14px', outline: 'none',
  boxSizing: 'border-box'
};

// ─── Asosiy Do'kon + BarCha Sahifalar ────────────────────────────────────────
function ShopPage() {
  const [view, setView] = useState('shop'); // 'shop' | 'haqimizda' | 'boglanish'
  const [products, setProducts] = useState(() => getSavedProducts(INITIAL_PRODUCTS));
  const [orders, setOrders] = useState([]); // Buyurtmalar localStorage dan emas, serverdan yuklanadi
  const [workers, setWorkers] = useState(() => getSavedWorkers(INITIAL_WORKERS));
  const [cart, setCart] = useState({});
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const [userProfile, setUserProfile] = useState(() => getSavedUserProfile());
  // Agar kirish yo'q bo'lsa — saytga kirganda darhol AuthModal ochiladi
  const [isAuthOpen, setIsAuthOpen] = useState(() => !getSavedUserProfile());
  const [isMyOrdersOpen, setIsMyOrdersOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  // 📡 Internetsiz ishlamasin holati
  const [isOnline, setIsOnline] = useState(() => typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [dbFullState, setDbFullState] = useState(() => getDbFullState());

  useEffect(() => {
    return subscribeToDbFull(setDbFullState);
  }, []);

  // Bot bazasi bilan avtomatik sinxronlash
  useEffect(() => {
    syncDataToBot({ products, orders, workers });
  }, [products, orders, workers]);

  const checkConnection = () => {
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setIsOnline(online);
    if (!online) {
      showToast("❌ Internet aloqasi yo'q! Wi-Fi yoki Mobil Internetni yoqing.");
    } else {
      showToast("✅ Internet aloqasi faol!");
    }
  };

  useEffect(() => {
    // 📱 Telegram WebApp (Mini App) integratsiyasi
    if (typeof window !== 'undefined' && window.Telegram?.WebApp) {
      try {
        window.Telegram.WebApp.ready();
        window.Telegram.WebApp.expand();
      } catch (err) {
        console.warn('Telegram WebApp:', err);
      }
    }

    const handleOnline = () => {
      setIsOnline(true);
      showToast("✅ Internet aloqasi tiklandi!");
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast("❌ Internet uzildi! OFTOB QURT faqat internet bilan ishlaydi.");
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const applySyncedData = (type, data) => {
      if (type === 'products') setProducts(data);
      if (type === 'orders') setOrders(deduplicateOrders(data));
      if (type === 'workers') setWorkers(data);
    };

    // Sayt va APK o'rtasida ikki tomonlama sinxronizatsiya (doim markaziy serverdan tortadi)
    syncAllCloudData(applySyncedData);

    const unsubscribe = subscribeToRealtime((msg) => {
      if (msg.type === 'NEW_ORDER_RECEIVED') {
        setOrders((prev) => {
          if (prev.some(o => o.id === msg.payload.id)) return prev;
          return [msg.payload, ...prev];
        });
        playOrderAlertSound();
        showToast(`🔔 Yangi Buyurtma: ${msg.payload.shopName} (${msg.payload.summaryText})`);
      } else if (msg.type === 'ORDERS_UPDATED') {
        setOrders(deduplicateOrders(msg.payload));
      } else if (msg.type === 'PRODUCTS_UPDATED') {
        setProducts(msg.payload);
      } else if (msg.type === 'WORKERS_UPDATED') {
        setWorkers(msg.payload);
      } else if (msg.type === 'USER_PROFILE_UPDATED') {
        setUserProfile(msg.payload);
      }
    }, applySyncedData);

    const syncInterval = setInterval(() => {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        syncAllCloudData(applySyncedData);
      }
    }, 15000);

    return () => {
      clearInterval(syncInterval);
      unsubscribe();
    };
  }, [userProfile?.phone, userProfile?.role]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  const handleAddToCart = (product, packageOption, qty = 1) => {
    const cartKey = `${product.id}_${packageOption.type}`;
    const addAmount = Math.max(qty, packageOption.minOrder || 1);
    setCart((prev) => {
      const existing = prev[cartKey];
      const newQty = existing ? existing.quantity + addAmount : addAmount;
      return { ...prev, [cartKey]: { product, packageOption, quantity: newQty } };
    });
    showToast(`🛒 Savatga qo'shildi: ${product.name} (${addAmount} ${packageOption.unit})`);
  };

  const handleUpdateQuantity = (cartKey, newQty) => {
    setCart((prev) => {
      const updated = { ...prev };
      if (newQty <= 0) delete updated[cartKey];
      else if (updated[cartKey]) updated[cartKey].quantity = newQty;
      return updated;
    });
  };

  const handleRemoveItem = (cartKey) => {
    setCart((prev) => {
      const updated = { ...prev };
      delete updated[cartKey];
      return updated;
    });
  };

  const handleSubmitOrder = async (newOrder) => {
    if (!navigator.onLine || !isOnline) {
      alert("❌ Internet aloqasi yo'q! Buyurtmani adminga yuborish uchun faol internet aloqasi kerak (Wi-Fi yoki Mobil Internetni yoqing).");
      return;
    }
    if (dbFullState.dbFull) {
      alert(`⚠️ ${getDbFullMessage(userProfile?.role)}`);
      return;
    }
    const res = await createOrderOnServer(newOrder);
    if (!res.ok) {
      if (res.dbFull) {
        alert(`⚠️ ${getDbFullMessage(userProfile?.role)}`);
      } else {
        alert(`⚠️ ${res.error || 'Buyurtma yuborilmadi'}`);
      }
      return;
    }
    const savedOrder = res.order || newOrder;
    setOrders((prev) => (prev.some(o => o.id === savedOrder.id) ? prev : [savedOrder, ...prev]));
    syncAllCloudData((type, data) => {
      if (type === 'products') setProducts(data);
      if (type === 'orders') setOrders(deduplicateOrders(data));
    });
    broadcastNewOrder(savedOrder);
    sendOrderToTelegram(savedOrder, userProfile?.role || 'client');
    playOrderAlertSound();
    setCart({});
    showToast(`✅ Buyurtma ${savedOrder.id} (${savedOrder.summaryText}) rasmiy dillerga jo'natildi!`);
  };

  const handleConfirmReceived = async (orderId) => {
    const res = await confirmOrderReceivedOnServer(orderId, userProfile?.phone || '');
    if (!res.ok) {
      showToast(`⚠️ ${res.error || 'Tasdiqlab bo‘lmadi'}`);
      return;
    }
    setOrders(prev => prev.map(o => (o.id === orderId ? { ...o, status: 'yetkazildi' } : o)));
    showToast(`🎉 Yuk qabul qilindi! Rahmat!`);
  };

  const handleCancelOrder = async (orderId, reason = '') => {
    const cleanReason = (reason || '').trim() || 'Mijoz tomonidan bekor qilindi';
    const targetOrder = orders.find(o => o.id === orderId);
    if (!targetOrder || targetOrder.status === 'bekor_qilindi') return;

    const res = await cancelOrderOnServer(orderId, cleanReason, userProfile?.phone || '');
    if (!res.ok) {
      if (res.dbFull) {
        alert(`⚠️ ${getDbFullMessage(userProfile?.role)}`);
      } else {
        showToast(`⚠️ ${res.error || 'Bekor qilib bo‘lmadi'}`);
      }
      return;
    }

    const updatedOrder = res.order || {
      ...targetOrder,
      status: 'bekor_qilindi',
      cancelReason: cleanReason,
      cancelledAt: new Date().toISOString(),
      cancelledBy: 'client'
    };

    setOrders(prev => prev.map(o => (o.id === orderId ? updatedOrder : o)));
    syncAllCloudData((type, data) => {
      if (type === 'products') setProducts(data);
      if (type === 'orders') setOrders(deduplicateOrders(data));
    });
    sendOrderCancelledToTelegram(updatedOrder, 'Mijoz');
    showToast(`❌ Buyurtma bekor qilindi`);
  };

  const handleDeleteOrder = (orderId) => {
    const updated = orders.filter(o => o.id !== orderId);
    setOrders(updated);
    saveOrders(updated);
    showToast(`🗑️ Buyurtma ro'yxatdan o'chirildi`);
  };

  const handleSaveProfile = (profile) => {
    setUserProfile(profile);
    saveUserProfile(profile);
    showToast(`✅ Profil saqlandi: ${profile.name} (${profile.phone})`);
  };

  const handleSwitchAccount = () => {
    clearAuthToken();
    sessionStorage.removeItem('qurtop_admin_auth');
    localStorage.removeItem('qurtop_admin_auth');
    sessionStorage.removeItem('qurtop_user_role');
    sessionStorage.removeItem('qurtop_user_info');
    setUserProfile(null);
    saveUserProfile(null);
    showToast(`🚪 Hisobdan chiqildi`);
  };

  const cleanPhoneNum = (p) => (p || '').replace(/\D/g, '');
  const uPhoneDigits = cleanPhoneNum(userProfile?.phone);

  const myOrders = orders.filter(o => {
    const oPhoneDigits = cleanPhoneNum(o.phone);
    const matchPhone = uPhoneDigits && oPhoneDigits && (
      oPhoneDigits === uPhoneDigits ||
      oPhoneDigits.endsWith(uPhoneDigits) ||
      uPhoneDigits.endsWith(oPhoneDigits)
    );
    const matchEmail = userProfile?.email && o.userEmail === userProfile.email;
    const matchName = userProfile?.name && o.contactPerson === userProfile.name;
    return matchPhone || matchEmail || matchName;
  });

  // 1 haftadan (7 kundan) oshgan buyurtmalar soni
  const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const historyOrdersCount = (userProfile?.role === 'admin' || userProfile?.role === 'worker')
    ? orders.filter(o => (Date.now() - new Date(o.createdAt).getTime()) > ONE_WEEK_MS).length
    : myOrders.filter(o => (Date.now() - new Date(o.createdAt).getTime()) > ONE_WEEK_MS).length;

  const cartItemsList = Object.values(cart);
  const cartItemsCount = cartItemsList.length;
  const cartSummaryText = buildOrderSummaryText(
    cartItemsList.map((i) => ({ unit: i.packageOption.unit, quantity: i.quantity }))
  );

  return (
    <div className="app-root">
      {/* 📡 INTERNETSIZ ISHLAMASIN: To'liq ekranli internet yo'q xabari */}
      {!isOnline && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 99999999,
          background: 'rgba(2, 6, 23, 0.97)',
          backdropFilter: 'blur(12px)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          padding: '28px', textAlign: 'center', color: '#f8fafc'
        }}>
          <div style={{
            width: '84px', height: '84px', borderRadius: '50%',
            background: 'rgba(239, 68, 68, 0.15)',
            border: '2px solid #ef4444',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '42px', marginBottom: '20px'
          }}>
            📡
          </div>
          <h2 style={{ fontSize: '26px', fontWeight: '900', color: '#f87171', margin: '0 0 12px' }}>
            Internet Aloqasi Yo'q!
          </h2>
          <p style={{
            fontSize: '15px', color: '#94a3b8', maxWidth: '420px',
            lineHeight: '1.6', margin: '0 0 26px'
          }}>
            OFTOB QURT ulgurji ilovasi faqat faol internet orqali ishlaydi. Narxlar, yangi tovarlar va buyurtmalar adminga yetib borishi uchun iltimos Wi-Fi yoki Mobil Internetni yoqing.
          </p>
          <button
            type="button"
            onClick={checkConnection}
            style={{
              background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
              color: '#fff', border: 'none', borderRadius: '14px',
              padding: '14px 32px', fontSize: '15px', fontWeight: '800',
              cursor: 'pointer', boxShadow: '0 8px 25px rgba(37,99,235,0.4)',
              transition: 'all 0.2s'
            }}
          >
            🔄 Qayta Tekshirish
          </button>
        </div>
      )}

      {/* Toast */}
      {toastMessage && (
        <div className="toast-notification">
          <span>{toastMessage}</span>
          <button className="toast-close" onClick={() => setToastMessage(null)}>×</button>
        </div>
      )}

      {/* Navbar — faqat foydalanuvchi tizimga kirgan bo'lsa va shop/haqimizda/boglanish ko'rinishida */}
      {userProfile && view !== 'admin' && (
        <Navbar
          currentView={view}
          onViewChange={setView}
          cartItemCount={cartItemsCount}
          cartSummaryText={cartSummaryText}
          onOpenCart={() => setIsCartOpen(true)}
          newOrdersCount={0}
          hideAdminBtn={true}
          userProfile={userProfile}
          onOpenAuth={() => setIsAuthOpen(true)}
          onOpenMyOrders={() => setIsMyOrdersOpen(true)}
          myOrdersCount={myOrders.length}
          onOpenHistory={() => setIsHistoryOpen(true)}
          historyCount={historyOrdersCount}
        />
      )}

      {view !== 'admin' && (
        <DbFullBanner dbFull={dbFullState.dbFull} role={userProfile?.role || 'client'} />
      )}

      {/* Sahifalar: Agar foydalanuvchi hali kirmagan bo'lsa, orqa fon mutlaqo ko'rinmasin! */}
      <main className={view === 'admin' ? 'main-viewport main-viewport-admin' : 'main-viewport'}>
        {userProfile && view === 'shop' && (
          <ShopCatalog
            products={products}
            cart={cart}
            onAddToCart={handleAddToCart}
            onUpdateQuantity={handleUpdateQuantity}
            onOpenCart={() => setIsCartOpen(true)}
            userProfile={userProfile}
          />
        )}
        {userProfile && view === 'haqimizda' && (
          <HaqimizPage workers={workers} orders={orders} />
        )}
        {userProfile && view === 'boglanish' && <BoglanishPage />}
        {/* Admin panel — to'liq ekran, o'z Navbar bilan */}
        {view === 'admin' && (
          <AdminRoute onBack={() => setView('shop')} userProfile={userProfile} />
        )}
      </main>

      {/* Suzuvchi savat tugmasi */}
      {cartItemsCount > 0 && view === 'shop' && userProfile?.role !== 'admin' && userProfile?.role !== 'worker' && (
        <div className="mobile-floating-cart-wrapper">
          <button
            type="button"
            className="mobile-floating-cart-btn"
            onClick={() => {
              if (!userProfile?.phone || userProfile.phone.trim().length < 13) {
                setIsAuthOpen(true);
              } else {
                setIsCartOpen(true);
              }
            }}
          >
            <div className="m-cart-left">
              <span className="m-cart-badge">{cartItemsCount}</span>
              <IconShoppingBag size={20} />
              <span>Savat: {cartSummaryText}</span>
            </div>
            <span className="m-cart-arrow">
              {(!userProfile?.phone || userProfile.phone.trim().length < 13) ? 'Nomer kiritish & Zakaz →' : 'Zakaz berish →'}
            </span>
          </button>
        </div>
      )}

      {/* Savat modali */}
      {isCartOpen && (
        <CartCheckoutModal
          cart={cart}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onClose={() => setIsCartOpen(false)}
          onSubmitOrder={handleSubmitOrder}
          userProfile={userProfile}
          onOpenAuth={() => {
            setIsCartOpen(false);
            setIsAuthOpen(true);
          }}
        />
      )}

      {/* Kirish / Ro'yxat modali — ro'yxatdan o'tmasa kirish bo'lmaydi (majburiy) */}
      <AuthModal
        isOpen={!userProfile || isAuthOpen}
        onClose={() => {
          // Faqat profil bo'lsa yopish mumkin
          if (userProfile) setIsAuthOpen(false);
        }}
        userProfile={userProfile}
        onSaveProfile={handleSaveProfile}
        onSwitchAccount={handleSwitchAccount}
        onAdminLogin={() => {
          setIsAuthOpen(false);
          setView('admin');
        }}
      />

      {/* Mening Buyurtmalarim (Faqat joriy mijozning o'z buyurtmalari ko'rinadi) */}
      <MyOrdersModal
        isOpen={isMyOrdersOpen}
        onClose={() => setIsMyOrdersOpen(false)}
        orders={myOrders}
        onConfirmReceived={handleConfirmReceived}
        onCancelOrder={handleCancelOrder}
      />

      {/* 📜 Buyurtmalar Tarixi Modali (Admin, Diller va Mijoz uchun) */}
      <OrderHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        orders={orders}
        userRole={userProfile?.role || 'client'}
        currentUser={userProfile}
      />

      {/* Footer */}
      {view !== 'admin' && (
        <footer className="app-footer">
          <div className="footer-content">
            <div className="footer-left">
              <div className="footer-head-row">
                <span className="footer-logo">OFTOB QURT</span>
                <span className="copyright">© 2026 OFTOB QURT</span>
              </div>
              <p>O'zbekistonda birinchi raqamli qurt distribyutorlik platformasi.</p>
              <p className="footer-seo-text">
                Oftob Qurt (Qurtop Andijon) — Andijon qurt ulgurji savdosi platformasi. Oftob qurt, Zo'r qurt va Xayatilo qurt mahsulotlarini Andijon hamda butun O'zbekiston bo'ylab ulgurji narxlarda buyurtma qiling.
              </p>
            </div>
            <div className="footer-meta">
              <span className="ready-tag">🏆 OFTOB QURT — 100% Tabiiy Samarqand Qurtlari</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

// ─── Asosiy App ───────────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Asosiy sahifa */}
        <Route path="/" element={<ShopPage />} />

        {/* Admin panel (parolli) */}
        <Route path="/admin" element={<AdminRoute />} />

        {/* 404 */}
        <Route path="*" element={
          <div style={{
            minHeight: '100vh', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            fontFamily: 'system-ui', background: '#f8fafc'
          }}>
            <div style={{ fontSize: '80px' }}>🔍</div>
            <h2 style={{ color: '#1a1a2e', fontSize: '28px', margin: '16px 0 8px' }}>Sahifa topilmadi</h2>
            <p style={{ color: '#64748b' }}>Bu URL mavjud emas</p>
            <a href="/" style={{
              marginTop: '20px', background: '#1a1a2e', color: '#fff',
              padding: '12px 24px', borderRadius: '10px',
              textDecoration: 'none', fontWeight: '600'
            }}>🏠 Bosh sahifaga qaytish</a>
          </div>
        } />
      </Routes>
    </BrowserRouter>
  );
}
