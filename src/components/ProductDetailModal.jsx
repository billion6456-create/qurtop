import React, { useEffect, useState } from 'react';
import { IconClose, IconShoppingBag, IconPlus, IconMinus, IconTruck, IconShield, IconMapPin } from './Icons';
import { formatMoney } from '../utils/storage';

const CATEGORY_LABELS = {
  shor: "Sho'r Qurt",
  dudlangan: 'Dudlangan',
  achchiq: 'Achchiq & Spicy',
  ziravorli: 'Ziravorli',
  qadoqlangan: 'Qadoqlangan',
};

export default function ProductDetailModal({
  product,
  initialUnitType,
  cart,
  onAddToCart,
  onUpdateQuantity,
  onOpenCart,
  onSelectUnit,
  onClose,
  userProfile,
}) {
  const pkgOptions = Array.isArray(product?.packageOptions) && product.packageOptions.length > 0
    ? product.packageOptions
    : [{ type: 'karopka', label: '📦 Karopkali', sublabel: '1 karopka', price: 0, unit: 'karopka', minOrder: 1, step: 1 }];

  const defaultUnit = pkgOptions.some(o => o.type === initialUnitType)
    ? initialUnitType
    : pkgOptions[0].type;

  const [activeUnit, setActiveUnit] = useState(defaultUnit);
  const currentOption = pkgOptions.find(o => o.type === activeUnit) || pkgOptions[0];
  const [qty, setQty] = useState(currentOption.minOrder || 1);

  useEffect(() => {
    document.body.classList.add('modal-open');
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  if (!product) return null;

  const discountPercent = Number(product.discountPercent) || 0;
  const hasDiscount = discountPercent > 0;
  const basePrice = currentOption.originalPrice || currentOption.price;
  const effectivePrice = hasDiscount
    ? Math.round((basePrice * (100 - discountPercent)) / 100)
    : basePrice;

  const stockNum = (product.stockCount !== null && product.stockCount !== undefined)
    ? Number(product.stockCount)
    : 0;
  const isOutOfStock = stockNum <= 0;

  const cartItemKey = `${product.id}_${currentOption.type}`;
  const inCartItem = cart?.[cartItemKey];
  const inCartQty = inCartItem ? inCartItem.quantity : 0;

  const isStaff = userProfile?.role === 'admin' || userProfile?.role === 'worker';
  const categoryLabel = CATEGORY_LABELS[product.category] || product.category || 'Tabiiy Qurt';

  const handleUnitPick = (opt) => {
    setActiveUnit(opt.type);
    setQty(opt.minOrder || 1);
    if (onSelectUnit) onSelectUnit(product.id, opt.type, opt.minOrder);
  };

  const handleQtyStep = (delta) => {
    const step = currentOption.step || 1;
    const min = currentOption.minOrder || 1;
    setQty(prev => Math.max(min, prev + delta * step));
  };

  return (
    <div
      className="modal-backdrop product-detail-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pd-modal-title"
    >
      <div className="product-detail-container" onClick={(e) => e.stopPropagation()}>
        {/* Top bar */}
        <div className="pd-topbar">
          <button type="button" className="pd-back-btn" onClick={onClose}>
            ← Katalogga qaytish
          </button>
          <button type="button" className="btn-close-modal" onClick={onClose} aria-label="Yopish">
            <IconClose size={20} />
          </button>
        </div>

        <div className="pd-grid">
          {/* Left: Product Visual */}
          <div
            className="pd-visual"
            style={{
              background: `linear-gradient(145deg, ${product.color || '#d97706'}28 0%, #16110c 100%)`,
            }}
          >
            {product.image ? (
              <>
                <img src={product.image} alt={product.name} className="pd-visual-img" />
                <div className="pd-visual-gradient" />
              </>
            ) : (
              <div className="qurt-sphere-display pd-sphere-large">
                <div
                  className="qurt-art-ball main-ball pd-main-ball"
                  style={{
                    background: `radial-gradient(circle at 35% 35%, #ffffff 0%, ${product.color || '#e8ded1'} 50%, #4a3420 100%)`,
                  }}
                />
                <div
                  className="qurt-art-ball sub-ball-1 pd-sub-ball-1"
                  style={{
                    background: `radial-gradient(circle at 35% 35%, #ffffff 0%, ${product.color || '#e8ded1'} 60%, #3d2a17 100%)`,
                  }}
                />
                <div
                  className="qurt-art-ball sub-ball-2 pd-sub-ball-2"
                  style={{
                    background: `radial-gradient(circle at 35% 35%, #ffffff 0%, ${product.color || '#e8ded1'} 60%, #2f1f10 100%)`,
                  }}
                />
              </div>
            )}

            {product.badge && (
              <div
                className="product-badge"
                style={{ borderColor: product.tagColor || '#f59e0b', color: product.tagColor || '#f59e0b', zIndex: 3 }}
              >
                {product.badge}
              </div>
            )}

            <div
              className="pd-stock-badge"
              style={{
                background: isOutOfStock
                  ? 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)'
                  : 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                border: isOutOfStock ? '1px solid #fca5a555' : '1px solid #86efac55',
              }}
            >
              {isOutOfStock ? "❌ Yo'q (0 ta)" : `✅ ${stockNum} ta qoldi`}
            </div>

            {hasDiscount && (
              <div className="pd-discount-badge">
                🔥 -{discountPercent}% AKSIYA
              </div>
            )}

            <div className="stock-pill" style={{ zIndex: 3 }}>
              {isOutOfStock ? 'Omborda tugagan' : (product.stockStatus || 'Omborda yetarli')}
            </div>
          </div>

          {/* Right: Info & Actions */}
          <div className="pd-info">
            <div className="pd-meta-row">
              <span className="pd-category-pill">{categoryLabel}</span>
              <span className="rating-star">★ {product.rating ?? 5}</span>
              <span className="rating-orders">({product.ordersCount ?? 0} do'kon olgan)</span>
            </div>

            <h2 id="pd-modal-title" className="pd-title">{product.name}</h2>
            <p className="pd-description">
              {product.description || "An'anaviy usulda tayyorlangan, tabiiy va sara qurt mahsuloti."}
            </p>

            {/* Highlights */}
            <div className="pd-highlights">
              <div className="pd-highlight-item">
                <IconShield size={15} />
                <span>100% Tabiiy & Halol</span>
              </div>
              <div className="pd-highlight-item">
                <IconTruck size={15} />
                <span>Tezkor yetkazish</span>
              </div>
              <div className="pd-highlight-item">
                <IconMapPin size={15} />
                <span>GPS bilan eshikkacha</span>
              </div>
            </div>

            {/* Packaging Format Selector */}
            <div className="format-selector-section pd-format-section">
              <span className="format-section-title">
                {pkgOptions.length > 1 ? "O'lchov formatini tanlang:" : "Mavjud o'lchov formati:"}
              </span>
              <div
                className="format-toggle-group"
                style={{ gridTemplateColumns: `repeat(${pkgOptions.length}, 1fr)` }}
              >
                {pkgOptions.map(opt => (
                  <button
                    key={opt.type}
                    type="button"
                    className={`format-toggle-btn ${opt.type === activeUnit ? 'format-active' : ''}`}
                    onClick={() => handleUnitPick(opt)}
                  >
                    {opt.type === 'karopka' && '📦 Karopkali'}
                    {opt.type === 'pachka' && '🛍️ Pachkali'}
                    {opt.type === 'kg' && '⚖️ Kiloli'}
                    {!['karopka', 'pachka', 'kg'].includes(opt.type) && opt.label}
                  </button>
                ))}
              </div>
              <div className="format-sublabel-info">
                ℹ️ {currentOption.sublabel} &nbsp;•&nbsp; Min. zakaz: <strong>{currentOption.minOrder || 1} {currentOption.unit}</strong>
              </div>
            </div>

            {/* Price & Totals */}
            <div className="pd-price-box">
              <div>
                <span className="price-label">
                  {hasDiscount ? '🔥 Chegirmali diller narxi:' : 'Ulgurji diller narxi:'}
                </span>
                <div className="pd-price-val">
                  {hasDiscount && (
                    <span className="pd-old-price">{formatMoney(basePrice)}</span>
                  )}
                  <span style={hasDiscount ? { color: '#ef4444' } : undefined}>
                    {formatMoney(effectivePrice)}
                  </span>
                  <small> / {currentOption.unit}</small>
                </div>
              </div>
              {!isStaff && (
                <div className="pd-total-preview">
                  <span className="price-label">
                    {inCartQty > 0 ? 'Savatdagi summa:' : 'Tanlangan summa:'}
                  </span>
                  <strong className="pd-total-val">
                    {formatMoney((inCartQty > 0 ? inCartQty : qty) * effectivePrice)}
                  </strong>
                </div>
              )}
            </div>

            {/* Cart Actions */}
            {!isStaff && (
              <div className="pd-actions">
                {inCartQty > 0 ? (
                  <>
                    <div className="pd-qty-box">
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => onUpdateQuantity(cartItemKey, inCartQty - (currentOption.step || 1))}
                        aria-label="Kamaytirish"
                      >
                        <IconMinus size={16} />
                      </button>
                      <span className="pd-qty-text">
                        {inCartQty} {currentOption.unit}
                      </span>
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => onUpdateQuantity(cartItemKey, inCartQty + (currentOption.step || 1))}
                        aria-label="Ko'paytirish"
                      >
                        <IconPlus size={16} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn-primary pd-submit-btn"
                      onClick={() => {
                        onClose();
                        if (onOpenCart) onOpenCart();
                      }}
                    >
                      <IconShoppingBag size={18} /> Savatga o'tish →
                    </button>
                  </>
                ) : (
                  <>
                    <div className="pd-qty-box">
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => handleQtyStep(-1)}
                        aria-label="Kamaytirish"
                      >
                        <IconMinus size={16} />
                      </button>
                      <span className="pd-qty-text">
                        {qty} {currentOption.unit}
                      </span>
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => handleQtyStep(1)}
                        aria-label="Ko'paytirish"
                      >
                        <IconPlus size={16} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn-primary pd-submit-btn"
                      disabled={isOutOfStock}
                      style={isOutOfStock ? { opacity: 0.5, cursor: 'not-allowed', background: '#450a0a', color: '#fca5a5' } : undefined}
                      onClick={() => {
                        if (!isOutOfStock) {
                          onAddToCart(
                            product,
                            { ...currentOption, price: effectivePrice, originalPrice: basePrice },
                            qty
                          );
                        }
                      }}
                    >
                      <IconShoppingBag size={18} />
                      {isOutOfStock ? 'Omborda tugagan' : `Savatga qo'shish (${qty} ${currentOption.unit})`}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
