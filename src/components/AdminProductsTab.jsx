import React, { useState, useRef, useEffect } from 'react';
import { formatMoney } from '../utils/storage';
import { IconPlus, IconTrash, IconClose } from './Icons';

function buildPackageOptionsFromSelection({ hasKaropka, hasPachka, hasKg, priceKaropka, subKaropka, pricePachka, subPachka, priceKg, subKg, existingOptions = [] }) {
  const findExisting = (type) => existingOptions.find(o => o.type === type);
  const options = [];
  if (hasKaropka) {
    const prev = findExisting('karopka');
    options.push({
      type: 'karopka',
      label: prev?.label || '📦 Karopkali (Quti)',
      sublabel: (subKaropka ?? prev?.sublabel) || '1 karopka = 100 dona',
      price: Number(priceKaropka) || prev?.price || 190000,
      unit: 'karopka',
      minOrder: prev?.minOrder || 1,
      step: prev?.step || 1
    });
  }
  if (hasPachka) {
    const prev = findExisting('pachka');
    options.push({
      type: 'pachka',
      label: prev?.label || '🛍️ Pachkali (Blok)',
      sublabel: (subPachka ?? prev?.sublabel) || '1 pachka = 20 dona',
      price: Number(pricePachka) || prev?.price || 45000,
      unit: 'pachka',
      minOrder: prev?.minOrder || 2,
      step: prev?.step || 1
    });
  }
  if (hasKg) {
    const prev = findExisting('kg');
    options.push({
      type: 'kg',
      label: prev?.label || '⚖️ Kiloli (Vesovoy)',
      sublabel: (subKg ?? prev?.sublabel) || 'Kiloli qopda',
      price: Number(priceKg) || prev?.price || 42000,
      unit: 'kg',
      minOrder: prev?.minOrder || 3,
      step: prev?.step || 1
    });
  }
  return options;
}

function FormatToggleButtons({ hasKaropka, hasPachka, hasKg, onToggle }) {
  const items = [
    { key: 'hasKaropka', label: '📦 Karopkali', active: hasKaropka },
    { key: 'hasPachka', label: '🛍️ Pachkali', active: hasPachka },
    { key: 'hasKg', label: '⚖️ Kiloli', active: hasKg },
  ];
  const activeCount = items.filter(i => i.active).length;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <label style={{ ...labelStyle, marginBottom: 0, color: '#38bdf8' }}>
          Qaysi turlarda sotiladi? (Tugma orqali tanlang) *
        </label>
        <span style={{ fontSize: '11px', color: '#94a3b8' }}>
          {activeCount} ta tur tanlandi
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
        {items.map(it => (
          <button
            key={it.key}
            type="button"
            onClick={() => {
              if (it.active && activeCount <= 1) {
                alert("Kamida 1 ta o'lchov turi (Karopkali, Pachkali yoki Kiloli) tanlangan bo'lishi shart!");
                return;
              }
              onToggle(it.key, !it.active);
            }}
            style={{
              padding: '9px 6px',
              borderRadius: '9px',
              border: it.active ? '1.5px solid #f59e0b' : '1px solid #334155',
              background: it.active ? 'rgba(245, 158, 11, 0.18)' : '#0f172a',
              color: it.active ? '#fbbf24' : '#64748b',
              fontSize: '12px',
              fontWeight: it.active ? '800' : '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              transition: 'all 0.15s'
            }}
          >
            <span>{it.active ? '✅' : '➕'}</span>
            <span>{it.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Tahrirlash Modali ──────────────────────────────────────────────────────────
function EditProductModal({ product, onSave, onClose }) {
  const existingKaropka = product.packageOptions?.find(o => o.type === 'karopka');
  const existingPachka = product.packageOptions?.find(o => o.type === 'pachka');
  const existingKg = product.packageOptions?.find(o => o.type === 'kg');

  const [form, setForm] = useState({
    name: product.name || '',
    badge: product.badge || '',
    description: product.description || '',
    discountPercent: product.discountPercent || 0,
    stockCount: product.stockCount ?? '',
    hasKaropka: Boolean(existingKaropka),
    hasPachka: Boolean(existingPachka),
    hasKg: Boolean(existingKg),
    priceKaropka: existingKaropka?.price || 190000,
    subKaropka: existingKaropka?.sublabel || '1 karopka = 100 dona',
    pricePachka: existingPachka?.price || 45000,
    subPachka: existingPachka?.sublabel || '1 pachka = 20 dona',
    priceKg: existingKg?.price || 42000,
    subKg: existingKg?.sublabel || 'Kiloli qopda',
    xatolik: '',
  });

  const handleSave = (e) => {
    e.preventDefault();
    const updatedOptions = buildPackageOptionsFromSelection({
      hasKaropka: form.hasKaropka,
      hasPachka: form.hasPachka,
      hasKg: form.hasKg,
      priceKaropka: form.priceKaropka,
      subKaropka: form.subKaropka,
      pricePachka: form.pricePachka,
      subPachka: form.subPachka,
      priceKg: form.priceKg,
      subKg: form.subKg,
      existingOptions: product.packageOptions || [],
    });
    if (updatedOptions.length === 0) {
      alert("Kamida 1 ta o'lchov turini tanlang!");
      return;
    }
    onSave(product.id, {
      name: form.name.trim() || product.name,
      badge: form.badge.trim() || product.badge,
      description: form.description.trim() || product.description,
      discountPercent: Number(form.discountPercent) || 0,
      stockCount: form.stockCount === '' ? (product.stockCount ?? null) : Number(form.stockCount),
      xatolik: form.xatolik.trim() || null,
      packageOptions: updatedOptions,
    });
    onClose();
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
      onClick={onClose}>
      <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '16px', width: '100%', maxWidth: '520px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 60px rgba(0,0,0,0.9)', overflow: 'hidden' }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#fbbf24' }}>✏️ Mahsulotni Tahrirlash</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><IconClose size={20} /></button>
        </div>
        <form onSubmit={handleSave} style={{ padding: '18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={labelStyle}>Mahsulot Nomi</label>
            <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} style={inputStyle} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={labelStyle}>Nishon (Badge)</label>
              <input type="text" value={form.badge} onChange={e => setForm({ ...form, badge: e.target.value })} style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Chegirma (%)</label>
              <input type="number" min="0" max="90" value={form.discountPercent} onChange={e => setForm({ ...form, discountPercent: e.target.value })} style={inputStyle} />
            </div>
          </div>
          <div>
            <label style={labelStyle}>Tavsif</label>
            <textarea rows="2" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} style={{ ...inputStyle, resize: 'none' }} />
          </div>

          {/* Stok soni */}
          <div style={{ background: '#020617', borderRadius: '10px', padding: '12px', border: '1px solid #22c55e30' }}>
            <label style={{ ...labelStyle, color: '#4ade80' }}>📦 Ombordagi Mahsulot Soni (karopka)</label>
            <input type="number" min="0" placeholder="Masalan: 50" value={form.stockCount} onChange={e => setForm({ ...form, stockCount: e.target.value })} style={{ ...inputStyle, borderColor: '#22c55e50' }} />
          </div>

          {/* Xatolik sababi */}
          <div style={{ background: '#1a0a0a', borderRadius: '10px', padding: '12px', border: '1px solid #ef444440' }}>
            <label style={{ ...labelStyle, color: '#f87171' }}>⚠️ Xatolikni yozing (O'zgartirish sababi) *</label>
            <textarea rows="2" required placeholder="Xatolik sababini yozing (masalan: Narx yoki son noto'g'ri kiritilgan edi)..." value={form.xatolik} onChange={e => setForm({ ...form, xatolik: e.target.value })} style={{ ...inputStyle, resize: 'none', borderColor: '#ef444450' }} />
          </div>

          {/* Formatlar va Narxlar */}
          <div style={{ background: '#020617', padding: '12px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <FormatToggleButtons
              hasKaropka={form.hasKaropka}
              hasPachka={form.hasPachka}
              hasKg={form.hasKg}
              onToggle={(key, val) => setForm(prev => ({ ...prev, [key]: val }))}
            />
            <div style={{ fontSize: '12px', fontWeight: '700', color: '#38bdf8' }}>💰 Tanlangan Formatlar Narxlari (so'm)</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {form.hasKaropka && (
                <>
                  <div><label style={labelStyle}>📦 Karopka narxi</label><input type="number" value={form.priceKaropka} onChange={e => setForm({ ...form, priceKaropka: e.target.value })} style={inputStyle} /></div>
                  <div><label style={labelStyle}>Karopka sig'imi</label><input type="text" value={form.subKaropka} onChange={e => setForm({ ...form, subKaropka: e.target.value })} style={inputStyle} /></div>
                </>
              )}
              {form.hasPachka && (
                <>
                  <div><label style={labelStyle}>🛍️ Pachka narxi</label><input type="number" value={form.pricePachka} onChange={e => setForm({ ...form, pricePachka: e.target.value })} style={inputStyle} /></div>
                  <div><label style={labelStyle}>Pachka sig'imi</label><input type="text" value={form.subPachka} onChange={e => setForm({ ...form, subPachka: e.target.value })} style={inputStyle} /></div>
                </>
              )}
              {form.hasKg && (
                <>
                  <div><label style={labelStyle}>⚖️ Kiloli narxi</label><input type="number" value={form.priceKg} onChange={e => setForm({ ...form, priceKg: e.target.value })} style={inputStyle} /></div>
                  <div><label style={labelStyle}>Kiloli sig'imi</label><input type="text" value={form.subKg} onChange={e => setForm({ ...form, subKg: e.target.value })} style={inputStyle} /></div>
                </>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '6px' }}>
            <button type="button" onClick={onClose} style={{ background: '#1e293b', color: '#94a3b8', border: 'none', borderRadius: '8px', padding: '10px 18px', fontSize: '13px', cursor: 'pointer' }}>Bekor</button>
            <button type="submit" style={{ background: '#d97706', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 22px', fontSize: '13px', fontWeight: '800', cursor: 'pointer' }}>💾 Saqlash</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Stok Qo'shish Modali ───────────────────────────────────────────────────────
function AddStockModal({ product, onAdd, onClose }) {
  const [qty, setQty] = useState('');
  const handleSubmit = (e) => {
    e.preventDefault();
    const n = Number(qty);
    if (!n || n <= 0) return;
    onAdd(product.id, n);
    onClose();
  };
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
      onClick={onClose}>
      <div style={{ background: '#0f172a', border: '1px solid #22c55e50', borderRadius: '16px', width: '100%', maxWidth: '380px', boxShadow: '0 25px 60px rgba(0,0,0,0.9)', overflow: 'hidden' }}
        onClick={e => e.stopPropagation()}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#4ade80' }}>➕ Stokni To'ldirish</h3>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>{product.name}</p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><IconClose size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ background: '#020617', borderRadius: '10px', padding: '12px', textAlign: 'center' }}>
            <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '4px' }}>Hozirgi stok</div>
            <div style={{ fontSize: '28px', fontWeight: '900', color: (product.stockCount ?? null) === null ? '#64748b' : Number(product.stockCount) > 0 ? '#4ade80' : '#ef4444' }}>
              {(product.stockCount ?? null) === null ? '—' : `${product.stockCount} karopka`}
            </div>
          </div>
          <div>
            <label style={{ ...labelStyle, color: '#4ade80' }}>Qancha qo'shish? (karopka)</label>
            <input
              type="number" min="1" required autoFocus
              placeholder="Masalan: 20"
              value={qty} onChange={e => setQty(e.target.value)}
              style={{ ...inputStyle, borderColor: '#22c55e60', fontSize: '18px', textAlign: 'center', fontWeight: '700' }}
            />
          </div>
          {qty && Number(qty) > 0 && (
            <div style={{ background: '#14532d30', borderRadius: '8px', padding: '10px', textAlign: 'center', border: '1px solid #22c55e30' }}>
              <span style={{ color: '#86efac', fontSize: '13px' }}>Yangi stok: </span>
              <span style={{ color: '#4ade80', fontSize: '16px', fontWeight: '800' }}>
                {(Number(product.stockCount) || 0) + Number(qty)} karopka
              </span>
            </div>
          )}
          <div style={{ display: 'flex', gap: '10px' }}>
            <button type="button" onClick={onClose} style={{ flex: 1, background: '#1e293b', color: '#94a3b8', border: 'none', borderRadius: '8px', padding: '10px', fontSize: '13px', cursor: 'pointer' }}>Bekor</button>
            <button type="submit" style={{ flex: 2, background: 'linear-gradient(135deg,#16a34a,#15803d)', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px', fontSize: '14px', fontWeight: '800', cursor: 'pointer' }}>✅ Qo'shish</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Asosiy komponent ───────────────────────────────────────────────────────────
export default function AdminProductsTab({ products, onAddProduct, onDeleteProduct, onUpdateDiscount, onUpdateStock, onEditProduct }) {
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingDiscountId, setEditingDiscountId] = useState(null);
  const [customDiscountVal, setCustomDiscountVal] = useState('');
  const [editingProduct, setEditingProduct] = useState(null);   // tahrirlash
  const [stockProduct, setStockProduct] = useState(null);        // stok qo'shish

  useEffect(() => {
    if (isAddModalOpen || editingProduct || stockProduct) {
      document.body.classList.add('modal-open');
      return () => document.body.classList.remove('modal-open');
    }
  }, [isAddModalOpen, editingProduct, stockProduct]);

  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const [newProduct, setNewProduct] = useState({
    name: '', category: 'shor', badge: 'Yangi', description: '',
    image: '', color: '#e8ded1', tagColor: '#c28938',
    rating: 5.0, ordersCount: 0, stockStatus: 'Omborda yetarli',
    discountPercent: 0, stockCount: '',
    hasKaropka: true, hasPachka: true, hasKg: true,
    priceKaropka: 190000, subKaropka: '1 karopka = 100 dona',
    pricePachka: 45000, subPachka: '1 pachka = 20 dona',
    priceKg: 42000, subKg: 'Kiloli qopda'
  });

  const filtered = products.filter(p => {
    const matchCat = filterCategory === 'all' ||
      (filterCategory === 'discount' ? (p.discountPercent > 0) : p.category === filterCategory);
    const matchSearch = !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description?.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const discountCount = products.filter(p => (Number(p.discountPercent) || 0) > 0).length;

  const processImageFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { alert("Iltimos, faqat rasm faylini tanlang!"); return; }
    if (file.size > 5 * 1024 * 1024) { alert("Rasm hajmi juda katta (maks 5 MB)."); return; }
    const reader = new FileReader();
    reader.onload = (event) => setNewProduct(prev => ({ ...prev, image: event.target.result }));
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); };
  const handleDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); };
  const handleDrop = (e) => {
    e.preventDefault(); e.stopPropagation(); setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) processImageFile(file);
  };
  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
  };

  const handleCreateProduct = (e) => {
    e.preventDefault();
    if (!newProduct.name.trim()) { alert("Iltimos, mahsulot nomini kiriting!"); return; }
    const packageOptions = buildPackageOptionsFromSelection({
      hasKaropka: newProduct.hasKaropka,
      hasPachka: newProduct.hasPachka,
      hasKg: newProduct.hasKg,
      priceKaropka: newProduct.priceKaropka,
      subKaropka: newProduct.subKaropka,
      pricePachka: newProduct.pricePachka,
      subPachka: newProduct.subPachka,
      priceKg: newProduct.priceKg,
      subKg: newProduct.subKg,
    });
    if (packageOptions.length === 0) {
      alert("Kamida 1 ta o'lchov turini tanlang!");
      return;
    }
    const created = {
      id: `qurt-${Date.now()}`,
      name: newProduct.name.trim(),
      category: newProduct.category,
      badge: newProduct.badge.trim() || 'Sara Mahsulot',
      description: newProduct.description.trim() || "Tabiiy va sara Samarqand qurtlari.",
      image: newProduct.image || '',
      color: newProduct.color,
      tagColor: newProduct.tagColor,
      rating: 5.0, ordersCount: 0,
      stockStatus: newProduct.stockStatus,
      discountPercent: Number(newProduct.discountPercent) || 0,
      stockCount: newProduct.stockCount === '' ? null : Number(newProduct.stockCount),
      packageOptions
    };
    onAddProduct(created);
    setIsAddModalOpen(false);
    setNewProduct({ name: '', category: 'shor', badge: 'Yangi', description: '', image: '', color: '#e8ded1', tagColor: '#c28938', rating: 5.0, ordersCount: 0, stockStatus: 'Omborda yetarli', discountPercent: 0, stockCount: '', hasKaropka: true, hasPachka: true, hasKg: true, priceKaropka: 190000, subKaropka: '1 karopka = 100 dona', pricePachka: 45000, subPachka: '1 pachka = 20 dona', priceKg: 42000, subKg: 'Kiloli qopda' });
  };

  const handleApplyDiscount = (productId, percent) => {
    onUpdateDiscount(productId, Number(percent) || 0);
    setEditingDiscountId(null);
    setCustomDiscountVal('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', background: '#020617', color: '#f1f5f9' }}>

      {/* Modalar */}
      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          onSave={onEditProduct}
          onClose={() => setEditingProduct(null)}
        />
      )}
      {stockProduct && (
        <AddStockModal
          product={stockProduct}
          onAdd={onUpdateStock}
          onClose={() => setStockProduct(null)}
        />
      )}

      {/* ── Yuqori statistika ── */}
      <div style={{ padding: '14px 20px', background: '#0f172a', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>Jami Mahsulotlar</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#38bdf8' }}>{products.length} xil</div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>🔥 Chegirmadagilar</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#ef4444' }}>{discountCount} ta aksiyada</div>
          </div>
          <div>
            <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>📦 Ombor</div>
            <div style={{ fontSize: '18px', fontWeight: '800', color: '#4ade80' }}>
              {products.filter(p => (p.stockCount ?? null) !== null && Number(p.stockCount) > 0).length} ta bor
            </div>
          </div>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          style={{ background: 'linear-gradient(135deg,#2563eb,#1d4ed8)', color: '#fff', border: 'none', borderRadius: '10px', padding: '10px 18px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 14px rgba(37,99,235,0.35)' }}
        >
          <IconPlus size={16} /> Yangi Mahsulot Qo'shish
        </button>
      </div>

      {/* ── Filtrlash ── */}
      <div style={{ padding: '12px 20px', borderBottom: '1px solid #1e293b', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', background: '#0a0f1e' }}>
        <div style={{ flex: '1', minWidth: '220px' }}>
          <input type="text" placeholder="🔍 Mahsulot nomi, ta'mi bo'yicha qidiring..." value={search} onChange={e => setSearch(e.target.value)}
            style={{ width: '100%', padding: '9px 14px', background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f8fafc', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[{ id: 'all', label: 'Barchasi' }, { id: 'discount', label: '🔥 Chegirmalar' }, { id: 'shor', label: "Sho'r" }, { id: 'dudlangan', label: 'Dudlangan' }, { id: 'achchiq', label: 'Achchiq' }, { id: 'ziravorli', label: 'Ziravorli' }].map(f => (
            <button key={f.id} onClick={() => setFilterCategory(f.id)}
              style={{ background: filterCategory === f.id ? (f.id === 'discount' ? '#991b1b' : '#1d4ed8') : '#1e293b', color: filterCategory === f.id ? '#fff' : '#94a3b8', border: 'none', borderRadius: '8px', padding: '6px 12px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Mahsulotlar ro'yxati ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
            <span style={{ fontSize: '48px', display: 'block', marginBottom: '12px' }}>📦</span>
            <p style={{ fontSize: '16px', fontWeight: '600' }}>Mos keladigan mahsulot topilmadi</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%,280px),1fr))', gap: '16px' }}>
            {filtered.map(product => {
              const discount = Number(product.discountPercent) || 0;
              const hasDiscount = discount > 0;
              const karopkaOpt = product.packageOptions?.find(o => o.type === 'karopka');
              const pachkaOpt = product.packageOptions?.find(o => o.type === 'pachka');
              const kgOpt = product.packageOptions?.find(o => o.type === 'kg');
              const stockNum = (product.stockCount !== null && product.stockCount !== undefined) ? Number(product.stockCount) : 0;
              const inStock = stockNum > 0;

              return (
                <div key={product.id} style={{ background: '#0f172a', border: hasDiscount ? '1.5px solid #ef444460' : '1px solid #1e293b', borderRadius: '14px', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 4px 20px rgba(0,0,0,0.25)', position: 'relative' }}>

                  {/* ── Stok ko'rsatkichi va tezkor tugmalar (alohida tepa qator — ustma-ust tushmaydi) ── */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px', paddingBottom: '8px', borderBottom: '1px solid #1e293b' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        onClick={() => setStockProduct(product)}
                        title="Mahsulot sonini qo'shish"
                        style={{ background: '#14532d', color: '#4ade80', border: '1px solid #22c55e60', borderRadius: '6px', padding: '3px 9px', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: '800' }}>
                        + Qo'shish
                      </button>
                      <button
                        onClick={() => setEditingProduct(product)}
                        title="Xatolikni to'g'irlash / Tahrirlash"
                        style={{ background: '#78350f', color: '#fcd34d', border: '1px solid #f59e0b50', borderRadius: '6px', padding: '3px 9px', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: '700' }}>
                        ✏️
                      </button>
                    </div>
                    <div style={{ background: inStock ? '#14532d' : '#450a0a', color: inStock ? '#4ade80' : '#f87171', border: `1px solid ${inStock ? '#22c55e40' : '#ef444440'}`, borderRadius: '6px', padding: '3px 9px', fontSize: '11px', fontWeight: '800', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {inStock ? `✅ ${stockNum} ta qoldi` : "❌ Yo'q (0 ta)"}
                    </div>
                  </div>

                  {/* Mahsulot header */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {product.image ? (
                          <img src={product.image} alt={product.name} style={{ width: '46px', height: '46px', borderRadius: '10px', objectFit: 'cover', border: '1.5px solid #3b82f6', flexShrink: 0 }} />
                        ) : (
                          <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: `radial-gradient(circle at 35% 35%, #ffffff 0%, ${product.color || '#d87a55'} 60%, #1e1810 100%)`, boxShadow: '0 4px 10px rgba(0,0,0,0.5)', flexShrink: 0 }} />
                        )}
                        <div>
                          <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#f8fafc' }}>{product.name}</h4>
                          <span style={{ fontSize: '11px', color: '#94a3b8' }}>{product.badge || 'Standart'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Xatolik izohi (agar bo'lsa) */}
                    {product.xatolik && (
                      <div style={{ background: '#1a0a0a', border: '1px solid #ef444430', borderRadius: '8px', padding: '8px 10px', marginBottom: '10px', fontSize: '11px', color: '#fca5a5' }}>
                        ⚠️ <strong>O'zgartirish sababi:</strong> {product.xatolik}
                      </div>
                    )}

                    <p style={{ fontSize: '12px', color: '#94a3b8', lineHeight: '1.4', margin: '0 0 12px 0' }}>{product.description}</p>

                    {/* Narxlar */}
                    <div style={{ background: '#020617', padding: '10px 12px', borderRadius: '10px', marginBottom: '12px' }}>
                      <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', marginBottom: '6px', textTransform: 'uppercase' }}>Narxlar ro'yxati:</div>
                      {karopkaOpt && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                          <span style={{ color: '#cbd5e1' }}>📦 Karopkali:</span>
                          <span style={{ fontWeight: '700', color: hasDiscount ? '#ef4444' : '#fbbf24' }}>
                            {hasDiscount && <span style={{ textDecoration: 'line-through', color: '#64748b', marginRight: '6px', fontSize: '11px' }}>{formatMoney(karopkaOpt.price)}</span>}
                            {formatMoney(hasDiscount ? Math.round(karopkaOpt.price * (100 - discount) / 100) : karopkaOpt.price)}
                          </span>
                        </div>
                      )}
                      {pachkaOpt && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                          <span style={{ color: '#cbd5e1' }}>🛍️ Pachkali:</span>
                          <span style={{ fontWeight: '700', color: hasDiscount ? '#ef4444' : '#fbbf24' }}>
                            {hasDiscount && <span style={{ textDecoration: 'line-through', color: '#64748b', marginRight: '6px', fontSize: '11px' }}>{formatMoney(pachkaOpt.price)}</span>}
                            {formatMoney(hasDiscount ? Math.round(pachkaOpt.price * (100 - discount) / 100) : pachkaOpt.price)}
                          </span>
                        </div>
                      )}
                      {kgOpt && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                          <span style={{ color: '#cbd5e1' }}>⚖️ Kiloli (1 kg):</span>
                          <span style={{ fontWeight: '700', color: hasDiscount ? '#ef4444' : '#fbbf24' }}>
                            {hasDiscount && <span style={{ textDecoration: 'line-through', color: '#64748b', marginRight: '6px', fontSize: '11px' }}>{formatMoney(kgOpt.price)}</span>}
                            {formatMoney(hasDiscount ? Math.round(kgOpt.price * (100 - discount) / 100) : kgOpt.price)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ── Chegirma va boshqaruv ── */}
                  <div style={{ borderTop: '1px solid #1e293b', paddingTop: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '700' }}>🏷️ Chegirma:</span>
                      {hasDiscount && (
                        <button onClick={() => handleApplyDiscount(product.id, 0)} style={{ background: 'none', border: 'none', color: '#f87171', fontSize: '11px', cursor: 'pointer', textDecoration: 'underline' }}>Bekor qilish</button>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '10px' }}>
                      {[5, 10, 15, 20, 25, 30].map(pct => (
                        <button key={pct} onClick={() => handleApplyDiscount(product.id, pct)}
                          style={{ background: discount === pct ? '#ef4444' : '#1e293b', color: discount === pct ? '#fff' : '#cbd5e1', border: '1px solid #334155', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>
                          {pct}%
                        </button>
                      ))}
                      <button onClick={() => { setEditingDiscountId(editingDiscountId === product.id ? null : product.id); setCustomDiscountVal(discount ? String(discount) : ''); }}
                        style={{ background: editingDiscountId === product.id ? '#3b82f6' : '#1e293b', color: '#93c5fd', border: '1px solid #3b82f640', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>
                        ✏️ Boshqa %
                      </button>
                    </div>
                    {editingDiscountId === product.id && (
                      <div style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
                        <input type="number" placeholder="Foiz (%)" value={customDiscountVal} onChange={e => setCustomDiscountVal(e.target.value)} min="0" max="90"
                          style={{ width: '80px', padding: '6px 8px', background: '#020617', border: '1px solid #3b82f6', borderRadius: '6px', color: '#fff', fontSize: '12px' }} />
                        <button onClick={() => handleApplyDiscount(product.id, customDiscountVal)}
                          style={{ background: '#2563eb', color: '#fff', border: 'none', borderRadius: '6px', padding: '6px 12px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>
                          Saqlash
                        </button>
                      </div>
                    )}

                    {/* Tahrirlash va O'chirish tugmalari */}
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '6px' }}>
                      <button
                        onClick={() => setEditingProduct(product)}
                        style={{ background: '#78350f', color: '#fcd34d', border: 'none', borderRadius: '8px', padding: '6px 12px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        ✏️ Tahrirlash
                      </button>
                      <button
                        onClick={() => { if (window.confirm(`"${product.name}" mahsuloti o'chirilsinmi?`)) onDeleteProduct(product.id); }}
                        style={{ background: '#450a0a', color: '#fca5a5', border: 'none', borderRadius: '8px', padding: '6px 12px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <IconTrash size={13} /> O'chirish
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Yangi Mahsulot Qo'shish Modali ── */}
      {isAddModalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }} onClick={() => setIsAddModalOpen(false)}>
          <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '16px', width: '100%', maxWidth: '560px', maxHeight: '92vh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 60px rgba(0,0,0,0.8)', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '800', color: '#f8fafc' }}>📦 Yangi Qurt Mahsulotini Qo'shish</h3>
              <button onClick={() => setIsAddModalOpen(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><IconClose size={20} /></button>
            </div>
            <form onSubmit={handleCreateProduct} style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={labelStyle}>Mahsulot Nomi *</label>
                <input type="text" required placeholder="Masalan: Samarqand Klassik Sho'r Qurt" value={newProduct.name} onChange={e => setNewProduct({ ...newProduct, name: e.target.value })} style={inputStyle} />
              </div>

              {/* Rasm yuklash */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', color: '#38bdf8', fontWeight: '700' }}>📸 Mahsulot Rasmi</label>
                {newProduct.image ? (
                  <div style={{ position: 'relative', background: '#020617', border: '2px solid #3b82f6', borderRadius: '14px', overflow: 'hidden' }}>
                    <div style={{ position: 'relative', width: '100%', height: '150px', overflow: 'hidden' }}>
                      <img src={newProduct.image} alt="Rasm" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                    <div style={{ padding: '8px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0a0f1e' }}>
                      <label style={{ background: '#1e293b', color: '#38bdf8', border: '1px solid #38bdf840', borderRadius: '8px', padding: '5px 12px', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}>
                        🔄 Boshqa rasm <input type="file" accept="image/*" onChange={handleFileSelect} style={{ display: 'none' }} ref={fileInputRef} />
                      </label>
                      <button type="button" onClick={() => setNewProduct(prev => ({ ...prev, image: '' }))} style={{ background: '#450a0a', color: '#fca5a5', border: 'none', borderRadius: '8px', padding: '5px 12px', fontSize: '12px', cursor: 'pointer' }}>🗑️ O'chirish</button>
                    </div>
                  </div>
                ) : (
                  <div onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop} onClick={() => fileInputRef.current?.click()}
                    style={{ border: isDragging ? '2px dashed #22c55e' : '2px dashed #3b82f6', background: isDragging ? 'rgba(34,197,94,0.1)' : '#020617', borderRadius: '14px', padding: '20px', textAlign: 'center', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} style={{ display: 'none' }} />
                    <div style={{ fontSize: '28px' }}>{isDragging ? '📥' : '🖼️'}</div>
                    <div style={{ fontSize: '12px', color: '#94a3b8' }}>Bosing yoki rasmni tashlang (Drag & Drop)</div>
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Kategoriya</label>
                  <select value={newProduct.category} onChange={e => setNewProduct({ ...newProduct, category: e.target.value })} style={inputStyle}>
                    <option value="shor">Sho'r Qurt</option>
                    <option value="dudlangan">Dudlangan</option>
                    <option value="achchiq">Achchiq / Spicy</option>
                    <option value="ziravorli">Ziravorli & Rayhonli</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Nishon (Badge)</label>
                  <input type="text" placeholder="Eng Ko'p Sotiladigan" value={newProduct.badge} onChange={e => setNewProduct({ ...newProduct, badge: e.target.value })} style={inputStyle} />
                </div>
              </div>

              <div>
                <label style={labelStyle}>Tavsif</label>
                <textarea rows="2" placeholder="Mahsulot ta'mi, suzmasi..." value={newProduct.description} onChange={e => setNewProduct({ ...newProduct, description: e.target.value })} style={{ ...inputStyle, resize: 'none' }} />
              </div>

              {/* Stok soni — YANGI */}
              <div style={{ background: '#0a1f0e', border: '1px solid #22c55e30', borderRadius: '10px', padding: '12px' }}>
                <label style={{ ...labelStyle, color: '#4ade80' }}>📦 Boshlang'ich Stok Soni (karopka) — ixtiyoriy</label>
                <input type="number" min="0" placeholder="Masalan: 100 (bo'sh qoldiring — aniqlanmagan)" value={newProduct.stockCount} onChange={e => setNewProduct({ ...newProduct, stockCount: e.target.value })} style={{ ...inputStyle, borderColor: '#22c55e40' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>Boshlang'ich Chegirma (%)</label>
                  <input type="number" min="0" max="90" placeholder="0" value={newProduct.discountPercent} onChange={e => setNewProduct({ ...newProduct, discountPercent: e.target.value })} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Shar Rangi</label>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input type="color" value={newProduct.color} onChange={e => setNewProduct({ ...newProduct, color: e.target.value })} style={{ width: '38px', height: '38px', border: 'none', borderRadius: '8px', cursor: 'pointer' }} />
                    <span style={{ fontSize: '12px', color: '#cbd5e1' }}>{newProduct.color}</span>
                  </div>
                </div>
              </div>

              {/* Mavjud turlar va Narxlar */}
              <div style={{ background: '#020617', padding: '12px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <FormatToggleButtons
                  hasKaropka={newProduct.hasKaropka}
                  hasPachka={newProduct.hasPachka}
                  hasKg={newProduct.hasKg}
                  onToggle={(key, val) => setNewProduct(prev => ({ ...prev, [key]: val }))}
                />
                <div style={{ fontSize: '12px', fontWeight: '700', color: '#38bdf8' }}>💰 Tanlangan Formatlar Bo'yicha Ulgurji Narxlar (so'm)</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {newProduct.hasKaropka && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px,1fr))', gap: '10px' }}>
                      <div><label style={labelStyle}>📦 Karopkali Narxi</label><input type="number" value={newProduct.priceKaropka} onChange={e => setNewProduct({ ...newProduct, priceKaropka: e.target.value })} style={inputStyle} /></div>
                      <div><label style={labelStyle}>Karopka Sig'imi</label><input type="text" value={newProduct.subKaropka} onChange={e => setNewProduct({ ...newProduct, subKaropka: e.target.value })} style={inputStyle} /></div>
                    </div>
                  )}
                  {newProduct.hasPachka && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px,1fr))', gap: '10px' }}>
                      <div><label style={labelStyle}>🛍️ Pachkali Narxi</label><input type="number" value={newProduct.pricePachka} onChange={e => setNewProduct({ ...newProduct, pricePachka: e.target.value })} style={inputStyle} /></div>
                      <div><label style={labelStyle}>Pachka Sig'imi</label><input type="text" value={newProduct.subPachka} onChange={e => setNewProduct({ ...newProduct, subPachka: e.target.value })} style={inputStyle} /></div>
                    </div>
                  )}
                  {newProduct.hasKg && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px,1fr))', gap: '10px' }}>
                      <div><label style={labelStyle}>⚖️ Kiloli Narxi (1 kg)</label><input type="number" value={newProduct.priceKg} onChange={e => setNewProduct({ ...newProduct, priceKg: e.target.value })} style={inputStyle} /></div>
                      <div><label style={labelStyle}>Kiloli Sig'imi</label><input type="text" value={newProduct.subKg} onChange={e => setNewProduct({ ...newProduct, subKg: e.target.value })} style={inputStyle} /></div>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button type="button" onClick={() => setIsAddModalOpen(false)} style={{ background: '#1e293b', color: '#94a3b8', border: 'none', borderRadius: '8px', padding: '10px 18px', fontSize: '13px', cursor: 'pointer' }}>Bekor Qilish</button>
                <button type="submit" style={{ background: '#2563eb', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 22px', fontSize: '13px', fontWeight: '700', cursor: 'pointer' }}>Qo'shish va Saqlash</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const labelStyle = {
  display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '5px', fontWeight: '600'
};

const inputStyle = {
  width: '100%', padding: '9px 12px', background: '#1e293b', border: '1px solid #334155',
  borderRadius: '8px', color: '#f8fafc', fontSize: '13px', outline: 'none', boxSizing: 'border-box'
};
