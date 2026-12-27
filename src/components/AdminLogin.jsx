import React, { useState } from 'react';
import { loginStaff } from '../utils/storage';

export default function AdminLogin({ onSuccess }) {
  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const authResult = await loginStaff(loginInput, password);

    if (authResult.ok) {
      sessionStorage.setItem('qurtop_admin_auth', '1');
      localStorage.setItem('qurtop_admin_auth', '1');
      sessionStorage.setItem('qurtop_user_role', authResult.role);
      sessionStorage.setItem('qurtop_user_info', JSON.stringify(authResult.user));

      if (onSuccess) {
        onSuccess(authResult.user);
      }
    } else {
      setError(authResult.error || "❌ Login yoki parol noto'g'ri! Qayta urinib ko'ring.");
      setPassword('');
    }
    setLoading(false);
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.card}>
        {/* Logo / Sarlavha */}
        <div style={styles.logoWrap}>
          <img
            src="/icon-192.png"
            alt="Oftob Qurt"
            style={{ width: '76px', height: '76px', borderRadius: '18px', marginBottom: '12px', boxShadow: '0 8px 20px rgba(12,29,47,0.35)' }}
          />
          <h1 style={styles.brand}>OFTOB QURT</h1>
          <p style={styles.subtitle}>Diller Boshqaruv Paneli</p>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          {/* Login */}
          <div>
            <label style={styles.label}>Admin Login</label>
            <input
              type="text"
              value={loginInput}
              onChange={(e) => setLoginInput(e.target.value)}
              placeholder="Loginni kiriting..."
              style={styles.input}
              autoFocus
              required
              autoComplete="username"
            />
          </div>

          {/* Parol */}
          <div>
            <label style={styles.label}>Parol</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Parolni kiriting..."
                style={{ ...styles.input, paddingRight: '44px' }}
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                style={{
                  position: 'absolute', right: '12px', top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none', border: 'none',
                  cursor: 'pointer', fontSize: '18px', lineHeight: 1
                }}
              >
                {showPass ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {error && (
            <div style={styles.errorBox}>{error}</div>
          )}

          <button
            type="submit"
            style={{
              ...styles.btn,
              opacity: loading ? 0.7 : 1,
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
            disabled={loading}
          >
            {loading ? '⏳ Tekshirilmoqda...' : '🔓 Kirish'}
          </button>
        </form>

        <p style={styles.hint}>
          Faqat ruxsat etilgan diller vakillari uchun
        </p>
      </div>
    </div>
  );
}

const styles = {
  overlay: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    fontFamily: "'Segoe UI', system-ui, sans-serif"
  },
  card: {
    background: '#fff',
    borderRadius: '20px',
    padding: '48px 40px',
    width: '100%',
    maxWidth: '420px',
    boxShadow: '0 25px 60px rgba(0,0,0,0.4)',
    textAlign: 'center'
  },
  logoWrap: { marginBottom: '32px' },
  logoCircle: { fontSize: '48px', marginBottom: '12px' },
  brand: {
    fontSize: '28px', fontWeight: '800',
    color: '#1a1a2e', margin: '0 0 6px 0',
    letterSpacing: '3px'
  },
  subtitle: { fontSize: '14px', color: '#64748b', margin: 0, fontWeight: '500' },
  form: {
    display: 'flex', flexDirection: 'column',
    gap: '16px', textAlign: 'left'
  },
  label: {
    fontSize: '14px', fontWeight: '600',
    color: '#374151', display: 'block', marginBottom: '6px'
  },
  input: {
    width: '100%', padding: '14px 16px',
    border: '2px solid #e5e7eb',
    borderRadius: '10px', fontSize: '15px',
    outline: 'none', boxSizing: 'border-box', color: '#111'
  },
  errorBox: {
    background: '#fef2f2', border: '1px solid #fecaca',
    color: '#dc2626', padding: '12px 16px',
    borderRadius: '10px', fontSize: '14px', fontWeight: '500'
  },
  btn: {
    background: 'linear-gradient(135deg, #1a1a2e, #0f3460)',
    color: '#fff', border: 'none',
    borderRadius: '10px', padding: '15px',
    fontSize: '16px', fontWeight: '700',
    letterSpacing: '0.5px', marginTop: '4px'
  },
  hint: {
    fontSize: '12px', color: '#9ca3af',
    marginTop: '24px', marginBottom: 0
  }
};
