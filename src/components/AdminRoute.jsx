import React, { useState, useEffect, useRef } from 'react';
import AdminLogin from './AdminLogin';
import AdminPanel from './AdminPanel';
import AdminReportsTab from './AdminReportsTab';
import AdminWorkersTab from './AdminWorkersTab';
import AdminProductsTab from './AdminProductsTab';
import AdminCancelledTab from './AdminCancelledTab';
import AdminClientsTab from './AdminClientsTab';
import CreateOrderModal from './CreateOrderModal';
import OrderHistoryModal from './OrderHistoryModal';
import SeasonalHeaderDecor from './SeasonalHeaderDecor';
import DbFullBanner from './DbFullBanner';
import {
  getSavedOrders, saveOrders,
  getSavedProducts, saveProducts,
  getSavedWorkers, saveWorkers,
  getRegisteredUsers,
  subscribeToRealtime, syncAllCloudData, deduplicateOrders,
  playOrderAlertSound, broadcastNewOrder,
  getServerUrl, setCustomServerUrl, checkServerConnection, DEFAULT_SERVER_URL,
  getAuthToken, clearAuthToken, createOrderOnServer, cancelOrderOnServer,
  subscribeToDbFull, getDbFullState, getDbFullMessage
} from '../utils/storage';
import { INITIAL_ORDERS, INITIAL_PRODUCTS, INITIAL_WORKERS } from '../data/qurtData';
import { sendOrderToTelegram, sendInventoryNoteToTelegram, sendOrderCancelledToTelegram } from '../utils/telegram';

// ─── Server Sozlamalari Modal ──────────────────────────────────
function ServerSettingsModal({ onClose }) {
  const [url, setUrl] = useState(() => getServerUrl());
  const [status, setStatus] = useState(null); // null | 'checking' | 'ok' | 'fail'
  const [lastChecked, setLastChecked] = useState('');

  const handleTest = async () => {
    setStatus('checking');
    setLastChecked('');
    // Vaqtinchalik yangi URLni saqlang va tekshiring
    setCustomServerUrl(url);
    const ok = await checkServerConnection();
    setStatus(ok ? 'ok' : 'fail');
    setLastChecked(new Date().toLocaleTimeString('uz-UZ'));
  };

  const handleSave = () => {
    setCustomServerUrl(url);
    onClose(true); // true = saqlandi, reload kerak
  };

  const handleReset = () => {
    setCustomServerUrl('');
    setUrl(DEFAULT_SERVER_URL);
    setStatus(null);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 99999,
      background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '20px'
    }} onClick={(e) => { if (e.target === e.currentTarget) onClose(false); }}>
      <div style={{
        background: '#0f172a', border: '1.5px solid #38bdf8',
        borderRadius: '18px', padding: '24px', width: '100%',
        maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '16px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '16px', fontWeight: '800', color: '#38bdf8' }}>
            🌐 Server Sozlamalari
          </div>
          <button onClick={() => onClose(false)} style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '20px', cursor: 'pointer', lineHeight: 1 }}>✕</button>
        </div>

        <div style={{ background: '#020617', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px', fontSize: '12px', color: '#94a3b8', lineHeight: '1.7' }}>
          <div style={{ color: '#fbbf24', fontWeight: '800', marginBottom: '6px' }}>📡 Qanday ishlaydi?</div>
          Sayt va APK bitta markaziy serverga (<strong style={{ color: '#10b981' }}>https://qurtop.onrender.com</strong> yoki <strong style={{ color: '#38bdf8' }}>http://[IP]:3000</strong>) ulanadi.<br/>
          Admin saytdan yoki APK dan kirib ma'lumot o'zgartirsa, ikkala tomonda ham darhol yangilanadi.
        </div>

        <div>
          <label style={{ fontSize: '12px', fontWeight: '700', color: '#94a3b8', display: 'block', marginBottom: '6px' }}>
            Server manzili (Domen yoki IP:Port):
          </label>
          <input
            type="text"
            value={url}
            onChange={e => { setUrl(e.target.value); setStatus(null); }}
            placeholder="Masalan: https://qurtop.onrender.com"
            style={{
              width: '100%', padding: '10px 14px', background: '#020617',
              border: `1.5px solid ${status === 'ok' ? '#10b981' : status === 'fail' ? '#ef4444' : '#334155'}`,
              borderRadius: '10px', color: '#fff', fontSize: '14px', fontWeight: '700',
              boxSizing: 'border-box', outline: 'none'
            }}
          />
          {status === 'ok' && (
            <div style={{ marginTop: '6px', fontSize: '12px', color: '#34d399', fontWeight: '700' }}>
              ✅ Ulanish muvaffaqiyatli! ({lastChecked})
            </div>
          )}
          {status === 'fail' && (
            <div style={{ marginTop: '6px', fontSize: '12px', color: '#f87171', fontWeight: '700' }}>
              ❌ Server topilmadi. IP manzilini tekshiring. ({lastChecked})
            </div>
          )}
          {status === 'checking' && (
            <div style={{ marginTop: '6px', fontSize: '12px', color: '#fbbf24', fontWeight: '700' }}>
              🔄 Ulanish tekshirilmoqda...
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
          <button
            type="button"
            onClick={handleTest}
            disabled={status === 'checking'}
            style={{
              background: '#1e293b', color: '#fbbf24', border: '1px solid #fbbf2460',
              borderRadius: '10px', padding: '10px 8px', fontSize: '12px', fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            🔍 Tekshirish
          </button>
          <button
            type="button"
            onClick={handleReset}
            style={{
              background: '#1e293b', color: '#94a3b8', border: '1px solid #33415560',
              borderRadius: '10px', padding: '10px 8px', fontSize: '12px', fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            🔄 Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            style={{
              background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
              color: '#fff', border: 'none', borderRadius: '10px',
              padding: '10px 8px', fontSize: '12px', fontWeight: '800', cursor: 'pointer'
            }}
          >
            💾 Saqlash
          </button>
        </div>

        <div style={{ background: '#020617', border: '1px solid #1e293b', borderRadius: '8px', padding: '10px', fontSize: '11px', color: '#64748b' }}>
          <strong style={{ color: '#94a3b8' }}>Joriy server:</strong> {getServerUrl()}
        </div>
      </div>
    </div>
  );
}

export default function AdminRoute({ onBack, userProfile }) {
  const hasToken = Boolean(getAuthToken());
  const isStaffFromProfile = (userProfile?.role === 'admin' || userProfile?.role === 'worker') && hasToken;
  const [isAuthed, setIsAuthed] = useState(
    () => hasToken && (isStaffFromProfile || sessionStorage.getItem('qurtop_admin_auth') === '1' || localStorage.getItem('qurtop_admin_auth') === '1')
  );
  const [dbFullState, setDbFullState] = useState(() => getDbFullState());
  const [userRole, setUserRole] = useState(
    () => (isStaffFromProfile ? userProfile.role : null) || sessionStorage.getItem('qurtop_user_role') || 'admin'
  );
  const [currentUser, setCurrentUser] = useState(() => {
    if (isStaffFromProfile) return userProfile;
    try {
      const raw = sessionStorage.getItem('qurtop_user_info');
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  });
  const [isCreateOrderOpen, setIsCreateOrderOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [showServerSettings, setShowServerSettings] = useState(false);
  const [serverConnected, setServerConnected] = useState(null); // null | true | false
  const [serverVersion, setServerVersion] = useState(0);

  // 'zakazlar' | 'hisobot' | 'ishchi' | 'mahsulotlar'
  const [activeTab, setActiveTab] = useState('zakazlar');
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState(() => getSavedProducts(INITIAL_PRODUCTS));
  const [workers, setWorkers] = useState(() => getSavedWorkers(INITIAL_WORKERS));
  const [users, setUsers] = useState(() => getRegisteredUsers());

  const handleUserSaved = (savedUser) => {
    if (!savedUser) return;
    setUsers((prev) => {
      const cleanDigits = String(savedUser.phone || '').replace(/\D/g, '').slice(-9);
      const idx = prev.findIndex((u) => {
        const uDigits = String(u.phone || '').replace(/\D/g, '').slice(-9);
        return (savedUser.id && u.id === savedUser.id) || (cleanDigits.length >= 9 && uDigits === cleanDigits);
      });
      const next = idx >= 0
        ? prev.map((u, i) => (i === idx ? { ...u, ...savedUser } : u))
        : [savedUser, ...prev];
      try {
        localStorage.setItem('qurtop_registered_users_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Agar userProfile admin yoki worker bo'lsa, qayta login so'ramaslik
  useEffect(() => {
    if (isStaffFromProfile && !isAuthed) {
      setIsAuthed(true);
      setUserRole(userProfile.role);
      setCurrentUser(userProfile);
      sessionStorage.setItem('qurtop_admin_auth', '1');
      localStorage.setItem('qurtop_admin_auth', '1');
      sessionStorage.setItem('qurtop_user_role', userProfile.role);
    }
  }, [isStaffFromProfile, isAuthed, userProfile]);

  // ─── Login sahifasidan oldin ham ishchilar ro'yxatini markaziy serverdan sinxronlash ───
  useEffect(() => {
    syncAllCloudData((type, data) => {
      if (type === 'orders') setOrders(deduplicateOrders(data));
      if (type === 'products') setProducts(data);
      if (type === 'workers') setWorkers(data);
      if (type === 'users') setUsers(data);
    });
  }, [serverVersion]);

  // ─── Supabase dbFull holatini kuzatish ───
  useEffect(() => {
    return subscribeToDbFull(setDbFullState);
  }, []);

  useEffect(() => {
    if (showServerSettings) {
      document.body.classList.add('modal-open');
      return () => document.body.classList.remove('modal-open');
    }
  }, [showServerSettings]);

  // ─── Server ulanish holatini tekshirish ───
  useEffect(() => {
    if (!isAuthed) return;
    const ping = async () => {
      const ok = await checkServerConnection();
      setServerConnected(ok);
    };
    ping();
    const interval = setInterval(ping, 15000); // har 15 soniyada tekshir
    return () => clearInterval(interval);
  }, [isAuthed, serverVersion]);

  useEffect(() => {
    if (!isAuthed) return;

    const applySyncedData = (type, data) => {
      if (type === 'orders') setOrders(deduplicateOrders(data));
      if (type === 'products') setProducts(data);
      if (type === 'workers') setWorkers(data);
      if (type === 'users') setUsers(data);
    };

    // Markaziy bazadagi barcha buyurtmalar va mahsulotlarni sinxronlash
    syncAllCloudData(applySyncedData);

    const unsub = subscribeToRealtime((msg) => {
      if (msg.type === 'NEW_ORDER_RECEIVED') {
        setOrders((prev) => {
          if (prev.some(o => o.id === msg.payload.id)) return prev;
          return [msg.payload, ...prev];
        });
        playOrderAlertSound();
      } else if (msg.type === 'ORDERS_UPDATED') {
        setOrders(deduplicateOrders(msg.payload));
      } else if (msg.type === 'PRODUCTS_UPDATED') {
        setProducts(msg.payload);
      } else if (msg.type === 'WORKERS_UPDATED') {
        setWorkers(msg.payload);
      } else if (msg.type === 'USERS_UPDATED') {
        setUsers(msg.payload);
      }
    }, applySyncedData);

    const syncInterval = setInterval(() => {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        syncAllCloudData(applySyncedData);
      }
    }, 15000);

    return () => {
      clearInterval(syncInterval);
      unsub();
    };
  }, [isAuthed, serverVersion]);

  // ─── Buyurtmalar amallari ───
  const handleUpdateOrderStatus = async (orderId, newStatus, cancelReason = '') => {
    const target = orders.find(o => o.id === orderId);
    const isTransitionToCancelled = newStatus === 'bekor_qilindi' && target && target.status !== 'bekor_qilindi';

    if (isTransitionToCancelled) {
      if (dbFullState.dbFull) {
        alert(`⚠️ ${getDbFullMessage(userRole)}`);
      }
      const res = await cancelOrderOnServer(orderId, cancelReason || 'Admin tomonidan bekor qilindi');
      if (res.ok && res.order) {
        setOrders(prev => prev.map(o => (o.id === orderId ? res.order : o)));
        syncAllCloudData((type, data) => {
          if (type === 'orders') setOrders(deduplicateOrders(data));
          if (type === 'products') setProducts(data);
        });
        return;
      }
    }

    const updated = orders.map((o) => {
      if (o.id === orderId) {
        return {
          ...o,
          status: newStatus,
          ...(cancelReason ? { cancelReason } : {}),
          ...(isTransitionToCancelled ? {
            cancelledAt: new Date().toISOString(),
            cancelledBy: userRole || 'admin'
          } : {})
        };
      }
      return o;
    });
    setOrders(updated);
    saveOrders(updated);
  };

  const handleUpdateOrderPayment = (orderId, paymentData) => {
    const updated = orders.map((o) => (o.id === orderId ? { ...o, ...paymentData } : o));
    setOrders(updated);
    saveOrders(updated);
  };

  // ─── Mahsulotlar amallari ───
  const handleAddProduct = (newProduct) => {
    const updated = [newProduct, ...products];
    setProducts(updated);
    saveProducts(updated);
    sendInventoryNoteToTelegram(
      "YANGI MAHSULOT QO'SHILDI",
      `🧀 <b>${newProduct.name}</b>\n📦 Ombor: <b>${newProduct.stockCount ?? 0} ta</b>`
    );
  };

  const handleDeleteProduct = (productId) => {
    const updated = products.filter(p => p.id !== productId);
    setProducts(updated);
    saveProducts(updated);
  };

  const handleUpdateDiscount = (productId, discountPercent) => {
    const updated = products.map(p => {
      if (p.id === productId) {
        return { ...p, discountPercent };
      }
      return p;
    });
    setProducts(updated);
    saveProducts(updated);
  };

  const handleUpdateStock = (productId, addQty) => {
    let targetProd = null;
    let nextQty = 0;
    const updated = products.map(p => {
      if (p.id === productId) {
        const cur = Number(p.stockCount) || 0;
        nextQty = cur + addQty;
        targetProd = p;
        return { ...p, stockCount: nextQty };
      }
      return p;
    });
    setProducts(updated);
    saveProducts(updated);
    if (targetProd) {
      sendInventoryNoteToTelegram(
        "OMBOR TO'LDIRILDI (+)",
        `🧀 <b>${targetProd.name}</b>\n➕ Qo'shildi: <b>+${addQty} ta</b>\n📦 Jami qoldi: <b>${nextQty} ta</b>`
      );
    }
  };

  const handleEditProduct = (productId, fields) => {
    const updated = products.map(p => {
      if (p.id === productId) return { ...p, ...fields };
      return p;
    });
    setProducts(updated);
    saveProducts(updated);
    sendInventoryNoteToTelegram(
      "MAHSULOT TAHRIRLANDI",
      `🧀 <b>${fields.name || 'Mahsulot'}</b>\n⚠️ Sabab: ${fields.xatolik || "Ko'rsatilmagan"}\n📦 Ombor: <b>${fields.stockCount ?? '—'} ta</b>`
    );
  };

  // ─── Ishchilar amallari ───
  const handleAddWorker = (newWorker) => {
    const updated = [newWorker, ...workers];
    setWorkers(updated);
    saveWorkers(updated);
  };

  const handleDeleteWorker = (workerId) => {
    const updated = workers.filter(w => w.id !== workerId);
    setWorkers(updated);
    saveWorkers(updated);
  };

  // ─── Yangi Zakaz Urib Ketish (Admin va Ishchi) ───
  const handleCreateOrder = async (newOrder) => {
    if (dbFullState.dbFull) {
      alert(`⚠️ ${getDbFullMessage(userRole)}`);
      return;
    }
    const enrichedOrder = {
      ...newOrder,
      createdByRole: newOrder.createdByRole || userRole || 'admin',
      createdByName: newOrder.createdByName || currentUser?.name || (userRole === 'worker' ? 'Diller' : 'Admin'),
    };
    const res = await createOrderOnServer(enrichedOrder);
    if (!res.ok) {
      if (res.dbFull) {
        alert(`⚠️ ${getDbFullMessage(userRole)}`);
      } else {
        alert(`⚠️ ${res.error || 'Buyurtma saqlanmadi'}`);
      }
      return;
    }
    const savedOrder = res.order || enrichedOrder;
    setOrders(prev => (prev.some(o => o.id === savedOrder.id) ? prev : [savedOrder, ...prev]));
    syncAllCloudData((type, data) => {
      if (type === 'orders') setOrders(deduplicateOrders(data));
      if (type === 'products') setProducts(data);
    });
    broadcastNewOrder(savedOrder);
    sendOrderToTelegram(savedOrder, userRole);
    playOrderAlertSound();
  };

  const handleLogout = () => {
    clearAuthToken();
    sessionStorage.removeItem('qurtop_admin_auth');
    localStorage.removeItem('qurtop_admin_auth');
    sessionStorage.removeItem('qurtop_user_role');
    sessionStorage.removeItem('qurtop_user_info');
    setIsAuthed(false);
  };

  if (!isAuthed) {
    return (
      <AdminLogin
        onSuccess={(user) => {
          setIsAuthed(true);
          const role = sessionStorage.getItem('qurtop_user_role') || 'admin';
          setUserRole(role);
          setCurrentUser(user);
        }}
      />
    );
  }

  const newOrdersCount = orders.filter(o => o.status === 'yangi').length;
  const cancelledOrdersCount = orders.filter(o => o.status === 'bekor_qilindi').length;

  return (
    <div className="admin-shell" style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: '#020617', overflow: 'hidden' }}>
      {/* ── Admin Navbar — OFTOB QURT ADMIN Logo + Center Tavbarlar + Actions ── */}
      <header className="admin-header" style={{
        position: 'relative',
        overflow: 'hidden',
        background: '#0f172a',
        borderBottom: '1px solid #1e293b',
        padding: '8px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '8px 12px',
        zIndex: 50,
        boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
        flexShrink: 0
      }}>
        <SeasonalHeaderDecor compact />
        {/* Chap tomon: OFTOB QURT ADMIN logotipi */}
        <div
          className="admin-brand"
          onClick={() => setActiveTab('zakazlar')}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none' }}
        >
          <img
            src="/icon-192.png"
            alt="Oftob Qurt"
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '8px',
              objectFit: 'cover',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              flexShrink: 0
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span className="admin-brand-title" style={{ color: '#f8fafc', fontWeight: '900', letterSpacing: '1.5px', fontSize: '16px' }}>
              OFTOB QURT
            </span>
            <span className="admin-role-badge" style={{
              background: userRole === 'worker' ? 'linear-gradient(135deg, #059669 0%, #047857 100%)' : 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              color: userRole === 'worker' ? '#ffffff' : '#000000',
              fontWeight: '800',
              fontSize: '10px',
              padding: '2px 7px',
              borderRadius: '6px',
              letterSpacing: '0.8px',
              textTransform: 'uppercase',
              boxShadow: userRole === 'worker' ? '0 2px 8px rgba(16, 185, 129, 0.4)' : '0 2px 8px rgba(245, 158, 11, 0.4)'
            }}>
              {userRole === 'worker' ? (currentUser?.name ? `DILLER: ${currentUser.name.split(' ')[0]}` : 'DILLER') : 'ADMIN'}
            </span>
          </div>
        </div>

        {/* Markaziy: CENTER TAVBARLAR (Admin uchun bari, Ishchi uchun faqat Zakazlar) */}
        <nav className="admin-nav-tabs" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          background: '#020617',
          padding: '3px',
          borderRadius: '10px',
          border: '1px solid #1e293b'
        }}>
          {/* 1. Zakazlar tabi (Buyurtmalar bo'limi) */}
          <button
            type="button"
            onClick={() => setActiveTab('zakazlar')}
            style={{
              background: activeTab === 'zakazlar' ? '#2563eb' : 'transparent',
              color: activeTab === 'zakazlar' ? '#ffffff' : '#94a3b8',
              border: 'none',
              borderRadius: '8px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              transition: 'all 0.15s'
            }}
          >
            <span>🛒</span>
            <span>Zakazlar</span>
            {newOrdersCount > 0 && (
              <span style={{
                background: '#ef4444',
                color: '#fff',
                fontSize: '10px',
                fontWeight: '800',
                padding: '2px 5px',
                borderRadius: '999px',
                lineHeight: '1'
              }}>
                {newOrdersCount}
              </span>
            )}
          </button>

          {/* 📜 Tarix tabi — Ham Admin, ham Diller uchun */}
          <button
            type="button"
            onClick={() => setIsHistoryModalOpen(true)}
            style={{
              background: 'transparent',
              color: '#cbd5e1',
              border: 'none',
              borderRadius: '8px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              transition: 'all 0.15s'
            }}
            title="1 haftadan eski bo'lgan buyurtmalar tarixi"
          >
            <span>📜</span>
            <span>Tarix</span>
            {orders.filter(o => (Date.now() - new Date(o.createdAt).getTime()) > 7 * 24 * 60 * 60 * 1000).length > 0 && (
              <span style={{
                background: '#334155',
                color: '#f8fafc',
                fontSize: '10px',
                fontWeight: '800',
                padding: '2px 5px',
                borderRadius: '99px',
                lineHeight: '1'
              }}>
                {orders.filter(o => (Date.now() - new Date(o.createdAt).getTime()) > 7 * 24 * 60 * 60 * 1000).length}
              </span>
            )}
          </button>

          {/* 2. Hisobot tabi — Faqat Admin uchun */}
          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('hisobot')}
              style={{
                background: activeTab === 'hisobot' ? '#0891b2' : 'transparent',
                color: activeTab === 'hisobot' ? '#ffffff' : '#94a3b8',
                border: 'none',
                borderRadius: '8px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                transition: 'all 0.15s'
              }}
            >
              <span>💰</span>
              <span className="admin-tab-label-desktop">Hisobot (Pullar)</span>
              <span className="admin-tab-label-mobile">Hisobot</span>
            </button>
          )}

          {/* 3. Ishchi tabi — Faqat Admin uchun */}
          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('ishchi')}
              style={{
                background: activeTab === 'ishchi' ? '#047857' : 'transparent',
                color: activeTab === 'ishchi' ? '#ffffff' : '#94a3b8',
                border: 'none',
                borderRadius: '8px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                transition: 'all 0.15s'
              }}
            >
              <span>👷</span>
              <span>Ishchilar</span>
              <span style={{
                background: activeTab === 'ishchi' ? '#065f46' : '#1e293b',
                color: activeTab === 'ishchi' ? '#a7f3d0' : '#64748b',
                fontSize: '10px',
                fontWeight: '700',
                padding: '2px 5px',
                borderRadius: '99px'
              }}>
                {workers.length}
              </span>
            </button>
          )}

          {/* 4. Mahsulotlar tabi — Faqat Admin uchun */}
          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('mahsulotlar')}
              style={{
                background: activeTab === 'mahsulotlar' ? '#7c2d12' : 'transparent',
                color: activeTab === 'mahsulotlar' ? '#ffffff' : '#94a3b8',
                border: 'none',
                borderRadius: '8px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                transition: 'all 0.15s'
              }}
            >
              <span>📦</span>
              <span>Mahsulotlar</span>
              <span style={{
                background: activeTab === 'mahsulotlar' ? '#9a3412' : '#1e293b',
                color: activeTab === 'mahsulotlar' ? '#fed7aa' : '#64748b',
                fontSize: '10px',
                fontWeight: '700',
                padding: '2px 5px',
                borderRadius: '99px'
              }}>
                {products.length}
              </span>
            </button>
          )}
          {/* 5. Mijozlar tabi — Faqat Admin uchun */}
          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('mijozlar')}
              style={{
                background: activeTab === 'mijozlar' ? '#1d4ed8' : 'transparent',
                color: activeTab === 'mijozlar' ? '#ffffff' : '#93c5fd',
                border: 'none',
                borderRadius: '8px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                transition: 'all 0.15s'
              }}
            >
              <span>👥</span>
              <span>Mijozlar</span>
              <span style={{
                background: activeTab === 'mijozlar' ? '#1e40af' : '#1e293b',
                color: activeTab === 'mijozlar' ? '#bfdbfe' : '#64748b',
                fontSize: '10px',
                fontWeight: '700',
                padding: '2px 5px',
                borderRadius: '99px'
              }}>
                {users.length}
              </span>
            </button>
          )}
          {/* 6. Bekor qilingan buyurtmalar alohida bo'limi (Ham Admin, ham Diller uchun) */}
          <button
            type="button"
            onClick={() => setActiveTab('bekor')}
            style={{
              background: activeTab === 'bekor' ? '#991b1b' : 'transparent',
              color: activeTab === 'bekor' ? '#ffffff' : '#fca5a5',
              border: 'none',
              borderRadius: '8px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              transition: 'all 0.15s'
            }}
            title="Bekor qilingan buyurtmalar (daromadga kirmaydi)"
          >
            <span>❌</span>
            <span>Bekor</span>
            {cancelledOrdersCount > 0 && (
              <span style={{
                background: activeTab === 'bekor' ? '#450a0a' : '#7f1d1d',
                color: '#fecaca',
                fontSize: '10px',
                fontWeight: '800',
                padding: '2px 5px',
                borderRadius: '99px'
              }}>
                {cancelledOrdersCount}
              </span>
            )}
          </button>
        </nav>

        {/* O'ng tomon: + Zakaz Urib Ketish + Server holati + Chiqish */}
        <div className="admin-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>

          {/* ✍️ YANGI ZAKAZ URIB KETISH TUGMASI (HAM ADMIN, HAM ISHCHI UCHUN) */}
          <button
            type="button"
            className="admin-btn-create"
            onClick={() => setIsCreateOrderOpen(true)}
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '7px 12px',
              fontSize: '12px',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              boxShadow: '0 3px 10px rgba(16, 185, 129, 0.35)',
              transition: 'transform 0.15s'
            }}
          >
            <span>✍️</span>
            <span className="admin-btn-text-desktop">+ Zakaz Urib Ketish</span>
            <span className="admin-btn-text-mobile">+ Zakaz</span>
          </button>

          {/* 🌐 Server ulanish holati ko'rsatkichi */}
          <button
            type="button"
            className="admin-btn-server"
            onClick={() => setShowServerSettings(true)}
            title="Server sozlamalarini ochish"
            style={{
              display: 'flex', alignItems: 'center', gap: '5px',
              background: serverConnected === true ? 'rgba(16, 185, 129, 0.12)' : serverConnected === false ? 'rgba(239, 68, 68, 0.12)' : 'rgba(100, 116, 139, 0.1)',
              border: `1px solid ${serverConnected === true ? '#10b981' : serverConnected === false ? '#ef4444' : '#475569'}`,
              borderRadius: '8px', padding: '6px 9px', cursor: 'pointer', fontSize: '11px', fontWeight: '700',
              color: serverConnected === true ? '#34d399' : serverConnected === false ? '#f87171' : '#94a3b8'
            }}
          >
            <span style={{
              width: '7px', height: '7px', borderRadius: '50%',
              background: serverConnected === true ? '#10b981' : serverConnected === false ? '#ef4444' : '#64748b',
              display: 'inline-block',
              boxShadow: serverConnected === true ? '0 0 6px #10b981' : serverConnected === false ? '0 0 6px #ef4444' : 'none'
            }} />
            <span className="admin-server-text">
              {serverConnected === true ? 'Ulangan' : serverConnected === false ? 'Uzilgan' : '...'}
            </span>
            <span style={{ fontSize: '10px' }}>⚙️</span>
          </button>

          <button
            type="button"
            className="admin-btn-shop"
            onClick={() => {
              handleLogout();
              if (onBack) onBack();
            }}
            title="Do'konga qaytish"
            style={{
              background: '#1e293b',
              color: '#38bdf8',
              border: 'none',
              borderRadius: '8px',
              padding: '6px 10px',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <span>🏪</span>
            <span className="admin-btn-text-desktop">Do'konga qaytish</span>
          </button>

          <button
            type="button"
            className="admin-btn-logout"
            onClick={handleLogout}
            title="Chiqish"
            style={{
              background: '#450a0a',
              color: '#fca5a5',
              border: 'none',
              borderRadius: '8px',
              padding: '6px 10px',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <span>🚪</span>
            <span className="admin-btn-text-desktop">Chiqish</span>
          </button>
        </div>
      </header>

      <DbFullBanner dbFull={dbFullState.dbFull} role={userRole} compact />

      {/* ─── Server Sozlamalari Modal ─── */}
      {showServerSettings && (
        <ServerSettingsModal
          onClose={(saved) => {
            setShowServerSettings(false);
            if (saved) {
              // Yangi server bilan ma'lumotlarni qayta yuklash va SSE ni qayta ulash
              setServerConnected(null);
              setServerVersion(v => v + 1);
              checkServerConnection().then(ok => setServerConnected(ok));
              syncAllCloudData((type, data) => {
                if (type === 'orders') setOrders(deduplicateOrders(data));
                if (type === 'products') setProducts(data);
                if (type === 'workers') setWorkers(data);
                if (type === 'users') setUsers(data);
              });
            }
          }}
        />
      )}

      {/* ── Asosiy Tab Kontenti ── */}
      <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {/* 🛒 Zakazlar bo'limi (Buyurtmalar, statuslar, xaritalar, do'kon detallari) */}
        {activeTab === 'zakazlar' && (
          <AdminPanel
            orders={orders}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onUpdateOrderPayment={handleUpdateOrderPayment}
            onCreateOrderClick={() => setIsCreateOrderOpen(true)}
          />
        )}

        {/* 💰 Hisobot bo'limi (Savdo qilingan pullar, tushum, kassa, to'lov turlari & Qarz daftari) */}
        {activeTab === 'hisobot' && userRole === 'admin' && (
          <AdminReportsTab
            orders={orders}
            onUpdateOrderPayment={handleUpdateOrderPayment}
          />
        )}

        {/* 👷 Ishchi bo'limi */}
        {activeTab === 'ishchi' && userRole === 'admin' && (
          <AdminWorkersTab
            workers={workers}
            onAddWorker={handleAddWorker}
            onDeleteWorker={handleDeleteWorker}
          />
        )}

        {/* 📦 Mahsulotlar bo'limi */}
        {activeTab === 'mahsulotlar' && userRole === 'admin' && (
          <AdminProductsTab
            products={products}
            onAddProduct={handleAddProduct}
            onDeleteProduct={handleDeleteProduct}
            onUpdateDiscount={handleUpdateDiscount}
            onUpdateStock={handleUpdateStock}
            onEditProduct={handleEditProduct}
          />
        )}

        {/* 👥 Mijozlar bo'limi */}
        {activeTab === 'mijozlar' && userRole === 'admin' && (
          <AdminClientsTab
            users={users}
            orders={orders}
            onUserSaved={handleUserSaved}
          />
        )}

        {/* ❌ Bekor qilingan buyurtmalar (alohida bo'lim, daromadga qo'shilmaydi) */}
        {activeTab === 'bekor' && (
          <AdminCancelledTab orders={orders} />
        )}
      </main>

      {/* ✍️ Yangi Zakaz Urib Ketish Modali */}
      <CreateOrderModal
        isOpen={isCreateOrderOpen}
        onClose={() => setIsCreateOrderOpen(false)}
        products={products}
        workers={workers}
        users={users}
        onUserSaved={handleUserSaved}
        currentRole={userRole}
        currentUser={currentUser}
        onCreateOrder={handleCreateOrder}
      />

      {/* 📜 Buyurtmalar Tarixi Modali */}
      <OrderHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        orders={orders}
        userRole={userRole}
        currentUser={currentUser}
      />
    </div>
  );
}
