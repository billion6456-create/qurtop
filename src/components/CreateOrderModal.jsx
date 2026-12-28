import React, { useState, useEffect, useMemo } from 'react';
import { IconClose, IconPhone, IconMapPin, IconPlus, IconTrash } from './Icons';
import LocationPicker from './LocationPicker';
import { formatMoney, registerClientOnServer } from '../utils/storage';
import { INITIAL_PRODUCTS } from '../data/qurtData';

export default function CreateOrderModal({
  isOpen,
  onClose,
  products = [],
  workers = [],
  users = [],
  onUserSaved,
  currentRole = 'admin',
  currentUser = null,
  onCreateOrder
}) {
  const productList = (products && products.length > 0) ? products : INITIAL_PRODUCTS;
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientLabel, setSelectedClientLabel] = useState('');
  const [showAddClientBox, setShowAddClientBox] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientShop, setNewClientShop] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('+998 ');
  const [newClientAddress, setNewClientAddress] = useState('');
  const [newClientLocation, setNewClientLocation] = useState(null);
  const [savingNewClient, setSavingNewClient] = useState(false);
  const [newClientError, setNewClientError] = useState('');

  const [shopName, setShopName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [address, setAddress] = useState('');
  const [location, setLocation] = useState(null);
  const [notes, setNotes] = useState('');
  const [paymentChoice, setPaymentChoice] = useState('tolandi'); // 'tolandi' | '50_50' | 'qarz'
  const [assignedWorker, setAssignedWorker] = useState(
    currentRole === 'worker' && currentUser ? (currentUser.name || '') : ''
  );

  // Tanlangan tovarlar: [{ productId, unit, quantity, price, name, img }]
  const [selectedItems, setSelectedItems] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('modal-open');
      return () => document.body.classList.remove('modal-open');
    }
  }, [isOpen]);

  const filteredSavedUsers = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return users.slice(0, 6);
    return users
      .filter((u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.shopName || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.address || '').toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [users, clientSearch]);

  if (!isOpen) return null;

  const handleSelectSavedUser = (u) => {
    setShopName(u.shopName || '');
    setContactPerson(u.name || '');
    setPhone(u.phone || '+998 ');
    setAddress(u.address || '');
    setLocation(u.location || null);
    setSelectedClientLabel(`${u.shopName || "Do'kon"} (${u.name || 'Mijoz'})`);
    setClientSearch('');
    setShowAddClientBox(false);
  };

  const handleSaveInlineClient = async () => {
    setNewClientError('');
    const digits = newClientPhone.replace(/\D/g, '');
    if (!newClientName.trim()) {
      setNewClientError('Ism va familiyani kiriting');
      return;
    }
    if (!newClientShop.trim()) {
      setNewClientError("Do'kon nomini kiriting");
      return;
    }
    if (digits.length < 9) {
      setNewClientError("Telefon raqamini to'liq kiriting");
      return;
    }

    setSavingNewClient(true);
    const res = await registerClientOnServer({
      name: newClientName.trim(),
      shopName: newClientShop.trim(),
      phone: newClientPhone.trim(),
      address: newClientAddress.trim(),
      location: newClientLocation || null,
    });
    setSavingNewClient(false);

    if (res?.ok && res.user) {
      if (onUserSaved) onUserSaved(res.user);
      handleSelectSavedUser(res.user);
      setNewClientName('');
      setNewClientShop('');
      setNewClientPhone('+998 ');
      setNewClientAddress('');
      setNewClientLocation(null);
      setShowAddClientBox(false);
    } else {
      setNewClientError(res?.error || "Mijozni saqlashda xatolik yuz berdi");
    }
  };

  // Mahsulot qo'shish (belgilangan narx chiqmaydi — admin qo'lda kiritadi)
  const handleAddItem = (product, pkg) => {
    const unitType = pkg.type || pkg.unit || 'dona';
    const unitLabel = pkg.label || unitType;

    const existingIndex = selectedItems.findIndex(
      item => item.productId === product.id && item.unit === unitType
    );

    if (existingIndex >= 0) {
      const updated = [...selectedItems];
      updated[existingIndex].quantity += 1;
      setSelectedItems(updated);
    } else {
      setSelectedItems([
        ...selectedItems,
        {
          productId: product.id,
          name: product.name,
          unit: unitType,
          unitLabel: unitLabel,
          price: '',
          quantity: 1,
          img: product.image
        }
      ]);
    }
  };

  // Qo'lda narx kiritish
  const handlePriceChange = (index, val) => {
    const updated = [...selectedItems];
    updated[index].price = val === '' ? '' : Math.max(0, Number(val) || 0);
    setSelectedItems(updated);
  };

  // Miqdorni o'zgartirish
  const handleUpdateQty = (index, delta) => {
    const updated = [...selectedItems];
    const newQty = updated[index].quantity + delta;
    if (newQty <= 0) {
      updated.splice(index, 1);
    } else {
      updated[index].quantity = newQty;
    }
    setSelectedItems(updated);
  };

  const handleRemoveItem = (index) => {
    const updated = [...selectedItems];
    updated.splice(index, 1);
    setSelectedItems(updated);
  };

  // Jami summani hisoblash
  const totalSum = selectedItems.reduce((sum, item) => sum + ((Number(item.price) || 0) * item.quantity), 0);

  // Buyurtmani saqlash
  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    // Admin yoki Diller o'ziga-o'zi buyurtma bera olmasligi tekshiruvi:
    const cleanOrderPhone = phone.replace(/\D/g, '');
    const cleanUserPhone = (currentUser?.phone || '').replace(/\D/g, '');
    const userDisplayName = (currentUser?.name || '').toLowerCase().trim();
    const inputContact = contactPerson.toLowerCase().trim();
    const inputShop = shopName.toLowerCase().trim();

    if (cleanUserPhone && cleanOrderPhone && cleanOrderPhone === cleanUserPhone) {
      setError("❌ Admin va Diller o'ziga-o'zi buyurtma bera olmaydi! Mijoz (do'kon) telefon raqamini kiriting.");
      return;
    }

    if (userDisplayName && (inputContact === userDisplayName || inputShop === userDisplayName)) {
      setError("❌ Admin va Diller o'z nomiga buyurtma bera olmaydi! Xaridor do'kon ma'lumotlarini kiriting.");
      return;
    }

    if (inputShop === 'admin' || inputShop === 'diller' || inputShop === 'ishchi') {
      setError("❌ O'zingiz uchun buyurtma bera olmaysiz! Haqiqiy mijoz do'kon nomini kiriting.");
      return;
    }

    if (!shopName.trim()) {
      setError("Do'kon yoki savdo nuqtasi nomini kiriting!");
      return;
    }
    if (phone.trim().length < 9) {
      setError("Telefon raqamni to'liq kiriting!");
      return;
    }
    if (selectedItems.length === 0) {
      setError("Hech bo'lmaganda 1 ta qurt mahsulotini qo'shing!");
      return;
    }
    if (selectedItems.some(it => !Number(it.price) || Number(it.price) <= 0)) {
      setError("Har bir tanlangan mahsulot uchun narxni qo'lda kiriting!");
      return;
    }

    const orderId = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;

    // To'lov hisoblari
    let paidAmount = 0;
    let debtAmount = 0;
    let paymentStatus = 'tolandi';

    if (paymentChoice === 'tolandi') {
      paidAmount = totalSum;
      debtAmount = 0;
      paymentStatus = 'tolandi';
    } else if (paymentChoice === '50_50') {
      paidAmount = Math.round(totalSum / 2);
      debtAmount = totalSum - paidAmount;
      paymentStatus = 'qarz';
    } else if (paymentChoice === 'qarz') {
      paidAmount = 0;
      debtAmount = totalSum;
      paymentStatus = 'qarz';
    }

    // summaryText yasash
    const summaryParts = [];
    selectedItems.forEach(i => {
      summaryParts.push(`${i.quantity} ${i.unit}`);
    });
    const summaryText = summaryParts.join(', ') || 'Buyurtma';

    const newOrder = {
      id: orderId,
      shopName: shopName.trim(),
      contactPerson: contactPerson.trim() || shopName.trim(),
      phone: phone.trim(),
      address: address.trim() || (location?.addressText ? location.addressText : "Do'konga yetkazish"),
      location: location && location.lat && location.lng ? location : null,
      notes: notes.trim(),
      items: selectedItems.map(item => {
        const unitPrice = Number(item.price) || 0;
        return {
          id: item.productId,
          name: item.name,
          unit: item.unit,
          price: unitPrice,
          quantity: item.quantity,
          sum: unitPrice * item.quantity
        };
      }),
      totalSum: totalSum,
      paidAmount: paidAmount,
      debtAmount: debtAmount,
      paymentStatus: paymentStatus,
      paymentMethod: 'naqd',
      status: 'yangi',
      assignedWorker: assignedWorker || (currentRole === 'worker' && currentUser ? currentUser.name : ''),
      createdAt: new Date().toISOString(),
      summaryText: summaryText,
      source: currentRole === 'worker' ? 'ishchi_urgan' : 'admin_urgan'
    };

    onCreateOrder(newOrder);
    onClose();
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(2, 6, 23, 0.92)',
      backdropFilter: 'blur(8px)',
      zIndex: 999999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '14px',
      overflowY: 'auto'
    }}>
      <div style={{
        background: '#0f172a',
        border: '1px solid #334155',
        borderRadius: '20px',
        width: '100%',
        maxWidth: '780px',
        maxHeight: '94vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 60px rgba(0,0,0,0.85)',
        color: '#f8fafc',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 22px',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#090d16'
        }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>✍️</span> Yangi Zakaz Urib Ketish
            </h3>
            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
              {currentRole === 'worker' ? `Diller / Ishchi paneli (${currentUser?.name || 'Xodim'})` : "Boshqaruvchi Admin Zakaz Yaratish"}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: '#1e293b', border: '1px solid #334155', borderRadius: '8px',
              color: '#f8fafc', cursor: 'pointer', padding: '6px 12px',
              fontSize: '12px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px'
            }}
          >
            <IconClose size={16} /> Yopish
          </button>
        </div>

        {/* Content form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto', padding: '18px 22px', gap: '16px' }}>
          
          {/* Eslatma: Admin va Diller o'ziga zakaz bera olmaydi */}
          <div style={{
            background: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid #f59e0b80',
            borderRadius: '10px',
            padding: '10px 14px',
            fontSize: '12px',
            color: '#fde68a',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>⚠️</span>
            <span><strong>Eslatma:</strong> Admin va Diller faqat mijoz do'konlariga zakaz urib ketishi mumkin. O'zingiz uchun buyurtma berish taqiqlangan!</span>
          </div>

          {error && (
            <div style={{ background: '#450a0a', color: '#fca5a5', padding: '12px 16px', borderRadius: '10px', fontSize: '13px', fontWeight: '700', border: '1.5px solid #ef4444' }}>
              ⚠️ {error}
            </div>
          )}

          {/* Saqlangan mijozlardan qidirish yoki yangi mijoz qo'shish */}
          <div style={{
            background: '#020617',
            border: '1px solid #1e293b',
            borderRadius: '12px',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '13px', fontWeight: '800', color: '#38bdf8' }}>
                🔍 Saqlangan Mijozni Qidirish ({users.length} ta)
              </span>
              <button
                type="button"
                onClick={() => setShowAddClientBox((v) => !v)}
                style={{
                  background: showAddClientBox ? '#334155' : 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                {showAddClientBox ? '✕ Yopish' : '+ Yangi Mijoz Qo\'shish'}
              </button>
            </div>

            {selectedClientLabel && (
              <div style={{
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid #10b981',
                color: '#6ee7b7',
                borderRadius: '8px',
                padding: '6px 10px',
                fontSize: '12px',
                fontWeight: '700',
              }}>
                ✅ Tanlangan mijoz: {selectedClientLabel}
              </div>
            )}

            <input
              type="text"
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              placeholder="Ism, do'kon nomi yoki telefon raqami bilan qidiring..."
              style={inputStyle}
            />

            {(clientSearch.trim().length > 0 || filteredSavedUsers.length > 0) && !showAddClientBox && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '170px', overflowY: 'auto' }}>
                {filteredSavedUsers.length === 0 ? (
                  <div style={{
                    fontSize: '12px',
                    color: '#94a3b8',
                    padding: '8px',
                    background: '#0f172a',
                    borderRadius: '8px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}>
                    <span>Bunday mijoz topilmadi.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNewClientName(clientSearch.trim());
                        setShowAddClientBox(true);
                      }}
                      style={{
                        background: '#10b981',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '5px 10px',
                        fontSize: '11px',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      + Shu yerdan qo'shish
                    </button>
                  </div>
                ) : (
                  filteredSavedUsers.map((u) => (
                    <button
                      key={u.id || u.phone}
                      type="button"
                      onClick={() => handleSelectSavedUser(u)}
                      style={{
                        textAlign: 'left',
                        background: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        padding: '8px 10px',
                        color: '#f8fafc',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: '700' }}>
                          {u.shopName || "Do'kon"} — <span style={{ color: '#38bdf8' }}>{u.name || 'Mijoz'}</span>
                        </div>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                          📞 {u.phone} {u.address ? `• 🏠 ${u.address}` : ''}
                        </div>
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: '700', color: u.location?.lat ? '#34d399' : '#64748b' }}>
                        {u.location?.lat ? '📍 GPS' : 'Tanlash →'}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Inline Yangi Mijoz Qo'shish formasi */}
            {showAddClientBox && (
              <div style={{
                background: '#0f172a',
                border: '1px solid #2563eb',
                borderRadius: '10px',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}>
                <div style={{ fontSize: '13px', fontWeight: '800', color: '#93c5fd' }}>
                  ➕ Yangi Mijozni Bazaga Saqlash
                </div>
                {newClientError && (
                  <div style={{ fontSize: '12px', color: '#fca5a5', background: 'rgba(239,68,68,0.15)', padding: '6px 8px', borderRadius: '6px' }}>
                    {newClientError}
                  </div>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="Ism va Familiya *"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    placeholder="Do'kon / Market Nomi *"
                    value={newClientShop}
                    onChange={(e) => setNewClientShop(e.target.value)}
                    style={inputStyle}
                  />
                  <input
                    type="tel"
                    placeholder="Telefon raqam *"
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    placeholder="Qo'lda yozilgan manzil"
                    value={newClientAddress}
                    onChange={(e) => setNewClientAddress(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <LocationPicker
                  location={newClientLocation}
                  onLocationChange={setNewClientLocation}
                  address={newClientAddress}
                  onAddressChange={setNewClientAddress}
                />
                <button
                  type="button"
                  disabled={savingNewClient}
                  onClick={handleSaveInlineClient}
                  style={{
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '9px 14px',
                    fontSize: '13px',
                    fontWeight: '800',
                    cursor: savingNewClient ? 'not-allowed' : 'pointer',
                  }}
                >
                  {savingNewClient ? 'Saqlanmoqda...' : '💾 Mijozni Saqlash va Tanlash'}
                </button>
              </div>
            )}
          </div>

          {/* Do'kon va Mijoz ma'lumotlari */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Do'kon / Savdo Nuqtasi Nomi *</label>
              <input
                type="text"
                required
                placeholder="Masalan: Baraka Oziq-Ovqat"
                value={shopName}
                onChange={e => setShopName(e.target.value)}
                style={inputStyle}
                autoFocus
              />
            </div>

            <div>
              <label style={labelStyle}>Mijoz / Do'konchi Ismi</label>
              <input
                type="text"
                placeholder="Masalan: Jamshid aka"
                value={contactPerson}
                onChange={e => setContactPerson(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Mijoz Telefon Raqami *</label>
              <input
                type="tel"
                required
                placeholder="+998 90 123 45 67"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Yetkazish Manzili (Mo'ljal)</label>
              <input
                type="text"
                placeholder="Masalan: Chilonzor 9-mavze, 12-dom"
                value={address}
                onChange={e => setAddress(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          {/* Jonli GPS Joylashuv Aniqlash */}
          <LocationPicker
            location={location}
            onLocationChange={(loc) => {
              setLocation(loc);
              if (loc.addressText && (!address || address.length < 5)) {
                setAddress(loc.addressText);
              }
            }}
            onAddressFound={(addr) => {
              if (!address || address.length < 5) {
                setAddress(addr);
              }
            }}
          />

          {/* Mahsulot tanlash bo'limi */}
          <div style={{ background: '#020617', border: '1px solid #1e293b', borderRadius: '14px', padding: '14px' }}>
            <div style={{ fontSize: '13px', fontWeight: '800', color: '#f8fafc', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px' }}>
              <span>🧀 Qurt Mahsulotlarini Tanlang ({productList.length} xil):</span>
              <span style={{ color: '#38bdf8', fontSize: '11px', fontWeight: '600' }}>Turini bosing — narxni qo'lda kiritasiz ✍️</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px', maxHeight: '240px', overflowY: 'auto', paddingRight: '4px' }}>
              {productList.map(prod => {
                const options = prod.packageOptions || prod.packages || [];
                return (
                  <div key={prod.id} style={{ background: '#0f172a', border: '1.5px solid #334155', borderRadius: '12px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '13px', fontWeight: '800', color: '#f8fafc', lineHeight: '1.3' }}>
                      {prod.name}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {options.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => handleAddItem(prod, { type: 'dona', label: 'Dona' })}
                          style={{
                            background: '#1e3a5f',
                            color: '#38bdf8',
                            border: '1px solid #38bdf880',
                            borderRadius: '8px',
                            padding: '8px 10px',
                            fontSize: '12px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}
                        >
                          <span>➕ Qo'shish</span>
                          <span style={{ color: '#94a3b8', fontSize: '11px' }}>Narx qo'lda</span>
                        </button>
                      ) : (
                        options.map(pkg => (
                          <button
                            key={pkg.type || pkg.unit}
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleAddItem(prod, pkg);
                            }}
                            style={{
                              background: '#1e293b',
                              color: '#38bdf8',
                              border: '1.5px solid #38bdf860',
                              borderRadius: '8px',
                              padding: '8px 10px',
                              fontSize: '12px',
                              fontWeight: '700',
                              cursor: 'pointer',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              transition: 'all 0.15s',
                              userSelect: 'none'
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = '#2563eb'; e.currentTarget.style.color = '#fff'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = '#1e293b'; e.currentTarget.style.color = '#38bdf8'; }}
                          >
                            <span>
                              {pkg.type === 'karopka' ? '📦 Karopka' : pkg.type === 'pachka' ? '🛍️ Pachka' : pkg.type === 'kg' ? '⚖️ Kg' : (pkg.label || pkg.type)}
                            </span>
                            <span style={{ color: '#34d399', fontWeight: '800', fontSize: '11px' }}>➕ Tanlash</span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tanlangan tovarlar savatchasi */}
          <div style={{ background: '#020617', border: '1px solid #1e293b', borderRadius: '14px', padding: '14px' }}>
            <div style={{ fontSize: '13px', fontWeight: '800', color: '#fbbf24', marginBottom: '8px' }}>
              🛒 Tanlangan Tovar Ro'yxati ({selectedItems.length} xil):
            </div>

            {selectedItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '16px', color: '#64748b', fontSize: '12px' }}>
                Hali tovar tanlanmadi. Yuqoridagi qurtlardan birini qo'shing.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                {selectedItems.map((item, idx) => {
                  const unitPrice = Number(item.price) || 0;
                  return (
                    <div key={idx} style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      background: '#0f172a',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid #1e293b'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ fontWeight: '700', fontSize: '13px', color: '#f8fafc' }}>{item.name}</span>
                          <span style={{ fontSize: '11px', color: '#38bdf8', marginLeft: '6px' }}>({item.unit})</span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(idx, -1)}
                            style={qtyBtnStyle}
                          >-</button>
                          <span style={{ fontWeight: '800', fontSize: '13px', minWidth: '22px', textAlign: 'center' }}>
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(idx, 1)}
                            style={qtyBtnStyle}
                          >+</button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            style={{ ...qtyBtnStyle, background: '#450a0a', color: '#fca5a5', marginLeft: '4px' }}
                          >
                            <IconTrash size={12} />
                          </button>
                        </div>
                      </div>

                      {/* Qo'lda narx kiritish */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: '170px' }}>
                          <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700', whiteSpace: 'nowrap' }}>
                            ✍️ Narx (1 {item.unit}):
                          </label>
                          <input
                            type="number"
                            min="1"
                            required
                            placeholder="Narxni yozing (so'm)"
                            value={item.price}
                            onChange={e => handlePriceChange(idx, e.target.value)}
                            style={{
                              width: '100%',
                              padding: '7px 10px',
                              background: '#020617',
                              border: `1.5px solid ${unitPrice > 0 ? '#10b98180' : '#f59e0b'}`,
                              borderRadius: '8px',
                              color: '#fbbf24',
                              fontSize: '14px',
                              fontWeight: '800',
                              outline: 'none'
                            }}
                          />
                        </div>
                        <div style={{ fontSize: '12px', color: '#cbd5e1', fontWeight: '700' }}>
                          Jami: <strong style={{ color: '#34d399', fontSize: '13px' }}>{formatMoney(unitPrice * item.quantity)}</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Jami hisob */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #1e293b' }}>
              <span style={{ fontSize: '14px', fontWeight: '700', color: '#94a3b8' }}>Jami Zakaz Summasi:</span>
              <span style={{ fontSize: '20px', fontWeight: '900', color: '#34d399' }}>{formatMoney(totalSum)}</span>
            </div>
          </div>

          {/* To'lov usuli: 100% To'langan / 50% To'langan / 100% Qarz */}
          <div>
            <label style={labelStyle}>To'lov Holati (Urib ketayotganda tanlang):</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setPaymentChoice('tolandi')}
                style={{
                  padding: '10px 8px',
                  borderRadius: '10px',
                  border: paymentChoice === 'tolandi' ? '2px solid #10b981' : '1px solid #334155',
                  background: paymentChoice === 'tolandi' ? '#064e3b' : '#0f172a',
                  color: paymentChoice === 'tolandi' ? '#a7f3d0' : '#94a3b8',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                ✅ 100% To'langan
              </button>

              <button
                type="button"
                onClick={() => setPaymentChoice('50_50')}
                style={{
                  padding: '10px 8px',
                  borderRadius: '10px',
                  border: paymentChoice === '50_50' ? '2px solid #f59e0b' : '1px solid #334155',
                  background: paymentChoice === '50_50' ? '#78350f' : '#0f172a',
                  color: paymentChoice === '50_50' ? '#fde68a' : '#94a3b8',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                ⚖️ 50% To'lov / 50% Qarz
              </button>

              <button
                type="button"
                onClick={() => setPaymentChoice('qarz')}
                style={{
                  padding: '10px 8px',
                  borderRadius: '10px',
                  border: paymentChoice === 'qarz' ? '2px solid #ef4444' : '1px solid #334155',
                  background: paymentChoice === 'qarz' ? '#450a0a' : '#0f172a',
                  color: paymentChoice === 'qarz' ? '#fca5a5' : '#94a3b8',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                ⏳ 100% Nasiya (Qarz)
              </button>
            </div>
          </div>

          {/* Diller biriktirish (Admin uchun) */}
          {currentRole === 'admin' && workers.length > 0 && (
            <div>
              <label style={labelStyle}>Yetkazuvchi Kuryer / Diller Biriktirish:</label>
              <select
                value={assignedWorker}
                onChange={e => setAssignedWorker(e.target.value)}
                style={inputStyle}
              >
                <option value="">-- Diller biriktirilmagan --</option>
                {workers.map(w => (
                  <option key={w.id} value={w.name}>{w.name} ({w.role})</option>
                ))}
              </select>
            </div>
          )}

          {/* Izoh */}
          <div>
            <label style={labelStyle}>Qo'shimcha Izoh (ixtiyoriy)</label>
            <input
              type="text"
              placeholder="Masalan: Tezroq yetkazilsin, do'kon soat 19:00 gacha ochiq"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              style={inputStyle}
            />
          </div>

          {/* Tasdiqlash tugmasi */}
          <button
            type="submit"
            style={{
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '12px',
              padding: '14px',
              fontSize: '15px',
              fontWeight: '800',
              cursor: 'pointer',
              boxShadow: '0 8px 24px rgba(16, 185, 129, 0.4)',
              marginTop: '4px'
            }}
          >
            🚀 Zakazni Rasmiylashtirish va Bazaga Kiritish
          </button>
        </form>
      </div>
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  color: '#94a3b8',
  fontWeight: '700',
  marginBottom: '5px'
};

const inputStyle = {
  width: '100%',
  padding: '10px 12px',
  background: '#020617',
  border: '1px solid #334155',
  borderRadius: '10px',
  color: '#f8fafc',
  fontSize: '13px',
  outline: 'none',
  boxSizing: 'border-box'
};

const qtyBtnStyle = {
  background: '#1e293b',
  color: '#f8fafc',
  border: '1px solid #334155',
  borderRadius: '6px',
  width: '28px',
  height: '28px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  fontWeight: '800',
  fontSize: '14px'
};
