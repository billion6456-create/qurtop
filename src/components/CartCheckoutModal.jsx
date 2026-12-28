import React, { useState, useEffect } from 'react';
import { IconClose, IconShoppingBag, IconPlus, IconMinus, IconCheck, IconTruck } from './Icons';
import LocationPicker from './LocationPicker';
import { formatMoney, buildOrderSummaryText, registerClientOnServer } from '../utils/storage';

export default function CartCheckoutModal({
  cart,
  onUpdateQuantity,
  onRemoveItem,
  onClose,
  onSubmitOrder,
  userProfile,
  onOpenAuth
}) {
  const [step, setStep] = useState('cart'); // 'cart' | 'checkout' | 'success'
  const [createdOrder, setCreatedOrder] = useState(null);

  // Modal ochiq bo'lganda scroll to'xtatish
  useEffect(() => {
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);

  // Form maydonlari — userProfile dan avtomatik to'ldiriladi
  const [shopName, setShopName] = useState(userProfile?.shopName || '');
  const [contactPerson, setContactPerson] = useState(userProfile?.name || '');
  const [phone, setPhone] = useState(userProfile?.phone || '+998 ');
  const [address, setAddress] = useState(userProfile?.address || '');
  const [comment, setComment] = useState('');
  const [location, setLocation] = useState(userProfile?.location || null);
  const [errors, setErrors] = useState({});
  // Bot-spam himoyasi: yashirin honeypot va forma ochilgan vaqt
  const [honeypot, setHoneypot] = useState('');
  const [checkoutOpenedAt, setCheckoutOpenedAt] = useState(0);

  useEffect(() => {
    if (userProfile) {
      if (userProfile.shopName && !shopName) setShopName(userProfile.shopName);
      if (userProfile.name && !contactPerson) setContactPerson(userProfile.name);
      if (userProfile.phone && (!phone || phone === '+998 ')) setPhone(userProfile.phone);
    }
  }, [userProfile]);

  const cartItems = Object.values(cart);
  const totalSum = cartItems.reduce((acc, item) => acc + (item.quantity * item.packageOption.price), 0);
  const summaryText = buildOrderSummaryText(cartItems.map(i => ({ unit: i.packageOption.unit, quantity: i.quantity })));

  // Admin yoki Diller hisobida ekanligini aniqlash
  const isAdminOrWorker =
    userProfile?.role === 'admin' ||
    userProfile?.role === 'worker' ||
    sessionStorage.getItem('qurtop_admin_auth') === '1';

  // To'lov va Qarz FAQAT ADMIN tomonidan belgilanadi — mijozdan so'ralmasin
  const effectivePaid = totalSum;
  const effectiveDebt = 0;

  const handlePhoneChange = (e) => {
    let val = e.target.value;
    if (!val.startsWith('+998')) {
      val = '+998 ';
    }
    setPhone(val);
  };

  const handleProceedToCheckout = () => {
    if (isAdminOrWorker) {
      alert("❌ Admin va Dillerlar o'zlari uchun buyurtma bera olmaydi!\n\nMijozlar nomiga zakaz urish uchun 'Admin Panel'dagi '✍️ + Zakaz Urib Ketish' tugmasidan foydalaning.");
      return;
    }
    // Google akkount bilan kirib nomer yozsa ishlasin, bo'lmasa nomer kiritadigan joyga yo'naltirsin
    if (!userProfile?.phone || userProfile.phone.trim().length < 13) {
      onOpenAuth();
      return;
    }
    setCheckoutOpenedAt(Date.now());
    setStep('checkout');
  };

  const validateForm = () => {
    const errs = {};
    if (isAdminOrWorker) {
      errs.shopName = "Admin va Dillerlar o'zlari uchun zakaz qila olmaydi!";
      setErrors(errs);
      return false;
    }
    if (!shopName.trim()) errs.shopName = "Do'kon nomini kiriting";
    if (!contactPerson.trim()) errs.contactPerson = "Ismingizni kiriting";
    if (phone.trim().length < 13) errs.phone = "To'liq telefon raqamini kiriting";
    if (!address.trim()) errs.address = "Manzilni kiriting";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleFinishOrder = (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    const newOrder = {
      id: `ORD-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`,
      createdAt: new Date().toISOString(),
      shopName,
      contactPerson,
      phone,
      address,
      comment,
      userEmail: userProfile?.email || '',
      location: location && location.lat && location.lng ? location : null,
      items: cartItems.map(item => ({
        id: item.product.id,
        name: item.product.name,
        packageType: item.packageOption.type,
        formatLabel: item.packageOption.label,
        unit: item.packageOption.unit,
        quantity: item.quantity,
        price: item.packageOption.price,
        sum: item.quantity * item.packageOption.price
      })),
      summaryText,
      totalSum,
      paidAmount: 0,
      debtAmount: totalSum,
      paymentMethod: "Naqd pul (Yetkazilganda)",
      paymentStatus: 'tolanmagan',   // Admin keyinchalik to'lovni belgilaydi
      status: 'yangi',
      _hp: honeypot,
      _formMs: checkoutOpenedAt ? Math.max(0, Date.now() - checkoutOpenedAt) : undefined
    };

    onSubmitOrder(newOrder);
    if (phone && phone.replace(/\D/g, '').length >= 9) {
      registerClientOnServer({
        phone,
        name: contactPerson,
        shopName,
        address,
        location: newOrder.location,
      });
    }
    setCreatedOrder(newOrder);
    setStep('success');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="modal-header">
          <div className="modal-title-wrapper">
            <span className="modal-title-icon">
              <IconShoppingBag size={22} />
            </span>
            <div>
              <h3 className="modal-title">
                {step === 'cart' && "Buyurtma Savati"}
                {step === 'checkout' && "Rasmiy Dillerga Buyurtma Yuborish"}
                {step === 'success' && "Buyurtma Qabul Qilindi!"}
              </h3>
              <p className="modal-subtitle">
                {step === 'cart' && `${cartItems.length} xil mahsulot: ${summaryText}`}
                {step === 'checkout' && "Yetkazib berish manzili va do'kon ma'lumotlari"}
                {step === 'success' && `Buyurtma kodi: ${createdOrder?.id}`}
              </p>
            </div>
          </div>
          <button className="btn-close-modal" onClick={onClose} aria-label="Yopish">
            <IconClose size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="modal-body">
          {step === 'cart' && (
            <div className="cart-step">
              {cartItems.length === 0 ? (
                <div className="cart-empty-state">
                  <div className="empty-cart-icon">🛒</div>
                  <h4>Savatingiz bo'sh</h4>
                  <p>Katalogdan qurt navlarini karopka, pachka yoki kiloda tanlang va savatga qo'shing.</p>
                  <button className="btn-primary" onClick={onClose}>
                    Katalogga Qaytish
                  </button>
                </div>
              ) : (
                <>
                  <div className="cart-items-list">
                    {cartItems.map((item) => {
                      const { product, packageOption, quantity } = item;
                      const cartKey = `${product.id}_${packageOption.type}`;
                      const stepVal = packageOption.step || 1;

                      return (
                        <div key={cartKey} className="cart-item-row">
                          <div className="cart-item-info">
                            <div className="cart-item-title-row">
                              <h4 className="cart-item-name">{product.name}</h4>
                              <span className="cart-item-unit-badge">
                                {packageOption.type === 'karopka' && '📦 Karopkali'}
                                {packageOption.type === 'pachka' && '🛍️ Pachkali'}
                                {packageOption.type === 'kg' && '⚖️ Kiloli'}
                              </span>
                            </div>
                            <div className="cart-item-sub">
                              <span className="cart-unit-price">
                                {formatMoney(packageOption.price)} / {packageOption.unit}
                              </span>
                              <span className="cart-dot">•</span>
                              <span className="cart-item-total-price">
                                {formatMoney(quantity * packageOption.price)}
                              </span>
                            </div>
                            <div className="cart-item-note">{packageOption.sublabel}</div>
                          </div>

                          <div className="cart-item-actions">
                            <div className="qty-control">
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => onUpdateQuantity(cartKey, quantity - stepVal)}
                              >
                                <IconMinus size={14} />
                              </button>
                              <span className="qty-value">
                                {quantity} {packageOption.unit}
                              </span>
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => onUpdateQuantity(cartKey, quantity + stepVal)}
                              >
                                <IconPlus size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="cart-summary-box">
                    <div className="summary-row">
                      <span>Jami buyurtma hajmi:</span>
                      <strong className="summary-text-highlight">{summaryText}</strong>
                    </div>
                    <div className="summary-row">
                      <span>Yetkazib berish (Diller orqali):</span>
                      <strong className="text-free">BEPUL (Ulgurji)</strong>
                    </div>
                    <div className="summary-row">
                      <span>To'lov usuli:</span>
                      <strong style={{ color: '#34d399' }}>💵 Naqd pul (Qabul qilinganda)</strong>
                    </div>
                    <div className="summary-divider"></div>
                    <div className="summary-row summary-grand-total">
                      <span>Umumiy to'lov:</span>
                      <span className="grand-price">{formatMoney(totalSum)}</span>
                    </div>
                  </div>

                  {/* Agar Admin yoki Diller bo'lsa o'ziga zakaz bera olmasligi haqida ogohlantirish */}
                  {isAdminOrWorker && (
                    <div style={{
                      background: '#450a0a',
                      border: '1.5px solid #ef4444',
                      borderRadius: '10px',
                      padding: '10px 14px',
                      fontSize: '12px',
                      color: '#fca5a5',
                      marginBottom: '10px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <span>🚫</span>
                      <span><strong>Taqiqlangan:</strong> Siz Admin/Diller sifatida kirdingiz. O'zingiz uchun mahsulot zakaz qila olmaysiz! Mijozlarga zakaz urish uchun <strong>Admin Panel</strong>ga o'ting.</span>
                    </div>
                  )}

                  {/* Agar profil/nomer kiritilmagan bo'lsa ogohlantirish */}
                  {!isAdminOrWorker && (!userProfile?.phone || userProfile.phone.trim().length < 13) && (
                    <div style={{
                      background: '#164e63',
                      border: '1px solid #06b6d4',
                      borderRadius: '10px',
                      padding: '10px 14px',
                      fontSize: '12px',
                      color: '#67e8f9',
                      marginBottom: '10px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <span>📢</span>
                      <span>Zakaz qilish uchun avval <strong>Google hisobingiz va telefon raqamingizni</strong> kiritishingiz kerak.</span>
                    </div>
                  )}

                  <div className="modal-actions-footer">
                    <button type="button" className="btn-secondary" onClick={onClose}>
                      Yana Qurt Qo'shish
                    </button>
                    <button
                      type="button"
                      className="btn-primary btn-checkout-next"
                      onClick={handleProceedToCheckout}
                    >
                      {(!userProfile?.phone || userProfile.phone.trim().length < 13)
                        ? "Nomer kiritish & Zakaz berish →"
                        : "Buyurtmani Rasmiylashtirish →"}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {step === 'checkout' && (
            <form onSubmit={handleFinishOrder} className="checkout-step-form">
              {/* Bot-spam himoyasi uchun yashirin honeypot maydoni */}
              <div
                aria-hidden="true"
                style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}
              >
                <label htmlFor="order_company_website">Website</label>
                <input
                  id="order_company_website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>
              <div className="checkout-banner">
                <IconTruck size={18} />
                <span>Buyurtma ({summaryText}) to'g'ridan-to'g'ri diller omboriga onlayn uzatiladi.</span>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label>Do'kon yoki Savdo Obyekti Nomi *</label>
                  <input
                    type="text"
                    placeholder="Masalan: Rayhon Supermarket, 2-filial"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    className={errors.shopName ? 'input-error' : ''}
                  />
                  {errors.shopName && <span className="field-error">{errors.shopName}</span>}
                </div>

                <div className="form-group">
                  <label>Mas'ul Shaxs Ismi *</label>
                  <input
                    type="text"
                    placeholder="Masalan: Rustam aka"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className={errors.contactPerson ? 'input-error' : ''}
                  />
                  {errors.contactPerson && <span className="field-error">{errors.contactPerson}</span>}
                </div>

                <div className="form-group">
                  <label>Telefon Raqam (Diller bog'lanishi uchun) *</label>
                  <input
                    type="tel"
                    placeholder="+998 90 123 45 67"
                    value={phone}
                    onChange={handlePhoneChange}
                    className={errors.phone ? 'input-error' : ''}
                  />
                  {errors.phone && <span className="field-error">{errors.phone}</span>}
                </div>

                <div className="form-group">
                  <label>Yetkazib Berish Manzili (Mo'ljal) *</label>
                  <input
                    type="text"
                    placeholder="Masalan: Chilonzor 9-mavze, 12-uy ro'parasidagi do'kon"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className={errors.address ? 'input-error' : ''}
                  />
                  {errors.address && <span className="field-error">{errors.address}</span>}
                </div>
              </div>

              {/* Jonli GPS Lokatsiya Tanlash */}
              <LocationPicker
                location={location}
                onLocationChange={(loc) => {
                  setLocation(loc);
                  if (loc.addressText && (!address || address.length < 5)) {
                    setAddress(loc.addressText);
                  }
                }}
                onAddressFound={(shortAddr) => {
                  if (!address || address.length < 5) {
                    setAddress(shortAddr);
                  }
                }}
              />

              {/* Diller uchun izoh */}
              <div className="form-group" style={{ marginTop: '16px' }}>
                <label>Diller / Haydovchi uchun qo'shimcha izoh (ixtiyoriy):</label>
                <textarea
                  rows="2"
                  placeholder="Masalan: Soat 14:00 gacha yetkazilsin, do'kon orqa eshigidan qabul qilinadi..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>

              <div className="modal-actions-footer">
                <button type="button" className="btn-secondary" onClick={() => setStep('cart')}>
                  ← Savatga Qaytish
                </button>
                <button type="submit" className="btn-primary btn-submit-order">
                  <IconCheck size={18} /> Buyurtmani Tasdiqlash ({formatMoney(totalSum)})
                </button>
              </div>
            </form>
          )}

          {step === 'success' && createdOrder && (
            <div className="success-step">
              <div className="success-icon-animated">✅</div>
              <h3 className="success-title">Buyurtmangiz Rasmiy Dillerga Yuborildi!</h3>
              <p className="success-order-id">
                Buyurtma kodi: <strong>{createdOrder.id}</strong>
              </p>
              <div className="success-details-card">
                <div className="s-row">
                  <span>Do'kon:</span>
                  <strong>{createdOrder.shopName}</strong>
                </div>
                <div className="s-row">
                  <span>Yetkazish manzili:</span>
                  <span>{createdOrder.address}</span>
                </div>
                <div className="s-row">
                  <span>Hajmi:</span>
                  <strong>{createdOrder.summaryText}</strong>
                </div>
                <div className="s-row">
                  <span>Umumiy qiymat:</span>
                  <span className="s-price">{formatMoney(createdOrder.totalSum)}</span>
                </div>
                <div className="s-row">
                  <span>To'lov usuli:</span>
                  <span style={{ color: '#34d399', fontWeight: '700' }}>💵 Naqd pul (Qabul qilinganda)</span>
                </div>
                <div className="s-row">
                  <span>Holati:</span>
                  <span className="status-badge-new">🟡 Yangi (Dillerga uzatildi)</span>
                </div>
              </div>
              <p className="success-hint">
                🚚 Diller buyurtmani yetkazib borgach, profilingizdagi <strong>"Yukni oldim"</strong> tugmasini bosib qabul qilib olasiz!
              </p>
              <button type="button" className="btn-primary" onClick={onClose} style={{ width: '100%', marginTop: '16px' }}>
                Tushundim, Rahmat!
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
