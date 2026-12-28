import React, { useState, useEffect } from 'react';
import { IconPlus, IconTrash, IconClose, IconPhone } from './Icons';
import { generateWorkerLogin } from '../utils/storage';

export default function AdminWorkersTab({ workers, onAddWorker, onDeleteWorker }) {
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (isModalOpen) {
      document.body.classList.add('modal-open');
      return () => document.body.classList.remove('modal-open');
    }
  }, [isModalOpen]);

  // Yangi kuryer formasi
  const [newWorker, setNewWorker] = useState({
    name: '',
    role: 'Kuryer / Yetkazuvchi',
    phone: '+998 ',
    region: 'Toshkent shahri',
    vehicle: 'Kuryer transporti',
    password: ''
  });

  const filtered = workers.filter(w => {
    const q = search.toLowerCase();
    return !q ||
      w.name?.toLowerCase().includes(q) ||
      w.role?.toLowerCase().includes(q) ||
      w.phone?.includes(q) ||
      w.region?.toLowerCase().includes(q);
  });

  const couriersCount = workers.filter(w =>
    w.role?.toLowerCase().includes('kuryer') || w.role?.toLowerCase().includes('yetkaz')
  ).length;

  const handleCreateWorker = (e) => {
    e.preventDefault();
    if (!newWorker.name.trim()) {
      alert("Iltimos, ishchining ism-familiyasini kiriting!");
      return;
    }

    const autoLogin = generateWorkerLogin(newWorker.name);
    const customPassword = (newWorker.password || '').trim();

    const created = {
      id: `w-${Date.now()}`,
      name: newWorker.name.trim(),
      role: newWorker.role,
      phone: newWorker.phone.trim() || '+998 -- --- -- --',
      region: newWorker.region.trim() || "Toshkent shahri",
      vehicle: newWorker.vehicle.trim() || "Xizmat transporti",
      login: autoLogin,
      ...(customPassword ? { password: customPassword } : {}),
      completedCount: 0,
      joinedDate: new Date().toISOString().split('T')[0]
    };

    onAddWorker(created);
    setIsModalOpen(false);
    setNewWorker({
      name: '',
      role: 'Kuryer / Yetkazuvchi',
      phone: '+998 ',
      region: 'Toshkent shahar',
      vehicle: 'Labo',
      password: ''
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', background: '#020617', color: '#f1f5f9' }}>
      {/* ── Top Header va Statistika ── */}
      <div style={{
        padding: '14px 20px',
        background: '#0f172a',
        borderBottom: '1px solid #1e293b',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Jami Dillerlar & Xodimlar</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#38bdf8' }}>{workers.length} nafar</div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Yetkazuvchi Kuryerlar</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#38bdf8' }}>{workers.length} nafar</div>
          </div>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          style={{
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            color: '#fff',
            border: 'none',
            borderRadius: '10px',
            padding: '10px 18px',
            fontSize: '13px',
            fontWeight: '700',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)'
          }}
        >
          <IconPlus size={16} /> + Yangi Kuryer Qo'shish
        </button>
      </div>

      {/* ── Qidiruv paneli ── */}
      <div style={{
        padding: '12px 20px',
        borderBottom: '1px solid #1e293b',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        background: '#0a0f1e'
      }}>
        <div style={{ flex: '1' }}>
          <input
            type="text"
            placeholder="🔍 Xodim ismi, lavozimi, hudud yoki telefon raqami bo'yicha qidiring..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              width: '100%',
              padding: '9px 14px',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none',
              boxSizing: 'border-box'
            }}
          />
        </div>
      </div>

      {/* ── Ishchilar ro'yxati ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
        {workers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
            <span style={{ fontSize: '52px', display: 'block', marginBottom: '14px' }}>🤝</span>
            <p style={{ fontSize: '18px', fontWeight: '800', color: '#f8fafc', marginBottom: '8px' }}>
              Hozircha dillerlar va xodimlar qo'shilmagan
            </p>
            <p style={{ fontSize: '13px', color: '#94a3b8', maxWidth: '420px', margin: '0 auto 20px', lineHeight: '1.5' }}>
              Barcha demo dillerlar to'liq o'chirildi. Yangi diller yoki xodim qo'shish uchun yuqoridagi tugmadan foydalaning.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#fff',
                border: 'none',
                borderRadius: '12px',
                padding: '12px 24px',
                fontSize: '14px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)'
              }}
            >
              <IconPlus size={18} /> + Yangi Diller Qo'shish
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
            <span style={{ fontSize: '48px', display: 'block', marginBottom: '12px' }}>🔍</span>
            <p style={{ fontSize: '16px', fontWeight: '600' }}>Mos keladigan diller topilmadi</p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
            gap: '16px'
          }}>
            {filtered.map(worker => (
              <div
                key={worker.id}
                style={{
                  background: '#0f172a',
                  border: '1px solid #1e293b',
                  borderRadius: '14px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.25)'
                }}
              >
                <div>
                  {/* Worker Top info */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '12px',
                        background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '20px',
                        boxShadow: '0 4px 10px rgba(0,0,0,0.3)'
                      }}>
                        {worker.role?.toLowerCase().includes('kuryer') ? '🚚' :
                          worker.role?.toLowerCase().includes('ombor') ? '📦' :
                          worker.role?.toLowerCase().includes('diller') ? '💼' : '👷'}
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#f8fafc' }}>
                          {worker.name}
                        </h4>
                        <span style={{ fontSize: '12px', color: '#38bdf8', fontWeight: '600' }}>
                          {worker.role}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Ma'lumotlar */}
                  <div style={{ background: '#020617', padding: '12px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                      <IconPhone size={14} style={{ color: '#38bdf8' }} />
                      <a href={`tel:${worker.phone}`} style={{ color: '#38bdf8', textDecoration: 'none', fontWeight: '600' }}>
                        {worker.phone}
                      </a>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#94a3b8' }}>
                      <span>📍</span>
                      <span>{worker.region}</span>
                    </div>

                    {worker.vehicle && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#94a3b8' }}>
                        <span>🚗</span>
                        <span>{worker.vehicle}</span>
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b', marginTop: '4px', paddingTop: '4px', borderTop: '1px solid #1e293b' }}>
                      <span>Bajarilgan: <strong style={{ color: '#10b981' }}>{worker.completedCount || 0} ta</strong></span>
                      <span>Qo'shilgan: {worker.joinedDate || "2026"}</span>
                    </div>

                    {/* 🔐 Ishchi Login & Paroli (Faqat admin ko'radi, ishchi o'zgartira olmaydi) */}
                    <div style={{
                      marginTop: '8px',
                      padding: '8px 10px',
                      background: 'rgba(56, 189, 248, 0.08)',
                      border: '1px dashed #38bdf860',
                      borderRadius: '8px',
                      fontSize: '11px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: '#94a3b8' }}>🔑 Login:</span>
                        <code style={{ color: '#38bdf8', fontWeight: '800', background: '#0f172a', padding: '2px 6px', borderRadius: '4px' }}>
                          {worker.login || generateWorkerLogin(worker.name)}
                        </code>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: '#94a3b8' }}>🔒 Parol:</span>
                        <code style={{ color: '#fbbf24', fontWeight: '800', background: '#0f172a', padding: '2px 6px', borderRadius: '4px' }}>
                          {worker.password ? 'Maxsus parol' : 'Standart parol'}
                        </code>
                      </div>
                      <div style={{ fontSize: '9px', color: '#64748b', textAlign: 'center', marginTop: '2px' }}>
                        Ishchiga bering. U faqat zakaz oladi va uradi.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions: Faqat O'chirish va Qo'ng'iroq */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #1e293b', paddingTop: '10px' }}>
                  <a
                    href={`tel:${worker.phone}`}
                    style={{
                      background: '#1e3a5f',
                      color: '#60a5fa',
                      border: '1px solid #60a5fa40',
                      borderRadius: '8px',
                      padding: '6px 12px',
                      fontSize: '12px',
                      fontWeight: '600',
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <IconPhone size={13} /> Bog'lanish
                  </a>

                  <button
                    onClick={() => {
                      if (window.confirm(`"${worker.name}" ishchilar safidan butunlay o'chirilsinmi?`)) {
                        onDeleteWorker(worker.id);
                      }
                    }}
                    style={{
                      background: '#450a0a',
                      color: '#fca5a5',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '6px 12px',
                      fontSize: '12px',
                      fontWeight: '600',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <IconTrash size={13} /> O'chirish
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Yangi Ishchi Qo'shish Modali ── */}
      {isModalOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.8)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div style={{
            background: '#0f172a',
            border: '1px solid #334155',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '480px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 25px 60px rgba(0,0,0,0.8)',
            overflow: 'hidden'
          }}>
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid #1e293b',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '800', color: '#f8fafc' }}>
                🚚 Yangi Kuryer Qo'shish
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <IconClose size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateWorker} style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '5px', fontWeight: '600' }}>
                  Kuryer Ism-Familiyasi *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Masalan: Sardor Aliyev"
                  value={newWorker.name}
                  onChange={e => setNewWorker({ ...newWorker, name: e.target.value })}
                  style={inputStyle}
                  autoFocus
                />
              </div>

              {/* Faqat Kuryer lavozimi */}
              <div style={{
                background: '#020617',
                border: '1px solid #1e293b',
                borderRadius: '10px',
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '13px',
                color: '#38bdf8',
                fontWeight: '700'
              }}>
                <span>🚚</span>
                <span>Lavozimi: Kuryer / Yetkazuvchi</span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '5px', fontWeight: '600' }}>
                  Telefon Raqami *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+998 90 123 45 67"
                  value={newWorker.phone}
                  onChange={e => setNewWorker({ ...newWorker, phone: e.target.value })}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '5px', fontWeight: '600' }}>
                  Xizmat Ko'rsatish Hududi / Yo'nalishi
                </label>
                <input
                  type="text"
                  placeholder="Masalan: Toshkent sh. (Chilonzor, Uchtepa)"
                  value={newWorker.region}
                  onChange={e => setNewWorker({ ...newWorker, region: e.target.value })}
                  style={inputStyle}
                />
              </div>

              {/* 🔑 Avtomatik login va parol ko'rinishi */}
              <div style={{
                background: '#020617',
                border: '1px solid #1e3a5f',
                borderRadius: '10px',
                padding: '12px',
                fontSize: '12px'
              }}>
                <div style={{ fontWeight: '700', color: '#38bdf8', marginBottom: '6px' }}>
                  ✨ Yangi Ishchi uchun Avtomatik Hisob:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#94a3b8' }}>Login:</span>
                    <strong style={{ color: '#f8fafc' }}>{generateWorkerLogin(newWorker.name || 'ishchi')}</strong>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', color: '#94a3b8', marginBottom: '4px' }}>
                      Ishchi Paroli (ixtiyoriy — bo'sh qoldirilsa server standarti ishlaydi):
                    </label>
                    <input
                      type="text"
                      placeholder="Masalan: diller_2026"
                      value={newWorker.password || ''}
                      onChange={e => setNewWorker({ ...newWorker, password: e.target.value })}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                  ⚠️ Ishchi faqat zakaz oladi va zakaz uradi, admin sozlamalarini ko'ra olmaydi.
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  style={{
                    background: '#1e293b',
                    color: '#94a3b8',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '10px 18px',
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  Bekor Qilish
                </button>
                <button
                  type="submit"
                  style={{
                    background: '#10b981',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '10px 22px',
                    fontSize: '13px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  Ishchini Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inputStyle = {
  width: '100%',
  padding: '9px 12px',
  background: '#1e293b',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#f8fafc',
  fontSize: '13px',
  outline: 'none',
  boxSizing: 'border-box'
};
