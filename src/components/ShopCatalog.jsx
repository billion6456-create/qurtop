import React, { useState } from 'react';
import { IconShoppingBag, IconPlus, IconMinus, IconSparkles } from './Icons';
import { formatMoney } from '../utils/storage';
import ProductDetailModal from './ProductDetailModal';

export default function ShopCatalog({ products, cart, onAddToCart, onUpdateQuantity, onOpenCart, userProfile }) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openedProduct, setOpenedProduct] = useState(null);
  
  // Har bir mahsulot uchun tanlangan format (karopka, pachka yoki kg)
  const [selectedUnits, setSelectedUnits] = useState(() => {
    const map = {};
    products.forEach(p => {
      map[p.id] = p.packageOptions?.[0]?.type || 'karopka';
    });
    return map;
  });

  // Har bir mahsulot uchun "Savatga" bosishdan oldin miqdor
  const [inputQtys, setInputQtys] = useState(() => {
    const map = {};
    products.forEach(p => {
      map[p.id] = p.packageOptions?.[0]?.minOrder || 1;
    });
    return map;
  });

  const changeInputQty = (productId, delta, step, minOrder) => {
    setInputQtys(prev => {
      const cur = prev[productId] ?? minOrder ?? 1;
      const next = Math.max(minOrder ?? 1, cur + delta * (step || 1));
      return { ...prev, [productId]: next };
    });
  };

  const baseCategories = [
    { id: 'all', label: 'Barcha Qurtlar' }
  ];

  // Har bir qo'shilgan mahsulot nomi avtomatik ravishda kategoriyalar qatoriga qo'shiladi
  const productNameCategories = [];
  const seenNames = new Set();
  for (const p of products) {
    const cleanName = (p.name || '').trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    productNameCategories.push({ id: `name:${key}`, label: cleanName });
  }

  const categories = [...baseCategories, ...productNameCategories];

  const handleUnitChange = (productId, unitType, minOrder) => {
    setSelectedUnits(prev => ({ ...prev, [productId]: unitType }));
    // Format o'zgarganda miqdorni minimum darajaga qaytarish
    setInputQtys(prev => ({ ...prev, [productId]: minOrder || 1 }));
  };

  const filteredProducts = products.filter(p => {
    let matchesCat = true;
    if (selectedCategory === 'karopka') {
      matchesCat = p.packageOptions?.some(opt => opt.type === 'karopka');
    } else if (selectedCategory === 'pachka') {
      matchesCat = p.packageOptions?.some(opt => opt.type === 'pachka');
    } else if (selectedCategory === 'kg') {
      matchesCat = p.packageOptions?.some(opt => opt.type === 'kg');
    } else if (selectedCategory.startsWith('name:')) {
      const targetName = selectedCategory.slice(5);
      matchesCat = (p.name || '').trim().toLowerCase() === targetName;
    } else if (selectedCategory !== 'all') {
      matchesCat = p.category === selectedCategory;
    }

    const matchesSearch = (p.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (p.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="shop-catalog-container">
      {/* Hero Banner */}
      <section className="hero-banner">
        <div className="hero-content">
          <div className="hero-pill">
            <IconSparkles size={16} /> Rasmiy Ulgurji Dillerlik Tizimi
          </div>
          <h1 className="hero-title">
            Do'koningiz Uchun <span className="text-highlight">Karopkali, Pachkali va Kiloli</span> Sara Qurtlar
          </h1>
          <p className="hero-desc">
            Xohlagan hajmda buyurtma bering: kassa javonlari uchun ixcham <strong>karopka va pachkalar</strong> yoki ulgurji sotish uchun <strong>og'irlikdagi (kg)</strong> toza Samarqand qurtlari. Jonli lokatsiya bilan do'koningiz eshigigacha yetkazamiz!
          </p>
          <div className="hero-features">
            <div className="hero-feature-item">
              <span className="feature-icon">📦</span>
              <span>Karopkali (Qutilar)</span>
            </div>
            <div className="hero-feature-item">
              <span className="feature-icon">🛍️</span>
              <span>Pachkali (Kassa Bloki)</span>
            </div>
            <div className="hero-feature-item">
              <span className="feature-icon">⚖️</span>
              <span>Kiloli (Vesovoy / Qop)</span>
            </div>
            <div className="hero-feature-item">
              <span className="feature-icon">📍</span>
              <span>GPS Jonli Lokatsiya</span>
            </div>
          </div>
        </div>
      </section>

      {/* Filter and Search Bar */}
      <div className="catalog-toolbar">
        <div className="search-box">
          <span className="search-icon">🔍</span>
          <input
            type="text"
            placeholder="Qurt nomi, formati yoki ta'mi..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button className="clear-search-btn" onClick={() => setSearchQuery('')}>×</button>
          )}
        </div>

        <div className="categories-scroll">
          {categories.map(cat => (
            <button
              key={cat.id}
              className={`cat-pill ${selectedCategory === cat.id ? 'cat-pill-active' : ''}`}
              onClick={() => {
                setSelectedCategory(cat.id);
                if (['karopka', 'pachka', 'kg'].includes(cat.id)) {
                  setSelectedUnits(prev => {
                    const next = { ...prev };
                    products.forEach(p => {
                      const match = p.packageOptions?.find(opt => opt.type === cat.id);
                      if (match) next[p.id] = match.type;
                    });
                    return next;
                  });
                }
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Products Grid */}
      <div className="products-grid">
        {filteredProducts.map(product => {
          const pkgOptions = Array.isArray(product.packageOptions) && product.packageOptions.length > 0
            ? product.packageOptions
            : [{ type: 'karopka', label: '📦 Karopkali', sublabel: '1 karopka', price: 0, unit: 'karopka', minOrder: 1, step: 1 }];
          const currentUnitType = selectedUnits[product.id] || pkgOptions[0].type;
          const currentOption = pkgOptions.find(opt => opt.type === currentUnitType) || pkgOptions[0];
          const activeUnitType = currentOption.type;
          
          const discountPercent = Number(product.discountPercent) || 0;
          const hasDiscount = discountPercent > 0;
          const basePrice = currentOption.originalPrice || currentOption.price;
          const effectivePrice = hasDiscount ? Math.round((basePrice * (100 - discountPercent)) / 100) : basePrice;

          const cartItemKey = `${product.id}_${currentOption.type}`;
          const inCartItem = cart[cartItemKey];
          const currentQty = inCartItem ? inCartItem.quantity : 0;

          const stockNum = (product.stockCount !== null && product.stockCount !== undefined) ? Number(product.stockCount) : 0;
          const isOutOfStock = stockNum <= 0;

          return (
            <div key={product.id} className="product-card" style={{ position: 'relative' }}>
              {/* Product Visual Header (bosilganda mahsulot ichiga kiradi) */}
              <div
                className="product-visual product-card-clickable"
                role="button"
                tabIndex={0}
                onClick={() => setOpenedProduct(product)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setOpenedProduct(product);
                  }
                }}
                style={{ background: `linear-gradient(135deg, ${product.color}22 0%, #1e1810 100%)`, position: 'relative', overflow: 'hidden' }}
                title={`${product.name} — batafsil ko'rish`}
              >
                {/* Mahsulot rasmi (to'liq egallaydi) yoki 3D Stylized vector qurt graphic */}
                {product.image ? (
                  <>
                    <img
                      src={product.image}
                      alt={product.name}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        objectPosition: 'center',
                        zIndex: 1
                      }}
                    />
                    {/* Gradient qatlam: Yozuvlar va nishonlar tiniq o'qilishi uchun */}
                    <div style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.05) 50%, rgba(10,15,30,0.75) 100%)',
                      zIndex: 2,
                      pointerEvents: 'none'
                    }} />
                  </>
                ) : (
                  <div className="qurt-sphere-display">
                    <div className="qurt-art-ball main-ball" style={{ background: `radial-gradient(circle at 35% 35%, #ffffff 0%, ${product.color} 50%, #4a3420 100%)` }}></div>
                    <div className="qurt-art-ball sub-ball-1" style={{ background: `radial-gradient(circle at 35% 35%, #ffffff 0%, ${product.color} 60%, #3d2a17 100%)` }}></div>
                    <div className="qurt-art-ball sub-ball-2" style={{ background: `radial-gradient(circle at 35% 35%, #ffffff 0%, ${product.color} 60%, #2f1f10 100%)` }}></div>
                  </div>
                )}

                <div className="product-badge" style={{ borderColor: product.tagColor, color: product.tagColor, zIndex: 3 }}>
                  {product.badge}
                </div>

                {/* O'ng tomon tepada: Mahsulot soni (yashil = bor, qizil = tugagan) */}
                <div style={{
                  position: 'absolute',
                  top: '10px',
                  right: '10px',
                  background: isOutOfStock
                    ? 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)'
                    : 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '4px 9px',
                  borderRadius: '8px',
                  boxShadow: isOutOfStock
                    ? '0 4px 12px rgba(220, 38, 38, 0.45)'
                    : '0 4px 12px rgba(22, 163, 74, 0.45)',
                  zIndex: 4,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  border: isOutOfStock ? '1px solid #fca5a550' : '1px solid #86efac50'
                }}>
                  {isOutOfStock ? "❌ Yo'q (0 ta)" : `✅ ${stockNum} ta qoldi`}
                </div>

                {hasDiscount && (
                  <div style={{
                    position: 'absolute',
                    top: '40px',
                    right: '10px',
                    background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: '800',
                    padding: '3px 8px',
                    borderRadius: '8px',
                    boxShadow: '0 4px 12px rgba(239, 68, 68, 0.4)',
                    letterSpacing: '0.5px',
                    zIndex: 3,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}>
                    🔥 -{discountPercent}% AKSIYA
                  </div>
                )}

                <div className="stock-pill" style={{ zIndex: 3 }}>
                  {isOutOfStock ? 'Omborda tugagan' : product.stockStatus}
                </div>
              </div>

              {/* Product Info */}
              <div className="product-content">
                <div className="product-rating-row">
                  <span className="rating-star">★ {product.rating}</span>
                  <span className="rating-orders">({product.ordersCount} do'kon olgan)</span>
                  <button
                    type="button"
                    className="product-detail-link"
                    onClick={() => setOpenedProduct(product)}
                  >
                    Batafsil →
                  </button>
                </div>

                <h3
                  className="product-title product-card-clickable"
                  onClick={() => setOpenedProduct(product)}
                >
                  {product.name}
                </h3>
                <p
                  className="product-desc product-card-clickable"
                  onClick={() => setOpenedProduct(product)}
                >
                  {product.description}
                </p>

                {/* Packaging Format Selector (Karopka / Pachka / Kiloli) */}
                <div className="format-selector-section">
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
                        className={`format-toggle-btn ${opt.type === activeUnitType ? 'format-active' : ''}`}
                        onClick={() => handleUnitChange(product.id, opt.type, opt.minOrder)}
                      >
                        {opt.type === 'karopka' && '📦 Karopkali'}
                        {opt.type === 'pachka' && '🛍️ Pachkali'}
                        {opt.type === 'kg' && '⚖️ Kiloli'}
                      </button>
                    ))}
                  </div>

                  <div className="format-sublabel-info">
                    ℹ️ {currentOption.sublabel}
                  </div>
                </div>

                {/* Price and Cart Action */}
                <div className="product-card-footer">
                  <div className="price-block">
                    <span className="price-label">
                      {hasDiscount ? '🔥 Chegirmali diller narxi:' : 'Ulgurji diller narxi:'}
                    </span>
                    <div className="price-val">
                      {hasDiscount ? (
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '13px', textDecoration: 'line-through', color: '#94a3b8' }}>
                            {formatMoney(basePrice)}
                          </span>
                          <span style={{ color: '#ef4444', fontWeight: '800' }}>
                            {formatMoney(effectivePrice)}
                          </span>
                        </div>
                      ) : (
                        formatMoney(effectivePrice)
                      )}{' '}
                      <small>/ {currentOption.unit}</small>
                    </div>
                    <span className="min-order-note">
                      Min. zakaz: {currentOption.minOrder} {currentOption.unit}
                    </span>
                  </div>

                  {/* Admin va Diller uchun savat tugmasi ko'rinmasin */}
                  {!(userProfile?.role === 'admin' || userProfile?.role === 'worker') && (
                  <div className="cart-action-wrapper">
                    {currentQty > 0 ? (
                      <div className="card-qty-control">
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => onUpdateQuantity(cartItemKey, currentQty - (currentOption.step || 1))}
                        >
                          <IconMinus size={14} />
                        </button>
                        <span className="qty-count">{currentQty} {currentOption.unit}</span>
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => onUpdateQuantity(cartItemKey, currentQty + (currentOption.step || 1))}
                        >
                          <IconPlus size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="pre-cart-row">
                        {/* Miqdor tanlash: - [soni] + */}
                        <div className="pre-qty-control">
                          <button
                            type="button"
                            className="pre-qty-btn"
                            onClick={() => changeInputQty(product.id, -1, currentOption.step, currentOption.minOrder)}
                          >
                            <IconMinus size={13} />
                          </button>
                          <span className="pre-qty-val">
                            {inputQtys[product.id] ?? currentOption.minOrder} {currentOption.unit}
                          </span>
                          <button
                            type="button"
                            className="pre-qty-btn"
                            onClick={() => changeInputQty(product.id, +1, currentOption.step, currentOption.minOrder)}
                          >
                            <IconPlus size={13} />
                          </button>
                        </div>
                        {/* Savatga tugmasi */}
                        <button
                          type="button"
                          className="btn-add-to-cart"
                          disabled={isOutOfStock}
                          style={isOutOfStock ? { opacity: 0.45, cursor: 'not-allowed', background: '#450a0a', color: '#fca5a5' } : undefined}
                          onClick={() => !isOutOfStock && onAddToCart(
                            product,
                            { ...currentOption, price: effectivePrice, originalPrice: basePrice },
                            inputQtys[product.id] ?? currentOption.minOrder
                          )}
                        >
                          <IconShoppingBag size={16} /> {isOutOfStock ? 'Tugagan' : 'Savatga'}
                        </button>
                      </div>
                    )}
                  </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredProducts.length === 0 && (
        <div className="no-products-state">
          {products.length === 0 ? (
            <p>Hozircha katalogda mahsulot yo'q. Tez orada yangi mahsulotlar qo'shiladi.</p>
          ) : (
            <>
              <p>Ushbu bo'limda mahsulot topilmadi.</p>
              <button className="btn-secondary" onClick={() => { setSelectedCategory('all'); setSearchQuery(''); }}>
                Barcha qurtlarni ko'rsatish
              </button>
            </>
          )}
        </div>
      )}

      {openedProduct && (
        <ProductDetailModal
          product={openedProduct}
          initialUnitType={selectedUnits[openedProduct.id]}
          cart={cart}
          onAddToCart={onAddToCart}
          onUpdateQuantity={onUpdateQuantity}
          onOpenCart={onOpenCart}
          onSelectUnit={handleUnitChange}
          onClose={() => setOpenedProduct(null)}
          userProfile={userProfile}
        />
      )}
    </div>
  );
}
