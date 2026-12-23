import React, { useState, useMemo, useEffect } from 'react';
import { IconClose, IconClock, IconPhone, IconMapPin, IconExternalLink } from './Icons';
import { formatMoney, formatTimeAgo } from '../utils/storage';

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export default function OrderHistoryModal({
  isOpen,
  onClose,
  orders = [],
  userRole = 'client', // 'admin' | 'worker' | 'client'
  currentUser = null
}) {
  const [filterPeriod, setFilterPeriod] = useState('all_history');
  const [search, setSearch] = useState('');

  // Modal ochiq bo'lganda scroll to'xtatish
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('modal-open');
      return () => document.body.classList.remove('modal-open');
    }
  }, [isOpen]);

  const now = Date.now();

  // Telefon raqamlarini tozalash (faqat raqamlar qoladi)
  const cleanPhone = (p) => (p || '').replace(/\D/g, '');

  // Admin yoki Diller ekanligini aniqlash
  // MUHIM: faqat props'dan keladigan ma'lumotga ishonish kerak!
  // sessionStorage'ni tekshirish XATO - admin sessiyasi qolgan bo'lishi mumkin
  const isStaff = userRole === 'admin' || userRole === 'worker';

  // 1. BUYURTMALARNI AJRATISH:
  // Admin va Diller uchun -> HAMMANING buyurtmalari turadi
  // Mijoz uchun -> FAQAT O'ZINING buyurtmalari (birovniki aslo ko'rinmaydi!)
  const accessibleOrders = useMemo(() => {
    const list = Array.isArray(orders) ? orders : [];

    // Admin va Diller: hammaning buyurtmalari
    if (isStaff) {
      return list;
    }

    // Mijoz: faqat o'zining buyurtmalari
    if (currentUser) {
      const uPhone = cleanPhone(currentUser.phone);
      const uEmail = (currentUser.email || '').toLowerCase().trim();
      const uName = (currentUser.name || '').toLowerCase().trim();

      return list.filter(o => {
        const oPhone = cleanPhone(o.phone);
        const oEmail = (o.userEmail || '').toLowerCase().trim();
        const oContact = (o.contactPerson || '').toLowerCase().trim();
        const oShop = (o.shopName || '').toLowerCase().trim();

        const matchPhone = uPhone && oPhone && (oPhone === uPhone || oPhone.endsWith(uPhone) || uPhone.endsWith(oPhone));
        const matchEmail = uEmail && oEmail && oEmail === uEmail;
        const matchName = uName && (oContact.includes(uName) || oShop.includes(uName));

        return matchPhone || matchEmail || matchName;
      });
    }

    return [];
  }, [orders, isStaff, currentUser]);

  // 2. Vaqt va holat bo'yicha saralash
  const filteredOrders = useMemo(() => {
    const q = search.toLowerCase().trim();

    return accessibleOrders.filter(order => {
      const orderTime = new Date(order.createdAt).getTime();
      const ageMs = !isNaN(orderTime) ? (now - orderTime) : 0;
      const isOlderThanWeek = ageMs > ONE_WEEK_MS;

      // Staff uchun qo'shimcha filtrlar
      let matchPeriod = true;
      if (isStaff) {
        if (filterPeriod === 'older_week') {
          matchPeriod = isOlderThanWeek;
        } else if (filterPeriod === 'delivered') {
          matchPeriod = order.status === 'yetkazildi';
        } else if (filterPeriod === 'cancelled') {
          matchPeriod = order.status === 'bekor_qilindi';
        } else if (filterPeriod === 'recent_week') {
          matchPeriod = !isOlderThanWeek;
        } else if (filterPeriod === 'all_history') {
          matchPeriod = true;
        }
      }

      // Qidiruv
      const matchSearch = !q ||
        order.shopName?.toLowerCase().includes(q) ||
        order.id?.toLowerCase().includes(q) ||
        order.contactPerson?.toLowerCase().includes(q) ||
        order.phone?.includes(q) ||
        order.address?.toLowerCase().includes(q);

      return matchPeriod && matchSearch;
    });
  }, [accessibleOrders, isStaff, filterPeriod, search, now]);

  // Statistika
  const totalSumFiltered = filteredOrders.reduce((sum, o) => sum + (Number(o.totalSum) || 0), 0);
  const deliveredCount = accessibleOrders.filter(o => o.status === 'yetkazildi').length;
  const cancelledCount = accessibleOrders.filter(o => o.status === 'bekor_qilindi').length;
  const olderWeekCount = accessibleOrders.filter(o => {
    const t = new Date(o.createdAt).getTime();
    return !isNaN(t) && (now - t) > ONE_WEEK_MS;
  }).length;

  const formatDate = (isoStr) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return isoStr;
      return d.toLocaleString('uz-UZ', {
        year: 'numeric', month: 'short', day: '2-digit',
        hour: '2-digit', minute: '2-digit'
      });
    } catch {
      return isoStr;
    }
  };

  // React Hooklar to'liq chaqirilgandan so'ng early return
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.88)',
        backdropFilter: 'blur(10px)',
        zIndex: 999999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
        overflowY: 'auto'
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#0f172a',
          border: isStaff ? '1.5px solid #f59e0b' : '1.5px solid #38bdf8',
          borderRadius: '20px',
          width: '100%',
          maxWidth: isStaff ? '940px' : '720px',
          maxHeight: '94vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px rgba(0,0,0,0.95)',
          color: '#f8fafc',
          overflow: 'hidden'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* ── HEADER ── */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#0a0f1d',
          flexWrap: 'wrap',
          gap: '10px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '26px' }}>{isStaff ? '📜' : '📦'}</span>
            <div>
              {/* Sarlavha: Mijozda "Barcha olingan mahsulotlar tarixi", Admin/Dillerda esa hammaning tarixi */}
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>
                  {isStaff ? "Barcha Buyurtmalar Tarixi" : "Barcha olingan mahsulotlar tarixi"}
                </span>
                <span style={{
                  background: isStaff ? '#f59e0b20' : '#38bdf820',
                  color: isStaff ? '#fbbf24' : '#38bdf8',
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '3px 9px',
                  borderRadius: '99px',
                  border: isStaff ? '1px solid #f59e0b50' : '1px solid #38bdf850'
                }}>
                  {isStaff ? 'Admin & Diller (Hammaning zakazlari)' : "Mening Xaridlarim"}
                </span>
              </div>
              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
                {isStaff
                  ? "Barcha do'konlar va mijozlarning buyurtmalari to'liq arxivi"
                  : "Sizning do'koningiz tomonidan olingan barcha qurt mahsulotlari tarixi"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '8px',
              color: '#f8fafc',
              cursor: 'pointer',
              padding: '7px 14px',
              fontSize: '13px',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <IconClose size={18} /> Yopish
          </button>
        </div>

        {/* ── TOP STAT BAR ── */}
        <div style={{
          background: '#020617',
          padding: '12px 20px',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          gap: '14px',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center', fontSize: '13px', color: '#cbd5e1' }}>
            <div>
              {isStaff ? "Jami buyurtmalar:" : "Jami olingan:"} <strong style={{ color: '#38bdf8' }}>{accessibleOrders.length} ta</strong>
            </div>
            {isStaff && (
              <>
                <div>
                  ⏳ 1 haftadan eski: <strong style={{ color: '#fbbf24' }}>{olderWeekCount} ta</strong>
                </div>
                <div>
                  ✅ Yetkazilgan: <strong style={{ color: '#34d399' }}>{deliveredCount} ta</strong>
                </div>
                <div>
                  ❌ Bekor qilingan: <strong style={{ color: '#ef4444' }}>{cancelledCount} ta</strong>
                </div>
              </>
            )}
            {!isStaff && (
              <div>
                ✅ Yetkazib olingan: <strong style={{ color: '#34d399' }}>{deliveredCount} ta</strong>
              </div>
            )}
          </div>
          <div style={{ fontSize: '14px', fontWeight: '900', color: '#fbbf24' }}>
            {isStaff ? "Jami aylanma:" : "Jami xarid summasi:"} {formatMoney(totalSumFiltered)}
          </div>
        </div>

        {/* ── FILTRLAR VA QIDIRUV (ADMIN & DILLER UCHUN TO'LIQ, MIJOZDA SODDA QIDIRUV) ── */}
        {isStaff && (
          <div style={{
            padding: '12px 20px',
            borderBottom: '1px solid #1e293b',
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#0f172a'
          }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {[
                { id: 'all_history', label: `📋 Barchasi (${accessibleOrders.length})` },
                { id: 'older_week',  label: `⏳ 1 haftadan eski (${olderWeekCount})` },
                { id: 'recent_week', label: `⚡ 1 hafta ichida (${accessibleOrders.length - olderWeekCount})` },
                { id: 'delivered',   label: `✅ Yetkazilgan (${deliveredCount})` },
                { id: 'cancelled',   label: `❌ Bekor qilingan (${cancelledCount})` },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterPeriod(tab.id)}
                  style={{
                    background: filterPeriod === tab.id ? '#2563eb' : '#1e293b',
                    color: filterPeriod === tab.id ? '#ffffff' : '#94a3b8',
                    border: filterPeriod === tab.id ? '1.5px solid #38bdf8' : '1px solid #334155',
                    borderRadius: '8px',
                    padding: '7px 12px',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    transition: 'all 0.15s'
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="🔍 Do'kon, ID, tel qidirish..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                padding: '8px 12px',
                background: '#020617',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '13px',
                outline: 'none',
                minWidth: '200px'
              }}
            />
          </div>
        )}

        {/* Mijoz uchun faqat bitta bo'lim va qidiruv satri */}
        {!isStaff && accessibleOrders.length > 3 && (
          <div style={{ padding: '10px 20px', borderBottom: '1px solid #1e293b', background: '#0a0f1d' }}>
            <input
              type="text"
              placeholder="🔍 Qaysi mahsulot yoki buyurtmani qidiryapsiz?..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                background: '#020617',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '13px',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
          </div>
        )}

        {/* ── ASOSIY BUYURTMALAR RO'YXATI ── */}
        <div style={{
          padding: '16px 20px',
          overflowY: 'auto',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          background: '#090d16'
        }}>
          {filteredOrders.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: '60px 20px',
              background: '#0f172a',
              borderRadius: '16px',
              border: '1px solid #1e293b'
            }}>
              <span style={{ fontSize: '54px', display: 'block', marginBottom: '12px' }}>
                {isStaff ? '📜' : '🛒'}
              </span>
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#f8fafc', marginBottom: '6px' }}>
                {isStaff ? "Tarixda buyurtmalar topilmadi" : "Sizda hali olingan mahsulotlar tarixi yo'q"}
              </div>
              <div style={{ fontSize: '13px', color: '#94a3b8', maxWidth: '440px', margin: '0 auto', lineHeight: '1.6' }}>
                {isStaff
                  ? "Admin va diller uchun barcha buyurtmalar shu yerda ko'rinadi. Hozircha tanlangan filtr bo'yicha ma'lumot topilmadi."
                  : "Katalogdan qurt navlarini tanlab buyurtma bersangiz, barcha olingan mahsulotlaringiz tarixi doim shu yerda saqlanadi."}
              </div>
            </div>
          ) : (
            filteredOrders.map(order => {
              const isDelivered = order.status === 'yetkazildi';
              const isCancelled = order.status === 'bekor_qilindi';
              const orderTime = new Date(order.createdAt).getTime();
              const orderAgeDays = !isNaN(orderTime) ? Math.floor((now - orderTime) / (24 * 60 * 60 * 1000)) : 0;
              const isOlderThanWeek = orderAgeDays >= 7;
              const hasGps = Boolean(order.location?.lat && order.location?.lng);

              return (
                <div
                  key={order.id}
                  style={{
                    background: '#0f172a',
                    border: isCancelled ? '1.5px solid #ef444480' : isDelivered ? '1.5px solid #10b98180' : '1px solid #334155',
                    borderRadius: '14px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    boxShadow: '0 4px 14px rgba(0,0,0,0.3)'
                  }}
                >
                  {/* Yuqori qator */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '16px', fontWeight: '900', color: '#f8fafc' }}>
                          {order.shopName || "Do'kon"}
                        </span>
                        {isStaff && isOlderThanWeek && (
                          <span style={{
                            background: '#7c3aed20',
                            color: '#c4b5fd',
                            border: '1px solid #7c3aed60',
                            fontSize: '11px',
                            fontWeight: '800',
                            padding: '2px 8px',
                            borderRadius: '6px'
                          }}>
                            ⏳ {orderAgeDays} kun oldin
                          </span>
                        )}
                        {isStaff && !isOlderThanWeek && (
                          <span style={{
                            background: '#0284c720',
                            color: '#7dd3fc',
                            border: '1px solid #0284c760',
                            fontSize: '11px',
                            fontWeight: '800',
                            padding: '2px 8px',
                            borderRadius: '6px'
                          }}>
                            ⚡ 1 hafta ichida
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '3px' }}>
                        ID: <strong style={{ color: '#cbd5e1' }}>{order.id}</strong> &nbsp;•&nbsp; <IconClock size={11} style={{ verticalAlign: 'middle' }} /> {formatDate(order.createdAt)}
                      </div>
                    </div>

                    {/* Status badge */}
                    <span style={{
                      fontSize: '11px',
                      fontWeight: '800',
                      padding: '4px 12px',
                      borderRadius: '99px',
                      background: isCancelled ? '#450a0a' : isDelivered ? '#064e3b' : '#1e3a5f',
                      color: isCancelled ? '#fca5a5' : isDelivered ? '#6ee7b7' : '#38bdf8',
                      border: isCancelled ? '1.5px solid #ef4444' : isDelivered ? '1.5px solid #10b981' : '1px solid #38bdf8'
                    }}>
                      {isDelivered && '✅ Yetkazilgan (Topshirilgan)'}
                      {isCancelled && '❌ Bekor qilingan'}
                      {!isDelivered && !isCancelled && `🟡 ${order.status}`}
                    </span>
                  </div>

                  {/* ❌ Agar bekor qilingan bo'lsa, sababi ko'rinishi */}
                  {isCancelled && (
                    <div style={{
                      background: 'rgba(239, 68, 68, 0.15)',
                      border: '1.5px solid #ef4444',
                      borderRadius: '10px',
                      padding: '10px 14px',
                      fontSize: '13px',
                      color: '#fca5a5',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}>
                      <div style={{ fontWeight: '900', display: 'flex', alignItems: 'center', gap: '6px', color: '#f87171' }}>
                        <span>❌</span> BEKOR QILISH / XATOLIK SABABI:
                      </div>
                      <div style={{ color: '#ffffff', fontWeight: '800' }}>
                        "{order.cancelReason || "Sabab ko'rsatilmagan"}"
                      </div>
                    </div>
                  )}

                  {/* Buyurtma tarkibi va to'lov */}
                  <div style={{
                    background: '#020617',
                    border: '1px solid #1e293b',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px'
                  }}>
                    <div>
                      <div style={{ fontSize: '14px', color: '#f1f5f9', fontWeight: '800' }}>
                        📦 {order.summaryText || 'Qurt mahsulotlari'}
                      </div>
                      {isStaff && (
                        <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '3px' }}>
                          Do'konchi: <strong style={{ color: '#cbd5e1' }}>{order.contactPerson}</strong> &nbsp;|&nbsp; 📞 {order.phone}
                          {order.assignedWorker && (
                            <span> &nbsp;|&nbsp; 🚚 Diller: <strong style={{ color: '#38bdf8' }}>{order.assignedWorker}</strong></span>
                          )}
                        </div>
                      )}
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '17px', fontWeight: '900', color: '#fbbf24' }}>
                        {formatMoney(order.totalSum)}
                      </div>
                      <div style={{ fontSize: '11px', fontWeight: '800', color: order.paymentStatus === 'tolandi' ? '#34d399' : '#ef4444' }}>
                        {order.paymentStatus === 'tolandi' ? "To'liq to'langan ✅" : order.debtAmount ? `Qarz: ${formatMoney(order.debtAmount)}` : "To'lanmagan"}
                      </div>
                    </div>
                  </div>

                  {/* Manzil (Admin va Diller uchun) */}
                  {isStaff && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '12px', color: '#94a3b8' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <IconMapPin size={13} style={{ color: '#f87171' }} />
                        <span>{order.address || "Manzil ko'rsatilmagan"}</span>
                      </div>

                      {hasGps && (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <a
                            href={`https://yandex.com/maps/?pt=${order.location.lng},${order.location.lat}&z=17&l=map`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              background: '#1e293b',
                              color: '#a78bfa',
                              border: '1px solid #a78bfa50',
                              borderRadius: '6px',
                              padding: '3px 8px',
                              fontSize: '11px',
                              fontWeight: '700',
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            Yandex <IconExternalLink size={10} />
                          </a>
                          <a
                            href={`https://www.google.com/maps?q=${order.location.lat},${order.location.lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              background: '#1e293b',
                              color: '#4ade80',
                              border: '1px solid #4ade8050',
                              borderRadius: '6px',
                              padding: '3px 8px',
                              fontSize: '11px',
                              fontWeight: '700',
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            Google <IconExternalLink size={10} />
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
