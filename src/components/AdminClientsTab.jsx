import React, { useState, useEffect, useMemo } from 'react';
import { formatMoney, registerClientOnServer } from '../utils/storage';
import { calculateDistanceKm, formatDistanceKm, getYandexRouteUrl, getGoogleRouteUrl, getCurrentGpsPosition } from '../utils/geo';
import LocationPicker from './LocationPicker';

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length > 9 ? digits.slice(-9) : digits;
}

export default function AdminClientsTab({ users = [], orders = [], onUserSaved }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClientKey, setSelectedClientKey] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Yangi mijoz qo'shish formasi
  const [newName, setNewName] = useState('');
  const [newShopName, setNewShopName] = useState('');
  const [newPhone, setNewPhone] = useState('+998 ');
  const [newAddress, setNewAddress] = useState('');
  const [newLocation, setNewLocation] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [driverLocation, setDriverLocation] = useState(null);

  useEffect(() => {
    getCurrentGpsPosition().then((pos) => {
      if (pos) setDriverLocation(pos);
    });
  }, []);

  useEffect(() => {
    if (selectedClientKey || showAddModal) {
      document.body.classList.add('modal-open');
      return () => document.body.classList.remove('modal-open');
    }
  }, [selectedClientKey, showAddModal]);

  // Saved users + orders birlashtirilib har bir mijoz bo'yicha to'liq statistika hisoblanadi
  const clientsList = useMemo(() => {
    const map = new Map();

    // 1. Avval Supabase'dagi saqlangan mijozlarni kiritamiz
    for (const u of users) {
      const key = normalizePhone(u.phone) || u.id || `${u.name}-${u.shopName}`;
      if (!key) continue;
      map.set(key, {
        key,
        id: u.id,
        name: u.name || 'Mijoz',
        shopName: u.shopName || "Do'kon",
        phone: u.phone || '',
        address: u.address || '',
        location: u.location || null,
        createdAt: u.createdAt || null,
        orders: [],
      });
    }

    // 2. Buyurtmalarni mijozlarga biriktiramiz (agar hali usersda bo'lmasa, buyurtmadan qo'shamiz)
    for (const o of orders) {
      const key = normalizePhone(o.phone) || o.contactPerson || o.shopName;
      if (!key) continue;

      if (!map.has(key)) {
        map.set(key, {
          key,
          id: `order-client-${key}`,
          name: o.contactPerson || 'Mijoz',
          shopName: o.shopName || "Do'kon",
          phone: o.phone || '',
          address: o.address || '',
          location: o.location || null,
          createdAt: o.createdAt || null,
          orders: [],
        });
      }

      const client = map.get(key);
      client.orders.push(o);
      if (!client.address && o.address) client.address = o.address;
      if (!client.location && o.location?.lat && o.location?.lng) client.location = o.location;
      if ((!client.name || client.name === 'Mijoz') && o.contactPerson) client.name = o.contactPerson;
      if ((!client.shopName || client.shopName === "Do'kon") && o.shopName) client.shopName = o.shopName;
    }

    // 3. Har bir mijoz uchun jami savdo, to'langan, qarz va mahsulotlarni hisoblaymiz
    const list = Array.from(map.values()).map((c) => {
      const activeOrders = c.orders.filter((o) => o.status !== 'bekor_qilingan');
      const totalSum = activeOrders.reduce((s, o) => s + (Number(o.totalSum) || 0), 0);
      const paidAmount = activeOrders.reduce((s, o) => s + (Number(o.paidAmount) || 0), 0);
      const debtAmount = activeOrders.reduce(
        (s, o) => s + Math.max(0, (Number(o.totalSum) || 0) - (Number(o.paidAmount) || 0)),
        0
      );

      let totalUnits = 0;
      const productMap = new Map();
      for (const o of activeOrders) {
        for (const item of o.items || []) {
          const qty = Number(item.quantity) || 0;
          totalUnits += qty;
          const pKey = `${item.name || 'Mahsulot'}__${item.unit || ''}`;
          const prev = productMap.get(pKey) || {
            name: item.name || 'Mahsulot',
            unit: item.unit || 'dona',
            formatLabel: item.formatLabel || '',
            quantity: 0,
            sum: 0,
          };
          prev.quantity += qty;
          prev.sum += Number(item.sum) || (qty * (Number(item.price) || 0));
          productMap.set(pKey, prev);
        }
      }

      return {
        ...c,
        activeOrderCount: activeOrders.length,
        totalOrderCount: c.orders.length,
        totalSum,
        paidAmount,
        debtAmount,
        totalUnits,
        purchasedProducts: Array.from(productMap.values()),
      };
    });

    // Qarzli va ko'p buyurtmali mijozlarni yuqoriga chiqaramiz
    list.sort((a, b) => b.debtAmount - a.debtAmount || b.totalSum - a.totalSum);
    return list;
  }, [users, orders]);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clientsList;
    return clientsList.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.shopName || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q)
    );
  }, [clientsList, searchQuery]);

  const selectedClient = useMemo(
    () => clientsList.find((c) => c.key === selectedClientKey) || null,
    [clientsList, selectedClientKey]
  );

  const handleSaveNewClient = async (e) => {
    e.preventDefault();
    setFormError('');
    const digits = newPhone.replace(/\D/g, '');
    if (!newName.trim()) {
      setFormError('Ism va familiyani kiriting');
      return;
    }
    if (!newShopName.trim()) {
      setFormError("Do'kon nomini kiriting");
      return;
    }
    if (digits.length < 9) {
      setFormError("Telefon raqamini to'liq kiriting");
      return;
    }

    setSaving(true);
    const res = await registerClientOnServer({
      name: newName.trim(),
      shopName: newShopName.trim(),
      phone: newPhone.trim(),
      address: newAddress.trim(),
      location: newLocation || null,
    });
    setSaving(false);

    if (res?.ok && res.user) {
      if (onUserSaved) onUserSaved(res.user);
      setNewName('');
      setNewShopName('');
      setNewPhone('+998 ');
      setNewAddress('');
      setNewLocation(null);
      setShowAddModal(false);
    } else {
      setFormError(res?.error || "Saqlashda xatolik yuz berdi");
    }
  };

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '14px', maxWidth: '1200px', width: '100%', margin: '0 auto' }}>
      {/* Tepada sarlavha va Yangi mijoz tugmasi */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '10px',
        marginBottom: '14px',
      }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#f8fafc' }}>
            👥 Mijozlar Bazasi ({clientsList.length})
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            Ro'yxatdan o'tgan mijozlar, qo'lda yozilgan manzil, GPS lokatsiya, olgan mahsuloti va qarzdorligi
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          style={{
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            color: '#fff',
            border: 'none',
            borderRadius: '10px',
            padding: '10px 14px',
            fontSize: '13px',
            fontWeight: '800',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <span>+</span>
          <span>Yangi Mijoz Qo'shish</span>
        </button>
      </div>

      {/* Qidiruv */}
      <div style={{ marginBottom: '14px' }}>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="🔍 Ism, do'kon nomi, telefon yoki manzil bo'yicha qidirish..."
          style={{
            width: '100%',
            padding: '11px 14px',
            borderRadius: '10px',
            border: '1px solid #334155',
            background: '#0f172a',
            color: '#f8fafc',
            fontSize: '14px',
            boxSizing: 'border-box',
          }}
        />
      </div>

      {/* Mijozlar ro'yxati */}
      {filteredClients.length === 0 ? (
        <div style={{
          background: '#0f172a',
          border: '1px dashed #334155',
          borderRadius: '14px',
          padding: '32px 16px',
          textAlign: 'center',
          color: '#94a3b8',
        }}>
          Mijozlar topilmadi
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
          gap: '12px',
        }}>
          {filteredClients.map((client) => {
            const hasGps = Boolean(client.location?.lat && client.location?.lng);
            return (
              <div
                key={client.key}
                onClick={() => setSelectedClientKey(client.key)}
                style={{
                  background: '#0f172a',
                  border: client.debtAmount > 0 ? '1px solid #7f1d1d' : '1px solid #1e293b',
                  borderRadius: '14px',
                  padding: '14px',
                  cursor: 'pointer',
                  transition: 'transform 0.15s, border-color 0.15s',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: '800', color: '#f8fafc' }}>
                      {client.shopName}
                    </div>
                    <div style={{ fontSize: '13px', color: '#38bdf8', fontWeight: '600' }}>
                      👤 {client.name}
                    </div>
                  </div>
                  <span style={{
                    fontSize: '11px',
                    fontWeight: '700',
                    padding: '3px 8px',
                    borderRadius: '99px',
                    background: hasGps ? 'rgba(16, 185, 129, 0.15)' : 'rgba(100, 116, 139, 0.2)',
                    color: hasGps ? '#34d399' : '#94a3b8',
                    whiteSpace: 'nowrap',
                  }}>
                    {hasGps ? '📍 GPS bor' : 'GPS yo\'q'}
                  </span>
                </div>

                <div style={{ fontSize: '12px', color: '#cbd5e1' }}>
                  📞 {client.phone || "Raqam yo'q"}
                </div>
                {client.address && (
                  <div style={{ fontSize: '12px', color: '#94a3b8', lineHeight: '1.35' }}>
                    🏠 {client.address}
                  </div>
                )}

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 1fr',
                  gap: '6px',
                  marginTop: '4px',
                  paddingTop: '8px',
                  borderTop: '1px solid #1e293b',
                  fontSize: '11px',
                }}>
                  <div>
                    <div style={{ color: '#64748b' }}>Olgani</div>
                    <div style={{ fontWeight: '700', color: '#f8fafc' }}>{client.activeOrderCount} zakaz</div>
                  </div>
                  <div>
                    <div style={{ color: '#64748b' }}>To'lagan</div>
                    <div style={{ fontWeight: '700', color: '#34d399' }}>{formatMoney(client.paidAmount)}</div>
                  </div>
                  <div>
                    <div style={{ color: '#64748b' }}>Qarzi</div>
                    <div style={{ fontWeight: '800', color: client.debtAmount > 0 ? '#f87171' : '#94a3b8' }}>
                      {formatMoney(client.debtAmount)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── MIJOZ TAFSILOTLARI MODALI ─── */}
      {selectedClient && (
        <div
          onClick={() => setSelectedClientKey(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.82)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '12px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '640px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '18px',
              color: '#f8fafc',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '14px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '800' }}>{selectedClient.shopName}</h3>
                <div style={{ fontSize: '14px', color: '#38bdf8', fontWeight: '600', marginTop: '2px' }}>
                  👤 {selectedClient.name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedClientKey(null)}
                style={{
                  background: '#1e293b',
                  color: '#cbd5e1',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  cursor: 'pointer',
                  fontWeight: '700',
                }}
              >
                ✕ Yopish
              </button>
            </div>

            {/* Aloqa va manzil */}
            <div style={{
              background: '#1e293b',
              borderRadius: '12px',
              padding: '12px',
              marginBottom: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              fontSize: '13px',
            }}>
              <div>
                📞 Telefon:{' '}
                {selectedClient.phone ? (
                  <a href={`tel:${selectedClient.phone}`} style={{ color: '#34d399', fontWeight: '700', textDecoration: 'none' }}>
                    {selectedClient.phone}
                  </a>
                ) : (
                  <span style={{ color: '#94a3b8' }}>Ko'rsatilmagan</span>
                )}
              </div>
              <div>
                🏠 Qo'lda yozilgan manzil:{' '}
                <strong style={{ color: '#f8fafc' }}>{selectedClient.address || "Ko'rsatilmagan"}</strong>
              </div>

              {selectedClient.location?.lat && selectedClient.location?.lng ? (
                <div style={{ marginTop: '4px' }}>
                  <div style={{ fontSize: '12px', color: '#34d399', marginBottom: '6px', fontWeight: '700', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                    <span>📍 GPS Koordinata: {Number(selectedClient.location.lat).toFixed(5)}, {Number(selectedClient.location.lng).toFixed(5)}</span>
                    {driverLocation && (
                      <span style={{ color: '#fbbf24' }}>
                        🛣️ Masofa: {formatDistanceKm(calculateDistanceKm(driverLocation.lat, driverLocation.lng, selectedClient.location.lat, selectedClient.location.lng))}
                      </span>
                    )}
                  </div>
                  <div style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid #334155', marginBottom: '8px' }}>
                    <iframe
                      title="Mijoz lokatsiyasi"
                      width="100%"
                      height="170"
                      style={{ border: 0, display: 'block' }}
                      loading="lazy"
                      src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(selectedClient.location.lng) - 0.005}%2C${Number(selectedClient.location.lat) - 0.004}%2C${Number(selectedClient.location.lng) + 0.005}%2C${Number(selectedClient.location.lat) + 0.004}&layer=mapnik&marker=${Number(selectedClient.location.lat)}%2C${Number(selectedClient.location.lng)}`}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <a
                      href={getYandexRouteUrl(selectedClient.location.lat, selectedClient.location.lng, driverLocation?.lat, driverLocation?.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        background: '#eab308',
                        color: '#0f172a',
                        padding: '7px 12px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: '800',
                        textDecoration: 'none',
                      }}
                    >
                      🧭 Yo'nalish (Yandex)
                    </a>
                    <a
                      href={getGoogleRouteUrl(selectedClient.location.lat, selectedClient.location.lng, driverLocation?.lat, driverLocation?.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        background: '#2563eb',
                        color: '#ffffff',
                        padding: '7px 12px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: '800',
                        textDecoration: 'none',
                      }}
                    >
                      🧭 Yo'nalish (Google)
                    </a>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>📍 GPS lokatsiya biriktirilmagan</div>
              )}
            </div>

            {/* Mijoz hisob-kitobi */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: '8px',
              marginBottom: '14px',
            }}>
              <div style={{ background: '#1e293b', padding: '10px', borderRadius: '10px' }}>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>Jami Mahsulot</div>
                <div style={{ fontSize: '15px', fontWeight: '800', color: '#f8fafc' }}>
                  {selectedClient.totalUnits} birlik ({selectedClient.activeOrderCount} zakaz)
                </div>
              </div>
              <div style={{ background: '#1e293b', padding: '10px', borderRadius: '10px' }}>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>Jami Savdo</div>
                <div style={{ fontSize: '15px', fontWeight: '800', color: '#38bdf8' }}>
                  {formatMoney(selectedClient.totalSum)}
                </div>
              </div>
              <div style={{ background: '#1e293b', padding: '10px', borderRadius: '10px' }}>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>To'lagan Puli</div>
                <div style={{ fontSize: '15px', fontWeight: '800', color: '#34d399' }}>
                  {formatMoney(selectedClient.paidAmount)}
                </div>
              </div>
              <div style={{
                background: selectedClient.debtAmount > 0 ? 'rgba(127, 29, 29, 0.35)' : '#1e293b',
                border: selectedClient.debtAmount > 0 ? '1px solid #ef4444' : 'none',
                padding: '10px',
                borderRadius: '10px',
              }}>
                <div style={{ fontSize: '11px', color: '#fca5a5' }}>Qarzi</div>
                <div style={{ fontSize: '15px', fontWeight: '800', color: selectedClient.debtAmount > 0 ? '#f87171' : '#94a3b8' }}>
                  {formatMoney(selectedClient.debtAmount)}
                </div>
              </div>
            </div>

            {/* Olgan mahsulotlari jamlamasi */}
            <div style={{ marginBottom: '14px' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '14px', color: '#e2e8f0' }}>📦 Olgan Mahsulotlari</h4>
              {selectedClient.purchasedProducts.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>Hali faol buyurtma yo'q</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {selectedClient.purchasedProducts.map((p, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: '#1e293b',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        fontSize: '13px',
                      }}
                    >
                      <div>
                        <strong>{p.name}</strong>{' '}
                        <span style={{ color: '#94a3b8', fontSize: '12px' }}>({p.formatLabel || p.unit})</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontWeight: '700', color: '#fbbf24' }}>{p.quantity} {p.unit}</span>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>{formatMoney(p.sum)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Buyurtmalar tarixi */}
            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: '14px', color: '#e2e8f0' }}>
                🧾 Buyurtmalar Tarixi ({selectedClient.orders.length})
              </h4>
              {selectedClient.orders.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#94a3b8' }}>Buyurtmalar mavjud emas</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {selectedClient.orders.map((ord) => {
                    const ordDebt = Math.max(0, (Number(ord.totalSum) || 0) - (Number(ord.paidAmount) || 0));
                    return (
                      <div
                        key={ord.id}
                        style={{
                          background: '#1e293b',
                          borderRadius: '10px',
                          padding: '10px',
                          fontSize: '12px',
                          borderLeft: ord.status === 'bekor_qilingan' ? '3px solid #ef4444' : '3px solid #10b981',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <strong>{ord.id}</strong>
                          <span style={{ color: '#94a3b8' }}>
                            {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString('uz-UZ') : ''}
                          </span>
                        </div>
                        <div style={{ color: '#cbd5e1', marginBottom: '4px' }}>{ord.summaryText}</div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                          <span>Jami: <strong>{formatMoney(ord.totalSum)}</strong></span>
                          <span style={{ color: '#34d399' }}>To'landi: {formatMoney(ord.paidAmount || 0)}</span>
                          {ord.status === 'bekor_qilingan' ? (
                            <span style={{ color: '#f87171', fontWeight: '700' }}>Bekor qilingan</span>
                          ) : ordDebt > 0 ? (
                            <span style={{ color: '#f87171', fontWeight: '700' }}>Qarz: {formatMoney(ordDebt)}</span>
                          ) : (
                            <span style={{ color: '#34d399', fontWeight: '700' }}>To'liq to'langan</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── YANGI MIJOZ QO'SHISH MODALI ─── */}
      {showAddModal && (
        <div
          onClick={() => setShowAddModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.82)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '12px',
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveNewClient}
            style={{
              background: '#0f172a',
              border: '1px solid #334155',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '520px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '18px',
              color: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '800' }}>➕ Yangi Mijoz Qo'shish</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                style={{ background: '#1e293b', color: '#cbd5e1', border: 'none', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            {formError && (
              <div style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#fca5a5', padding: '8px 10px', borderRadius: '8px', fontSize: '12px' }}>
                {formError}
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>Ism va Familiya *</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Masalan: Akmaljon Karimov"
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #334155', background: '#1e293b', color: '#fff', boxSizing: 'border-box' }}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>Do'kon / Market Nomi *</label>
              <input
                type="text"
                value={newShopName}
                onChange={(e) => setNewShopName(e.target.value)}
                placeholder="Masalan: Baraka Market"
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #334155', background: '#1e293b', color: '#fff', boxSizing: 'border-box' }}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>Telefon Raqami *</label>
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+998 90 123 45 67"
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #334155', background: '#1e293b', color: '#fff', boxSizing: 'border-box' }}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>Qo'lda Yozilgan Manzil</label>
              <input
                type="text"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="Andijon sh., Bobur shox ko'chasi"
                style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #334155', background: '#1e293b', color: '#fff', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>📍 GPS Lokatsiya</label>
              <LocationPicker
                location={newLocation}
                onLocationChange={setNewLocation}
                address={newAddress}
                onAddressChange={setNewAddress}
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                padding: '12px',
                fontSize: '14px',
                fontWeight: '800',
                cursor: saving ? 'not-allowed' : 'pointer',
              }}
            >
              {saving ? 'Saqlanmoqda...' : '💾 Mijozni Saqlash'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
