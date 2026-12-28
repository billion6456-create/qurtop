import React, { useState, useEffect, useRef } from 'react';
import { IconClose, IconPhone, IconMapPin } from './Icons';
import { quickLoginOrRegister, loginStaff } from '../utils/storage';

// ─── AuthModal: Do'konchi Kirish (Ism, Market, Manzil, Kod) & Admin/Diller ──────────
export default function AuthModal({ isOpen, onClose, userProfile, onSaveProfile, onSwitchAccount, onAdminLogin }) {
  // tab: 'client_login' | 'admin' | 'profile'
  const [tab, setTab] = useState(userProfile ? 'profile' : 'client_login');

  // 1. Do'konchi kirish maydonlari
  const [fullName, setFullName] = useState(() => localStorage.getItem('qurtop_saved_name') || '');
  const [marketName, setMarketName] = useState(() => localStorage.getItem('qurtop_saved_shop') || '');
  const [address, setAddress] = useState(() => localStorage.getItem('qurtop_saved_address') || '');
  const [location, setLocation] = useState(() => {
    try {
      const raw = localStorage.getItem('qurtop_saved_location');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [phone, setPhone] = useState(() => localStorage.getItem('qurtop_saved_phone') || '+998 ');

  // Tasdiqlash kodi
  const [enteredCode, setEnteredCode] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [showTopBanner, setShowTopBanner] = useState(false);
  const [bannerFading, setBannerFading] = useState(false);

  // 2. Admin & Diller Kirish (Login / Parol)
  const [adminLoginInput, setAdminLoginInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const codeInputRef = useRef(null);

  const clearErrors = () => { setError(''); setSuccess(''); };

  // Har safar modal ochilganda yoki profil o'zgarganda
  useEffect(() => {
    if (isOpen) {
      setTab(userProfile ? 'profile' : 'client_login');
      setError('');
      setSuccess('');
      setShowTopBanner(false);
      setGeneratedCode('');
      setEnteredCode('');
    }
  }, [isOpen, userProfile]);

  // Modal ochiq bo'lganda scroll to'xtatish
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('modal-open');
      return () => document.body.classList.remove('modal-open');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Agar profil yo'q bo'lsa — modal majburiy (yopib bo'lmaydi)
  const isMandatory = !userProfile;

  // Telefon input formatlash
  const handlePhoneChange = (val) => {
    if (!val.startsWith('+998') && !val.toLowerCase().startsWith('admin')) {
      val = '+998 ';
    }
    setPhone(val);
  };

  // ─── TEPADAN KOD GENERATSIYA QILISH VA CHIQARISH ───────────────────────────
  const triggerSendCode = () => {
    clearErrors();
    const cleanName = fullName.trim();
    const cleanMarket = marketName.trim();
    const cleanAddress = address.trim();
    const cleanPhone = phone.trim();

    if (!cleanName) {
      setError("Iltimos, Ism va Familiyangizni kiriting!");
      return false;
    }
    if (!cleanMarket) {
      setError("Iltimos, Do'kon yoki Market nomini kiriting!");
      return false;
    }
    if (!cleanAddress) {
      setError("Iltimos, Do'koningiz manzilini kiriting!");
      return false;
    }
    if (cleanPhone.length < 9) {
      setError("Iltimos, telefon raqamingizni to'liq kiriting!");
      return false;
    }

    // 4 xonali tasodifiy kod
    const newCode = Math.floor(1000 + Math.random() * 9000).toString();
    setGeneratedCode(newCode);
    setShowTopBanner(true);
    setBannerFading(false);
    setSuccess("🔔 Tasdiqlash kodi tepadan yuborildi! Uni pastdagi katakka kiriting.");

    // Avtomatik fokus kod katagiga
    setTimeout(() => {
      if (codeInputRef.current) {
        codeInputRef.current.focus();
      }
    }, 300);

    return true;
  };

  // ─── DO'KONCHI KIRISHNI TASDIQLASH ──────────────────────────────────────────
  const handleClientSubmit = (e) => {
    e.preventDefault();
    clearErrors();

    const cleanName = fullName.trim();
    const cleanMarket = marketName.trim();
    const cleanAddress = address.trim();
    const cleanPhone = phone.trim();
    const cleanCode = enteredCode.trim();

    if (!cleanName || !cleanMarket || !cleanAddress || cleanPhone.length < 9) {
      triggerSendCode();
      return;
    }

    // Agar hali kod olinmagan bo'lsa — avval kod chiqariladi
    if (!generatedCode) {
      triggerSendCode();
      return;
    }

    // Kod kiritilganini tekshirish
    if (!cleanCode) {
      setError("Iltimos, tepada chiqqan tasdiqlash kodini kiriting!");
      if (codeInputRef.current) codeInputRef.current.focus();
      return;
    }

    if (cleanCode !== generatedCode) {
      setError("❌ Tasdiqlash kodi noto'g'ri! Tepada chiqqan kodni to'g'ri kiriting.");
      return;
    }

    // Kod to'g'ri bo'lsa — Foydalanuvchi saqlanadi va tizimga kiradi
    const savedUser = quickLoginOrRegister({
      phone: cleanPhone,
      name: cleanName,
      shopName: cleanMarket,
      address: cleanAddress,
      location: location || null,
      type: 'jismoniy'
    });

    localStorage.setItem('qurtop_saved_name', cleanName);
    localStorage.setItem('qurtop_saved_shop', cleanMarket);
    localStorage.setItem('qurtop_saved_address', cleanAddress);
    localStorage.setItem('qurtop_saved_phone', cleanPhone);
    if (location && location.lat && location.lng) {
      localStorage.setItem('qurtop_saved_location', JSON.stringify(location));
    }

    const profile = {
      ...savedUser,
      name: cleanName,
      shopName: cleanMarket,
      address: cleanAddress,
      location: location || savedUser?.location || null,
      phone: cleanPhone,
      role: 'client',
      lastLogin: new Date().toISOString()
    };

    onSaveProfile(profile);
    setSuccess("✅ Tizimga muvaffaqiyatli kirdingiz!");
    setShowTopBanner(false);
    onClose();
  };

  // ─── ADMIN VA DILLER KIRISH (Backend Token orqali) ───────────────
  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    clearErrors();
    const cleanLogin = adminLoginInput.trim();
    const cleanPass = adminPasswordInput.trim();

    if (!cleanLogin) {
      setError("Iltimos, Loginni kiriting!");
      return;
    }
    if (!cleanPass) {
      setError("Iltimos, Parolni kiriting!");
      return;
    }

    const authResult = await loginStaff(cleanLogin, cleanPass);
    if (authResult.ok) {
      sessionStorage.setItem('qurtop_admin_auth', '1');
      localStorage.setItem('qurtop_admin_auth', '1');
      sessionStorage.setItem('qurtop_user_role', authResult.role);
      sessionStorage.setItem('qurtop_user_info', JSON.stringify(authResult.user));

      const staffProfile = {
        id: authResult.user.id || authResult.role,
        name: authResult.user.name,
        phone: authResult.user.phone || cleanLogin,
        shopName: authResult.role === 'admin' ? 'OFTOB QURT Boshqaruv (Admin)' : `Xodim: ${authResult.user.role || 'Diller'}`,
        role: authResult.role,
        workerData: authResult.role === 'worker' ? authResult.user : null,
        avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanLogin}`,
        lastLogin: new Date().toISOString()
      };

      onSaveProfile(staffProfile);
      setSuccess("✅ Muvaffaqiyatli kirdingiz!");
      if (onAdminLogin) {
        onAdminLogin(authResult.user);
      }
      onClose();
    } else {
      setError("❌ Login yoki parol noto'g'ri! Ushbu bo'lim faqat Admin va Dillerlar uchun.");
    }
  };

  return (
    <>
      {/* ── 🔔 TEPADAN CHIQUVCHI MAXSUS TASDIQLASH KODI BANNERI ── */}
      {showTopBanner && generatedCode && (
        <div
          style={{
            position: 'fixed',
            top: '16px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10000000,
            width: '92%',
            maxWidth: '460px',
            background: 'linear-gradient(135deg, #091e3a 0%, #032b43 50%, #064e3b 100%)',
            border: '2px solid #38bdf8',
            borderRadius: '16px',
            boxShadow: '0 15px 40px rgba(0, 0, 0, 0.9), 0 0 25px rgba(56, 189, 248, 0.4)',
            padding: '14px 16px',
            color: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            animation: 'slideDownBanner 0.35s cubic-bezier(0.16, 1, 0.3, 1)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: '#0284c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px',
              boxShadow: '0 4px 12px rgba(2, 132, 199, 0.5)',
              flexShrink: 0
            }}>
              📩
            </div>
            <div>
              <div style={{ fontSize: '11px', fontWeight: '800', color: '#7dd3fc', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                🔔 OFTOB QURT Tasdiqlash Kodi
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                <span style={{ fontSize: '12px', color: '#cbd5e1' }}>Kodingiz:</span>
                <span style={{
                  fontSize: '22px',
                  fontWeight: '900',
                  color: '#fef08a',
                  letterSpacing: '3px',
                  background: 'rgba(0,0,0,0.4)',
                  padding: '2px 10px',
                  borderRadius: '8px',
                  border: '1px dashed #facc15'
                }}>
                  {generatedCode}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => {
                setEnteredCode(generatedCode);
                if (codeInputRef.current) codeInputRef.current.focus();
              }}
              style={{
                background: '#10b981',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '7px 12px',
                fontSize: '11px',
                fontWeight: '800',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              ✍️ Kiritish
            </button>
            <button
              type="button"
              onClick={() => setShowTopBanner(false)}
              style={{
                background: 'rgba(255,255,255,0.1)',
                color: '#94a3b8',
                border: 'none',
                borderRadius: '8px',
                padding: '6px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <IconClose size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ── ASOSIY MODAL FORMASI ── */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: isMandatory ? '#020617' : 'rgba(2, 6, 23, 0.92)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          zIndex: 999999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px 10px',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch'
        }}
        onClick={isMandatory ? undefined : onClose}
      >
        <div
          style={{
            background: '#0f172a',
            border: '1.5px solid #1e293b',
            borderRadius: '22px',
          width: '100%',
          maxWidth: '460px',
          maxHeight: '92dvh',
          margin: 'auto',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px rgba(0,0,0,0.9)',
          color: '#f8fafc',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch'
          }}
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div style={{
            padding: '16px 20px',
            borderBottom: '1px solid #1e293b',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#090d16',
            flexShrink: 0
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '24px' }}>
                {tab === 'client_login' && '🔑'}
                {tab === 'admin' && '🔐'}
                {tab === 'profile' && '👤'}
              </span>
              <div>
                <div style={{ fontWeight: '800', fontSize: '16px', color: '#f8fafc' }}>
                  {tab === 'client_login' && "Do'konchi Kirish"}
                  {tab === 'admin' && 'Admin & Diller Kirish'}
                  {tab === 'profile' && 'Mening Profilim'}
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '1px' }}>
                  OFTOB QURT Ulgurji Savdo Platformasi
                </div>
              </div>
            </div>

            {!isMandatory && (
              <button
                type="button"
                onClick={onClose}
                style={{
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  cursor: 'pointer',
                  padding: '6px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '12px',
                  fontWeight: '600'
                }}
                title="Yopish"
              >
                <IconClose size={18} /> Yopish
              </button>
            )}
          </div>

          {/* Faqat 2 ta TAB: 1) Do'konchi Kirish, 2) Admin & Diller */}
          {tab !== 'profile' && (
            <div style={{
              display: 'flex',
              borderBottom: '1px solid #1e293b',
              background: '#090d16',
              flexShrink: 0
            }}>
              <button
                type="button"
                onClick={() => {
                  setTab('client_login');
                  clearErrors();
                }}
                style={{
                  flex: 1,
                  padding: '13px 8px',
                  background: tab === 'client_login' ? '#1e293b' : 'transparent',
                  color: tab === 'client_login' ? '#38bdf8' : '#64748b',
                  border: 'none',
                  borderBottom: tab === 'client_login' ? '2.5px solid #38bdf8' : '2.5px solid transparent',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: tab === 'client_login' ? '800' : '600',
                  transition: 'all 0.15s'
                }}
              >
                🔑 Do'konchi Kirish
              </button>

              <button
                type="button"
                onClick={() => {
                  setTab('admin');
                  clearErrors();
                }}
                style={{
                  flex: 1,
                  padding: '13px 8px',
                  background: tab === 'admin' ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
                  color: tab === 'admin' ? '#fbbf24' : '#64748b',
                  border: 'none',
                  borderBottom: tab === 'admin' ? '2.5px solid #fbbf24' : '2.5px solid transparent',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: tab === 'admin' ? '800' : '600',
                  transition: 'all 0.15s'
                }}
              >
                🔐 Admin & Diller
              </button>
            </div>
          )}

          {/* Body */}
          <div style={{
            padding: '18px 18px',
            width: '100%',
            boxSizing: 'border-box'
          }}>
            {/* Xato / Muvaffaqiyat xabari */}
            {error && (
              <div style={{
                background: '#450a0a', color: '#fca5a5',
                padding: '10px 14px', borderRadius: '10px',
                fontSize: '13px', marginBottom: '16px',
                border: '1px solid #ef444460'
              }}>⚠️ {error}</div>
            )}
            {success && (
              <div style={{
                background: '#052e16', color: '#6ee7b7',
                padding: '10px 14px', borderRadius: '10px',
                fontSize: '13px', marginBottom: '16px',
                border: '1px solid #10b98160'
              }}>{success}</div>
            )}

            {/* ── 1. DO'KONCHI KIRISH FORMASI (Ism, Market, Manzil, Kod) ── */}
            {tab === 'client_login' && (
              <form onSubmit={handleClientSubmit} style={formStyle}>
                {/* Ism va Familiya */}
                <div>
                  <label style={labelStyle}>
                    Ism va Familiyangiz <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="Masalan: Alisher Vohidov"
                    style={{ ...inputStyle, borderColor: '#38bdf850' }}
                    required
                  />
                </div>

                {/* Do'kon / Market Nomi */}
                <div>
                  <label style={labelStyle}>
                    Do'kon / Market Nomi <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={marketName}
                    onChange={e => setMarketName(e.target.value)}
                    placeholder="Masalan: Baraka Oziq-ovqat Marketi"
                    style={inputStyle}
                    required
                  />
                </div>

                {/* Manzil */}
                <div>
                  <label style={labelStyle}>
                    Do'kon Manzili (Shahar, tuman, mo'ljal) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      placeholder="Masalan: Toshkent sh., Chilonzor 9-mavze"
                      style={{ ...inputStyle, paddingRight: '36px' }}
                      required
                    />
                    <IconMapPin size={17} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#ef4444' }} />
                  </div>
                </div>

                {/* Telefon Raqami */}
                <div>
                  <label style={labelStyle}>
                    Telefon Raqamingiz <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="tel"
                      value={phone}
                      onChange={e => handlePhoneChange(e.target.value)}
                      placeholder="+998 90 123 45 67"
                      style={{ ...inputStyle, paddingRight: '40px', fontWeight: '700' }}
                      required
                    />
                    <IconPhone size={18} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#38bdf8' }} />
                  </div>
                </div>

                {/* ── TASDIQLASH KODI JOYI (KOD JOYI) ── */}
                <div style={{
                  background: 'linear-gradient(145deg, #091a2f 0%, #0f172a 100%)',
                  padding: '14px',
                  borderRadius: '14px',
                  border: generatedCode ? '1.5px solid #10b981' : '1px dashed #334155',
                  marginTop: '4px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ ...labelStyle, margin: 0, color: generatedCode ? '#6ee7b7' : '#94a3b8' }}>
                      🔑 Tasdiqlash Kodi <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <button
                      type="button"
                      onClick={triggerSendCode}
                      style={{
                        background: '#1e293b',
                        color: '#38bdf8',
                        border: '1px solid #38bdf840',
                        borderRadius: '6px',
                        padding: '4px 10px',
                        fontSize: '11px',
                        fontWeight: '700',
                        cursor: 'pointer'
                      }}
                    >
                      {generatedCode ? "🔄 Kodni qayta olish" : "📩 Kodni Olish"}
                    </button>
                  </div>

                  <input
                    ref={codeInputRef}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={enteredCode}
                    onChange={e => setEnteredCode(e.target.value)}
                    placeholder={generatedCode ? "Tepada chiqqan kodni kiriting..." : "Oldin 'Kirish' tugmasini bosing..."}
                    style={{
                      ...inputStyle,
                      fontSize: '18px',
                      fontWeight: '900',
                      letterSpacing: '4px',
                      textAlign: 'center',
                      borderColor: generatedCode ? '#10b981' : '#334155',
                      background: '#020617'
                    }}
                  />
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px', textAlign: 'center' }}>
                    {generatedCode
                      ? "👆 Tepadan kelgan 4 xonali kodni kiriting va Kirishni bosing!"
                      : "'Kirish' tugmasini bosishingiz bilan ekranning tepasidan kod chiqadi"}
                  </div>
                </div>

                {/* KIRISH TUGMASI */}
                <button
                  type="submit"
                  style={{
                    ...btnPrimaryStyle,
                    background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                    boxShadow: '0 4px 15px rgba(2, 132, 199, 0.4)',
                    padding: '14px',
                    fontSize: '15px'
                  }}
                >
                  🚀 Kirish (Do'konga O'tish)
                </button>
              </form>
            )}

            {/* ── 2. ADMIN VA DILLER KIRISH (Oldingidek Login va Parol) ── */}
            {tab === 'admin' && (
              <form onSubmit={handleAdminSubmit} style={formStyle}>
                <div style={{
                  background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(217, 119, 6, 0.08) 100%)',
                  border: '1.5px solid #f59e0b80',
                  color: '#fde68a',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  lineHeight: '1.4'
                }}>
                  🔐 <strong>Boshqaruv Tizimi:</strong> Ushbu bo'lim faqat Bosh Admin va rasmiy Dillerlar uchun.
                </div>

                <div>
                  <label style={labelStyle}>
                    Admin yoki Diller Logini <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={adminLoginInput}
                    onChange={e => setAdminLoginInput(e.target.value)}
                    placeholder="Login"
                    style={{ ...inputStyle, borderColor: '#f59e0b60' }}
                    required
                    autoFocus
                    autoComplete="username"
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Maxsus Parol <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showAdminPass ? 'text' : 'password'}
                      value={adminPasswordInput}
                      onChange={e => setAdminPasswordInput(e.target.value)}
                      placeholder="Parolni kiriting..."
                      style={{ ...inputStyle, paddingRight: '44px', borderColor: '#f59e0b60' }}
                      required
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPass(!showAdminPass)}
                      style={{
                        position: 'absolute', right: '12px', top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none', border: 'none',
                        cursor: 'pointer', fontSize: '16px', lineHeight: 1
                      }}
                    >
                      {showAdminPass ? '🙈' : '👁️'}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  style={{
                    ...btnPrimaryStyle,
                    background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                    color: '#000',
                    fontWeight: '900',
                    boxShadow: '0 4px 15px rgba(245, 158, 11, 0.4)'
                  }}
                >
                  🔐 Boshqaruv Paneliga Kirish
                </button>
              </form>
            )}

            {/* ── 3. PROFIL KO'RISH (Foydalanuvchi tizimga kirgan bo'lsa) ── */}
            {tab === 'profile' && userProfile && (
              <div style={formStyle}>
                <div style={{
                  background: '#1e293b',
                  padding: '16px',
                  borderRadius: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  border: '1px solid #334155'
                }}>
                  <img
                    src={userProfile.avatar || "https://api.dicebear.com/7.x/bottts/svg?seed=qurt"}
                    alt="Avatar"
                    style={{ width: '56px', height: '56px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #38bdf8' }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '16px', fontWeight: '800', color: '#f8fafc' }}>
                      {userProfile.name}
                    </div>
                    {userProfile.phone && (
                      <div style={{ fontSize: '13px', color: '#34d399', fontWeight: '700', marginTop: '2px' }}>
                        📞 {userProfile.phone}
                      </div>
                    )}
                    {userProfile.shopName && (
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                        🏪 {userProfile.shopName}
                      </div>
                    )}
                    {userProfile.address && (
                      <div style={{ fontSize: '11px', color: '#f87171', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        📍 {userProfile.address}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{
                  background: '#090d16',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  border: '1px solid #1e293b',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '12px'
                }}>
                  <span style={{ color: '#94a3b8' }}>Hisob holati:</span>
                  <span style={{ color: '#34d399', fontWeight: '700' }}>✅ Faol (Tasdiqlangan)</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                  <button
                    type="button"
                    onClick={onClose}
                    style={{
                      ...btnPrimaryStyle,
                      background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    🛒 Xaridni Davom Ettirish
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onSwitchAccount();
                      setTab('client_login');
                      setGeneratedCode('');
                      setEnteredCode('');
                      setShowTopBanner(false);
                    }}
                    style={{
                      ...btnSecondaryStyle,
                      background: '#450a0a',
                      color: '#fca5a5',
                      border: '1px solid #ef444450',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    🚪 Hisobdan Chiqish / Boshqa Hisob
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Uslublar ────────────────────────────────────────────────────────────────
const formStyle = {
  display: 'flex', flexDirection: 'column', gap: '14px'
};

const labelStyle = {
  display: 'block', fontSize: '12px', color: '#94a3b8',
  marginBottom: '6px', fontWeight: '600'
};

const inputStyle = {
  width: '100%', padding: '12px 14px', background: '#020617',
  border: '1px solid #334155', borderRadius: '10px', color: '#f8fafc',
  fontSize: '14px', outline: 'none', boxSizing: 'border-box'
};

const btnPrimaryStyle = {
  width: '100%', padding: '12px', border: 'none', borderRadius: '12px',
  color: '#fff', fontSize: '14px', fontWeight: '800', cursor: 'pointer',
  transition: 'all 0.15s'
};

const btnSecondaryStyle = {
  width: '100%', padding: '11px', borderRadius: '12px',
  fontSize: '13px', fontWeight: '700', cursor: 'pointer',
  transition: 'all 0.15s'
};
