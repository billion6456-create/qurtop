import React from 'react';
import { IconStore, IconShield, IconShoppingBag } from './Icons';

export default function Navbar({
  currentView,
  onViewChange,
  cartItemCount,
  cartSummaryText,
  onOpenCart,
  newOrdersCount,
  hideAdminBtn = false,
  userProfile,
  onOpenAuth,
  onOpenMyOrders,
  myOrdersCount = 0,
  onOpenHistory,
  historyCount = 0
}) {
  const navTabs = [
    { key: 'shop', label: 'Mahsulotlar', icon: '🛒' },
    { key: 'haqimizda', label: 'Biz Haqimizda', icon: 'ℹ️' },
    { key: 'boglanish', label: "Bog'lanish", icon: '📞' },
  ];

  return (
    <header className="navbar-container">
      <div className="navbar-inner">
        {/* Brand Logo */}
        <div className="brand-group" onClick={() => onViewChange('shop')}>
          <div className="brand-logo-symbol">
            <span className="logo-ball ball-1"></span>
            <span className="logo-ball ball-2"></span>
            <span className="logo-ball ball-3"></span>
          </div>
          <div className="brand-text-block">
            <div className="brand-name">
              QURTOP <span className="brand-edition">DISTRIBUTION</span>
            </div>
            <span className="brand-tagline">Karopkali, Pachkali & Kiloli Qurt</span>
          </div>
        </div>

        {/* Nav Tablar */}
        <nav className="nav-switch-tabs">
          {navTabs.map(tab => (
            <button
              key={tab.key}
              type="button"
              className={`nav-tab-btn ${currentView === tab.key ? 'active-tab' : ''}`}
              onClick={() => onViewChange(tab.key)}
            >
              <span style={{ fontSize: '16px' }}>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="nav-right-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* 🛡️ Faqat Admin va Ishchilar uchun Admin Panelga o'tish tugmasi (Oddiy do'konchilarda chiqmaydi!) */}
          {userProfile && (userProfile.role === 'admin' || userProfile.role === 'worker') && (
            <button
              type="button"
              onClick={() => onViewChange('admin')}
              style={{
                background: userProfile.role === 'admin'
                  ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
                  : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: userProfile.role === 'admin' ? '#000' : '#fff',
                border: 'none',
                borderRadius: '10px',
                padding: '8px 12px',
                fontSize: '12px',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 3px 12px rgba(0,0,0,0.4)',
                animation: 'pulse 2s infinite'
              }}
              title="Boshqaruv paneliga o'tish"
            >
              <span>{userProfile.role === 'admin' ? '⚙️ Admin Panel' : '🚚 Ishchi Panel'}</span>
            </button>
          )}

          {/* Mening Buyurtmalarim */}
          {currentView === 'shop' && myOrdersCount > 0 && (
            <button
              type="button"
              className="btn-my-orders-nav"
              onClick={onOpenMyOrders}
              style={{
                background: '#1e293b', color: '#38bdf8',
                border: '1px solid #38bdf840', borderRadius: '10px',
                padding: '8px 12px', fontSize: '12px', fontWeight: '700',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px'
              }}
            >
              <span>📦</span>
              <span className="btn-my-orders-text">Buyurtmalarim ({myOrdersCount})</span>
            </button>
          )}

          {/* 📜 Buyurtmalar Tarixi (Admin, Diller va Mijoz uchun har doim navbarda turadi) */}
          <button
            type="button"
            className="btn-history-nav"
            onClick={onOpenHistory}
            style={{
              background: '#1e293b',
              color: '#f8fafc',
              border: '1px solid #334155',
              borderRadius: '10px',
              padding: '8px 12px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s'
            }}
            title={userProfile?.role === 'admin' || userProfile?.role === 'worker' ? "Barcha buyurtmalar tarixi" : "Barcha olingan mahsulotlar tarixi"}
          >
            <span>📜</span>
            <span className="btn-history-text">
              {userProfile?.role === 'admin' || userProfile?.role === 'worker' ? 'Tarix' : 'Mahsulotlar Tarixi'}
            </span>
            {historyCount > 0 && (
              <span style={{
                background: '#475569',
                color: '#fff',
                fontSize: '10px',
                fontWeight: '800',
                padding: '2px 6px',
                borderRadius: '99px'
              }}>
                {historyCount}
              </span>
            )}
          </button>

          {/* Profil / Kirish tugmasi */}
          {userProfile ? (
            <button
              type="button"
              onClick={onOpenAuth}
              title="Profil va hisobni sozlash"
              style={{
                background: '#1e293b', border: '1px solid #334155',
                borderRadius: '99px', padding: '4px 10px 4px 4px',
                display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer'
              }}
            >
              <img
                src={userProfile.avatar || "https://api.dicebear.com/7.x/bottts/svg?seed=qurt"}
                alt="Avatar"
                style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover' }}
              />
              <div style={{ textAlign: 'left', lineHeight: '1.2' }}>
                <div style={{ fontSize: '11px', fontWeight: '700', color: '#f8fafc' }}>
                  {(userProfile.name || 'Mijoz').split(' ')[0]}
                </div>
                <div className="nav-profile-phone" style={{ fontSize: '10px', color: '#38bdf8' }}>
                  {userProfile.phone || "Nomer yo'q"}
                </div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              style={{
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: '#fff', border: 'none', borderRadius: '10px',
                padding: '8px 14px', fontSize: '12px', fontWeight: '700',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px'
              }}
            >
              <span>🔑</span> Kirish
            </button>
          )}

          {/* Savat tugmasi */}
          {currentView === 'shop' && (
            <button
              type="button"
              className="btn-cart-nav"
              onClick={onOpenCart}
              aria-label="Savatni ochish"
            >
              <IconShoppingBag size={20} />
              <div className="cart-nav-text">
                <span className="cart-label">Savat</span>
                {cartSummaryText ? (
                  <span className="cart-kg-sub">{cartSummaryText}</span>
                ) : (
                  <span className="cart-kg-sub">0 ta</span>
                )}
              </div>
              {cartItemCount > 0 && (
                <span className="cart-badge-count">{cartItemCount}</span>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
