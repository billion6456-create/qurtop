import React, { useState, useEffect, useMemo } from 'react';
import {
  IconPhone, IconMapPin, IconClock, IconExternalLink, IconBell, IconClose, IconTrash
} from './Icons';
import { formatMoney, formatTimeAgo, playOrderAlertSound } from '../utils/storage';
import { calculateDistanceKm, formatDistanceKm, getYandexRouteUrl, getGoogleRouteUrl, getCurrentGpsPosition } from '../utils/geo';

const STATUS_CONFIG = {
  yangi:            { label: 'Yangi',                      color: '#f59e0b', bg: '#fef3c7', icon: '🟡' },
  yetkazildi:       { label: 'Yetkazildi (Qabul qilindi)', color: '#10b981', bg: '#d1fae5', icon: '✅' },
  bekor_qilindi:    { label: 'Bekor qilindi',              color: '#ef4444', bg: '#fee2e2', icon: '❌' },
  tayyorlanmoqda:   { label: 'Tayyorlanmoqda',             color: '#f97316', bg: '#fff7ed', icon: '🔧' },
  yetkazilmoqda:    { label: 'Yetkazilmoqda',              color: '#8b5cf6', bg: '#ede9fe', icon: '🚚' },
  yetib_bordi:      { label: 'Yetib bordi',                color: '#06b6d4', bg: '#ecfeff', icon: '📍' },
};

/* ─── Chap panel: kompakt karta ─────────────────────────────────────── */
function OrderListItem({ order, isSelected, onClick }) {
  const st = STATUS_CONFIG[order.status] || STATUS_CONFIG.yangi;
  const isDebt = order.paymentStatus === 'qarz' || (order.debtAmount && order.debtAmount > 0);

  return (
    <div
      onClick={onClick}
      style={{
        padding: '12px 14px',
        borderRadius: '12px',
        cursor: 'pointer',
        background: isSelected ? '#1e293b' : 'transparent',
        border: isSelected ? '1.5px solid #3b82f6' : '1.5px solid transparent',
        transition: 'all 0.15s',
        display: 'flex',
        flexDirection: 'column',
        gap: '5px',
        marginBottom: '4px',
      }}
      onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = '#0f172a'; }}
      onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'transparent'; }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: '700', fontSize: '13px', color: '#f1f5f9' }}>
          {order.shopName}
        </span>
        <span style={{
          fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '99px',
          background: st.bg, color: st.color
        }}>
          {st.icon} {st.label}
        </span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12px', color: '#94a3b8' }}>{order.id}</span>
        <span style={{ fontSize: '12px', color: '#94a3b8' }}>
          <IconClock size={11} style={{ verticalAlign: 'middle' }} /> {formatTimeAgo(order.createdAt)}
        </span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
        <span style={{ color: '#64748b' }}>{order.summaryText}</span>
        {(() => {
          const tot = Number(order.totalSum) || 0;
          const paid = Number(order.paidAmount) || (order.paymentStatus === 'tolandi' ? tot : 0);
          const isFull = order.paymentStatus === 'tolandi' || (paid >= tot && tot > 0);
          const isHalf = order.paymentStatus === 'qarz' && paid > 0 && Math.abs(paid - tot / 2) <= 1000;
          const isZero = (order.paymentStatus === 'qarz' && paid === 0) || (order.debtAmount && Number(order.debtAmount) === tot);

          if (isFull) {
            return <span style={{ color: '#34d399', fontWeight: '700' }}>To'liq to'langan ✅</span>;
          }
          if (isHalf) {
            return (
              <span style={{ color: '#fbbf24', fontWeight: '700' }}>
                50% to'lagan ({formatMoney(paid)})
              </span>
            );
          }
          if (isZero) {
            return (
              <span style={{ color: '#ef4444', fontWeight: '800' }}>
                Qarzdor ({formatMoney(tot)})
              </span>
            );
          }
          if (isDebt) {
            return (
              <span style={{ color: '#f87171', fontWeight: '800' }}>
                Qarz: {formatMoney(order.debtAmount)}
              </span>
            );
          }
          return <span style={{ color: '#fbbf24', fontWeight: '700' }}>{formatMoney(order.totalSum)}</span>;
        })()}
      </div>

      {/* ❌ Agar bekor qilingan bo'lsa, sababi ko'rinishi */}
      {order.status === 'bekor_qilindi' && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.15)',
          border: '1px solid #ef444480',
          borderRadius: '6px',
          padding: '4px 8px',
          fontSize: '11px',
          color: '#fca5a5',
          marginTop: '2px',
          display: 'flex',
          alignItems: 'center',
          gap: '4px'
        }}>
          <span>❌</span>
          <span><strong>Sabab:</strong> {order.cancelReason || "Sabab ko'rsatilmagan"}</span>
        </div>
      )}
    </div>
  );
}

/* ─── O'ng panel: to'liq detail ─────────────────────────────────────── */
function OrderDetail({ order, ordersCount = 0, onStatusChange, onPaymentUpdate, onDelete, onMapOpen, onBackToList, driverLocation }) {
  const [isAddPaymentOpen, setIsAddPaymentOpen] = useState(false);
  const [addPaymentAmountInput, setAddPaymentAmountInput] = useState('');
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [cancelError, setCancelError] = useState('');

  const handleConfirmCancel = (e) => {
    e?.preventDefault();
    if (!cancelReasonInput.trim()) {
      setCancelError("Iltimos, bekor qilish / xatolik sababini yozing!");
      return;
    }
    onStatusChange(order.id, 'bekor_qilindi', cancelReasonInput.trim());
    setIsCancelOpen(false);
    setCancelReasonInput('');
    setCancelError('');
  };

  if (!order) {
    return (
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        color: '#475569', gap: '12px', height: '100%',
        padding: '30px 20px', textAlign: 'center'
      }}>
        {ordersCount === 0 ? (
          <>
            <span style={{ fontSize: '56px' }}>📦</span>
            <p style={{ fontSize: '17px', fontWeight: '800', color: '#f8fafc', margin: 0 }}>Hozircha yangi buyurtmalar yo'q</p>
            <p style={{ fontSize: '13px', color: '#64748b', maxWidth: '340px', textAlign: 'center', margin: 0, lineHeight: '1.5' }}>
              Mijozlar buyurtma berishi bilan bu yerda real vaqtda buyurtma tarkibi, manzili va holati ko'rinadi.
            </p>
          </>
        ) : (
          <>
            <span style={{ fontSize: '56px' }}>📋</span>
            <p style={{ fontSize: '15px', fontWeight: '600' }}>Buyurtma tanlang</p>
            <p style={{ fontSize: '13px', color: '#64748b' }}>Chap tomondan buyurtmani bosing</p>
          </>
        )}
      </div>
    );
  }

  const st = STATUS_CONFIG[order.status] || STATUS_CONFIG.yangi;
  const hasLocation = Boolean(order.location?.lat && order.location?.lng);
  const lat = order.location?.lat;
  const lng = order.location?.lng;

  const totalSum = Number(order.totalSum) || 0;
  const paidAmount = Number(order.paidAmount) || (order.paymentStatus === 'tolandi' ? totalSum : 0);
  const debtAmount = Number(order.debtAmount !== undefined ? order.debtAmount : (order.paymentStatus === 'tolandi' ? 0 : totalSum));
  const isFullyPaid = order.paymentStatus === 'tolandi' || (paidAmount >= totalSum && totalSum > 0);

  // Hozir qaysi to'lov rejimi tanlangani aniqlash
  const isHalfMode = !isFullyPaid && order.paymentStatus === 'qarz' && paidAmount > 0 && paidAmount < totalSum && paidAmount === Math.round(totalSum / 2);
  const isFullDebtMode = !isFullyPaid && order.paymentStatus === 'qarz' && paidAmount === 0;
  const isPartialMode = !isFullyPaid && order.paymentStatus === 'qarz' && paidAmount > 0 && !isHalfMode;

  // Tugmalarning qulflanish (disabled) qoidalari:
  const disableFullPay = isFullyPaid;
  const disableHalfPay = isFullyPaid || isHalfMode || paidAmount >= Math.round(totalSum / 2);
  const disableFullDebt = isFullyPaid || isFullDebtMode || paidAmount > 0;
  const disablePartialEdit = isFullyPaid;
  const disableAddPayment = isFullyPaid;

  const handleFullPayment = () => {
    if (disableFullPay) return; // Allaqachon to'langan — bosilmasin
    onPaymentUpdate(order.id, {
      paidAmount: totalSum,
      debtAmount: 0,
      paymentStatus: 'tolandi'
    });
    setIsAddPaymentOpen(false);
  };

  const handleHalfPayment = () => {
    if (disableHalfPay) return; // 50% yoki undan ko'p to'langan bo'lsa — bosilmasin
    const half = Math.round(totalSum / 2);
    onPaymentUpdate(order.id, {
      paidAmount: half,
      debtAmount: totalSum - half,
      paymentStatus: 'qarz'
    });
    setIsAddPaymentOpen(false);
  };

  const handleFullDebt = () => {
    if (disableFullDebt) return; // Pul to'langan bo'lsa yoki to'liq bo'lsa — bosilmasin
    onPaymentUpdate(order.id, {
      paidAmount: 0,
      debtAmount: totalSum,
      paymentStatus: 'qarz'
    });
    setIsAddPaymentOpen(false);
  };

  const handleAddExtraPayment = (e) => {
    e.preventDefault();
    if (disableAddPayment) return;
    const added = Number(addPaymentAmountInput) || 0;
    if (added <= 0) return;
    const newPaid = Math.min(totalSum, paidAmount + added);
    const newDebt = Math.max(0, totalSum - newPaid);
    onPaymentUpdate(order.id, {
      paidAmount: newPaid,
      debtAmount: newDebt,
      paymentStatus: newDebt === 0 ? 'tolandi' : 'qarz'
    });
    setIsAddPaymentOpen(false);
    setAddPaymentAmountInput('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%', overflowY: 'auto', padding: '4px 2px' }}>
      {/* Mobile Back Button */}
      {onBackToList && (
        <button
          type="button"
          onClick={onBackToList}
          className="admin-mobile-back-btn"
          style={{
            alignItems: 'center',
            gap: '6px',
            background: '#1e293b',
            border: '1px solid #334155',
            color: '#38bdf8',
            borderRadius: '8px',
            padding: '8px 14px',
            fontSize: '13px',
            fontWeight: '700',
            cursor: 'pointer',
            alignSelf: 'flex-start',
            marginBottom: '4px'
          }}
        >
          ← Buyurtmalar ro'yxatiga qaytish
        </button>
      )}

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '18px', fontWeight: '800', color: '#f1f5f9' }}>{order.shopName}</span>
            <span style={{
              fontSize: '12px', fontWeight: '700', padding: '3px 10px', borderRadius: '99px',
              background: st.bg, color: st.color
            }}>{st.icon} {st.label}</span>
          </div>
          <div style={{ marginTop: '4px', fontSize: '13px', color: '#64748b' }}>
            {order.id} &nbsp;·&nbsp; <IconClock size={12} style={{ verticalAlign: 'middle' }} /> {formatTimeAgo(order.createdAt)}
          </div>
        </div>
      </div>

      {/* ❌ Agar Bekor qilingan bo'lsa, Sababi eng tepasida yaqqol chiqib tursin */}
      {order.status === 'bekor_qilindi' && (
        <div style={{
          background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.25) 0%, rgba(185, 28, 28, 0.15) 100%)',
          border: '2px solid #ef4444',
          borderRadius: '12px',
          padding: '14px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          boxShadow: '0 4px 16px rgba(239, 68, 68, 0.25)'
        }}>
          <div style={{ fontSize: '15px', fontWeight: '900', color: '#f87171', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>❌</span> BEKOR QILINGAN BUYURTMA
          </div>
          <div style={{ fontSize: '13px', color: '#fca5a5' }}>
            Bekor qilish sababi: <strong style={{ color: '#fff', fontSize: '14px', textDecoration: 'underline' }}>"{order.cancelReason || "Sabab ko'rsatilmagan"}"</strong>
          </div>
        </div>
      )}

      {/* ── 💰 PUL VA QARZ BOSHQARUVI ── */}
      <Section title="💰 To'lov va Qarz (Nasiya) Boshqaruvi">
        {/* Qarz mavjud bo'lsa ogohlantirish va tezkor yopish */}
        {debtAmount > 0 && (
          <div style={{
            background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.25) 0%, rgba(185, 28, 28, 0.12) 100%)',
            border: '1.5px solid #ef4444',
            borderRadius: '12px',
            padding: '12px 16px',
            marginBottom: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px'
          }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: '800', color: '#fca5a5', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                ⚠️ Diqqat: Ushbu do'konning qarzi bor
              </div>
              <div style={{ fontSize: '20px', fontWeight: '900', color: '#ef4444', marginTop: '2px' }}>
                {formatMoney(debtAmount)}
              </div>
            </div>
            <button
              onClick={handleFullPayment}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                padding: '9px 18px',
                fontSize: '13px',
                fontWeight: '800',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)'
              }}
            >
              ✅ Qarzni To'liq Yopish
            </button>
          </div>
        )}

        <div style={{
          background: '#020617',
          padding: '12px 14px',
          borderRadius: '10px',
          border: '1px solid #1e293b',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          marginBottom: '12px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
            <span style={{ color: '#94a3b8' }}>Jami buyurtma summasi:</span>
            <strong style={{ color: '#f8fafc', fontSize: '15px' }}>{formatMoney(totalSum)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
            <span style={{ color: '#94a3b8' }}>Olingan naqd pul:</span>
            <strong style={{ color: '#34d399' }}>{formatMoney(paidAmount)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', borderTop: '1px solid #1e293b', paddingTop: '6px' }}>
            <span style={{ color: '#94a3b8' }}>Qolgan qarz (Nasiya):</span>
            <strong style={{ color: debtAmount > 0 ? '#ef4444' : '#34d399', fontSize: '15px' }}>
              {debtAmount > 0 ? formatMoney(debtAmount) : "✅ Qarz yo'q (To'liq to'langan)"}
            </strong>
          </div>
        </div>

        {/* Diller uchun to'lov tugmalari */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>

          {/* 1. To'liq to'landi */}
          <button
            onClick={handleFullPayment}
            disabled={disableFullPay}
            title={isFullyPaid ? "Buyurtma 100% to'liq to'langan" : "Barcha pul olingan deb belgilash"}
            style={{
              background: isFullyPaid
                ? 'linear-gradient(135deg, #064e3b 0%, #065f46 100%)'
                : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#fff',
              border: isFullyPaid ? '2px solid #34d399' : 'none',
              borderRadius: '8px',
              padding: '9px 14px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: disableFullPay ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              opacity: isFullyPaid ? 1 : (isHalfMode || isFullDebtMode || isPartialMode ? 0.45 : 1),
              pointerEvents: disableFullPay ? 'none' : 'auto',
              boxShadow: isFullyPaid ? '0 0 0 3px rgba(52, 211, 153, 0.35)' : 'none',
              transition: 'all 0.2s'
            }}
          >
            <span>✅</span>
            {isFullyPaid ? "Tanlangan: 100% To'liq Olingan" : "Qarzni To'liq Yopish"}
          </button>

          {/* 2. 50/50 Yarmi qarz */}
          <button
            onClick={handleHalfPayment}
            disabled={disableHalfPay}
            title={disableHalfPay ? (isFullyPaid ? "100% to'langan, o'zgartirib bo'lmaydi" : "50% yoki undan ko'p to'langan") : "Yarmini oldi, yarmini keyinroq beradi"}
            style={{
              background: '#78350f',
              color: '#fef3c7',
              border: isHalfMode ? '2px solid #f59e0b' : '1px solid #f59e0b',
              borderRadius: '8px',
              padding: '9px 14px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: disableHalfPay ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              opacity: isHalfMode ? 1 : (disableHalfPay ? 0.35 : 1),
              pointerEvents: disableHalfPay ? 'none' : 'auto',
              boxShadow: isHalfMode ? '0 0 0 3px rgba(245, 158, 11, 0.35)' : 'none',
              transition: 'all 0.2s'
            }}
          >
            <span>⚖️</span>
            {isHalfMode ? 'Tanlangan: 50%/50%' : '50% / 50% (Yarmi qarz)'}
          </button>

          {/* 3. 100% Qarzga */}
          <button
            onClick={handleFullDebt}
            disabled={disableFullDebt}
            title={disableFullDebt ? (isFullyPaid ? "100% to'langan" : "Pul to'langan, 100% qarz qilib bo'lmaydi") : "Hech narsa olinmadi, hammasi qarzga"}
            style={{
              background: '#450a0a',
              color: '#fca5a5',
              border: isFullDebtMode ? '2px solid #ef4444' : '1px solid #ef4444',
              borderRadius: '8px',
              padding: '9px 14px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: disableFullDebt ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              opacity: isFullDebtMode ? 1 : (disableFullDebt ? 0.35 : 1),
              pointerEvents: disableFullDebt ? 'none' : 'auto',
              boxShadow: isFullDebtMode ? '0 0 0 3px rgba(239, 68, 68, 0.35)' : 'none',
              transition: 'all 0.2s'
            }}
          >
            <span>⏳</span>
            {isFullDebtMode ? 'Tanlangan: 100% Qarz' : '100% Qarzga Yozish'}
          </button>

          {/* 4. Yangi: ➕ To'lov Qo'shish */}
          <button
            type="button"
            onClick={() => {
              if (disableAddPayment) return;
              setIsAddPaymentOpen(!isAddPaymentOpen);
              setAddPaymentAmountInput('');
            }}
            disabled={disableAddPayment}
            title={disableAddPayment ? "100% to'langan, yangi to'lov kerak emas" : "To'langan summaga yana qo'shimcha to'lov qo'shish"}
            style={{
              background: isAddPaymentOpen ? '#065f46' : '#044e3d',
              color: '#6ee7b7',
              border: isAddPaymentOpen ? '2px solid #10b981' : '1px solid #10b98199',
              borderRadius: '8px',
              padding: '9px 14px',
              fontSize: '12px',
              fontWeight: '800',
              cursor: disableAddPayment ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              opacity: disableAddPayment ? 0.35 : 1,
              pointerEvents: disableAddPayment ? 'none' : 'auto',
              boxShadow: isAddPaymentOpen ? '0 0 0 3px rgba(16, 185, 129, 0.35)' : 'none',
              transition: 'all 0.2s'
            }}
          >
            <span>➕</span> To'lov Qo'shish
          </button>
        </div>

        {/* ➕ To'lov Qo'shish Formasi */}
        {isAddPaymentOpen && !isFullyPaid && (
          <form onSubmit={handleAddExtraPayment} style={{
            marginTop: '12px',
            background: '#022c22',
            border: '1.5px solid #10b981',
            borderRadius: '10px',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            animation: 'fadeIn 0.2s ease'
          }}>
            <div style={{ fontSize: '13px', fontWeight: '800', color: '#6ee7b7', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>➕</span> Yangi to'lov qo'shish (Hozir to'langan: {formatMoney(paidAmount)}):
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="number"
                placeholder="Yangi kelgan to'lov summasi (so'm)"
                value={addPaymentAmountInput}
                onChange={e => setAddPaymentAmountInput(e.target.value)}
                autoFocus
                style={{
                  flex: 1,
                  padding: '9px 12px',
                  background: '#064e3b',
                  border: '1px solid #34d399',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '14px',
                  fontWeight: '700'
                }}
              />
              <button
                type="submit"
                style={{
                  background: '#10b981',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '9px 18px',
                  fontSize: '13px',
                  fontWeight: '800',
                  cursor: 'pointer'
                }}
              >
                Qo'shish
              </button>
            </div>
            {addPaymentAmountInput && Number(addPaymentAmountInput) > 0 && (
              <div style={{ fontSize: '12px', color: '#a7f3d0', marginTop: '2px' }}>
                Yangi jami to'langan: <strong>{formatMoney(Math.min(totalSum, paidAmount + Number(addPaymentAmountInput)))}</strong>
                {' · '}
                Qolgan qarz: <strong>{formatMoney(Math.max(0, totalSum - (paidAmount + Number(addPaymentAmountInput))))}</strong>
                {paidAmount + Number(addPaymentAmountInput) >= totalSum && (
                  <span style={{ color: '#34d399', fontWeight: '800', marginLeft: '6px' }}>
                    (Qarz to'liq yopiladi! ✅)
                  </span>
                )}
              </div>
            )}
          </form>
        )}
      </Section>

      {/* Aloqa */}
      <Section title="📞 Do'kon va Aloqa">
        <Row label="Mas'ul">{order.contactPerson || "Do'kon egasi"}</Row>
        <Row label="Telefon">
          <a href={`tel:${order.phone}`} style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <IconPhone size={13} /> {order.phone}
          </a>
        </Row>
        <Row label="To'lov">{order.paymentMethod}</Row>
        {order.comment && (
          <div style={{
            marginTop: '8px', padding: '10px 12px',
            background: '#1e293b', borderRadius: '8px',
            fontSize: '13px', color: '#94a3b8', fontStyle: 'italic'
          }}>
            💬 "{order.comment}"
          </div>
        )}
      </Section>

      {/* Manzil & GPS */}
      <Section title="📍 Manzil va GPS">
        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', marginBottom: '8px' }}>
          <IconMapPin size={15} style={{ color: '#f87171', marginTop: '2px', flexShrink: 0 }} />
          <span style={{ fontSize: '13px', color: '#cbd5e1' }}>{order.address}</span>
        </div>
        {hasLocation ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
            {driverLocation && (
              <div style={{ fontSize: '12px', fontWeight: '700', color: '#fbbf24' }}>
                🛣️ Yo'nalish masofasi: {formatDistanceKm(calculateDistanceKm(driverLocation.lat, driverLocation.lng, lat, lng))}
              </div>
            )}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                onClick={() => onMapOpen(order)}
                style={mapBtn('#1e3a5f', '#60a5fa')}
              >🗺️ Xaritada Ko'rish</button>
              <a href={getYandexRouteUrl(lat, lng, driverLocation?.lat, driverLocation?.lng)}
                target="_blank" rel="noopener noreferrer" style={mapBtn('#1a1a2e', '#a78bfa')}>
                🧭 Yo'nalish (Yandex) <IconExternalLink size={11} />
              </a>
              <a href={getGoogleRouteUrl(lat, lng, driverLocation?.lat, driverLocation?.lng)}
                target="_blank" rel="noopener noreferrer" style={mapBtn('#1a2e1a', '#4ade80')}>
                🧭 Yo'nalish (Google) <IconExternalLink size={11} />
              </a>
            </div>
          </div>
        ) : (
          <span style={{ fontSize: '12px', color: '#64748b' }}>GPS koordinatasi yo'q</span>
        )}
      </Section>

      {/* Buyurtma tarkibi */}
      <Section title="📦 Buyurtma Tarkibi">
        {(order.items || []).map((item, i) => (
          <div key={i} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '8px 0', borderBottom: i < order.items.length - 1 ? '1px solid #1e293b' : 'none'
          }}>
            <div>
              <div style={{ fontSize: '13px', color: '#e2e8f0', fontWeight: '600' }}>{item.name}</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                {item.unit === 'karopka' && '📦 Karopka'}
                {item.unit === 'pachka' && '🛍️ Pachkachali'}
                {item.unit === 'kg' && '⚖️ Kiloli'}
                {' · '}{item.quantity} {item.unit}
              </div>
            </div>
            <span style={{ fontSize: '13px', fontWeight: '700', color: '#fbbf24' }}>
              {formatMoney(item.sum || item.price * item.quantity)}
            </span>
          </div>
        ))}
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #334155'
        }}>
          <span style={{ fontSize: '13px', color: '#94a3b8' }}>Jami hisob:</span>
          <span style={{ fontSize: '18px', fontWeight: '800', color: '#f59e0b' }}>
            {formatMoney(order.totalSum)}
          </span>
        </div>
      </Section>

      {/* ── 🚚 YETKAZISH BOSHQARUVI (Faqat "Yetkazildi" va "Bekor qilish") ── */}
      <Section title="🚚 Yetkazish Holati">
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          
          {/* 1. ✅ Yetkazildi tugmasi */}
          {order.status !== 'yetkazildi' && (
            <button
              onClick={() => onStatusChange(order.id, 'yetkazildi')}
              style={{
                background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                padding: '12px 20px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '800',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)',
                transition: 'all 0.15s'
              }}
            >
              <span>✅</span> Yetkazildi (Yuk topshirildi)
            </button>
          )}

          {/* Agar allaqachon yetkazilgan bo'lsa */}
          {order.status === 'yetkazildi' && (
            <div style={{
              background: '#064e3b',
              color: '#6ee7b7',
              border: '1.5px solid #10b981',
              borderRadius: '10px',
              padding: '10px 16px',
              fontSize: '13px',
              fontWeight: '800',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <span>✅</span> Ushbu buyurtma topshirilgan (Yetkazildi)
            </div>
          )}

          {/* 2. ❌ Bekor Qilish tugmasi (Yetkazilganidan keyin ham xatolik bo'lsa ko'rinadi) */}
          {order.status !== 'bekor_qilindi' && (
            <button
              onClick={() => {
                setIsCancelOpen(!isCancelOpen);
                setCancelReasonInput('');
                setCancelError('');
              }}
              style={{
                background: isCancelOpen ? '#450a0a' : '#7f1d1d',
                color: '#fecaca',
                border: '1.5px solid #ef4444',
                borderRadius: '10px',
                padding: '12px 20px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '800',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(239, 68, 68, 0.3)',
                transition: 'all 0.15s'
              }}
            >
              <span>❌</span> {order.status === 'yetkazildi' ? "Bekor Qilish (Xatolik bo'lsa)" : "Bekor Qilish"}
            </button>
          )}

          {/* Agar bekor qilingan bo'lsa qayta tiklash */}
          {order.status === 'bekor_qilindi' && (
            <button
              onClick={() => onStatusChange(order.id, 'yetkazildi')}
              style={{
                background: '#1e293b',
                color: '#38bdf8',
                border: '1px solid #38bdf8',
                borderRadius: '10px',
                padding: '10px 16px',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: '700',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>🔄</span> Qayta Yetkazildi Deb Belgilash
            </button>
          )}
        </div>

        {/* ❌ Bekor Qilish Sababi Yozish Formasi */}
        {isCancelOpen && (
          <form onSubmit={handleConfirmCancel} style={{
            marginTop: '14px',
            background: '#450a0a',
            border: '2px solid #ef4444',
            borderRadius: '12px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            animation: 'fadeIn 0.2s ease'
          }}>
            <div style={{ fontSize: '14px', fontWeight: '800', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>⚠️</span>
              <span>Buyurtmani bekor qilish / xatolik sababini kiriting (majburiy):</span>
            </div>

            {cancelError && (
              <div style={{ color: '#f87171', fontSize: '12px', fontWeight: '700' }}>
                {cancelError}
              </div>
            )}

            <textarea
              rows="3"
              required
              placeholder="Masalan: Do'kon mahsulotni rad etdi / Xatolik sababli qaytarildi / Noto'g'ri hisoblangan..."
              value={cancelReasonInput}
              onChange={e => {
                setCancelReasonInput(e.target.value);
                setCancelError('');
              }}
              autoFocus
              style={{
                width: '100%',
                padding: '10px 12px',
                background: '#1c0505',
                border: '1.5px solid #ef4444',
                borderRadius: '8px',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: '600',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setIsCancelOpen(false)}
                style={{
                  background: '#1e293b',
                  color: '#cbd5e1',
                  border: '1px solid #475569',
                  borderRadius: '8px',
                  padding: '8px 16px',
                  fontSize: '13px',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Ortga Qaytish
              </button>
              <button
                type="submit"
                style={{
                  background: '#dc2626',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '8px 18px',
                  fontSize: '13px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(220, 38, 38, 0.4)'
                }}
              >
                ❌ Bekor Qilishni Tasdiqlash
              </button>
            </div>
          </form>
        )}
      </Section>
    </div>
  );
}

/* ─── Yordamchi kichik komponentlar ─────────────────────────────────── */
function Section({ title, children }) {
  return (
    <div style={{
      background: '#0f172a', borderRadius: '12px', padding: '14px 16px'
    }}>
      <div style={{ fontSize: '12px', fontWeight: '700', color: '#64748b', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '6px', fontSize: '13px' }}>
      <span style={{ color: '#64748b', minWidth: '64px' }}>{label}:</span>
      <span style={{ color: '#cbd5e1' }}>{children}</span>
    </div>
  );
}

function StatusBtn({ color, onClick, children }) {
  return (
    <button onClick={onClick} style={{
      background: color, color: '#fff', border: 'none',
      borderRadius: '8px', padding: '8px 14px', cursor: 'pointer',
      fontSize: '13px', fontWeight: '600', transition: 'opacity 0.15s'
    }}
      onMouseEnter={e => e.currentTarget.style.opacity = '0.8'}
      onMouseLeave={e => e.currentTarget.style.opacity = '1'}
    >{children}</button>
  );
}

function mapBtn(bg, color) {
  return {
    background: bg, color, border: `1px solid ${color}40`,
    borderRadius: '8px', padding: '6px 12px', cursor: 'pointer',
    fontSize: '12px', fontWeight: '600', textDecoration: 'none',
    display: 'inline-flex', alignItems: 'center', gap: '4px'
  };
}

/* ─── Asosiy AdminPanel ──────────────────────────────────────────────── */
export default function AdminPanel({
  orders,
  onUpdateOrderStatus,
  onUpdateOrderPayment,
  onDeleteOrder,
  onClearAllOrders,
  onCreateOrderClick,
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [mapOrder, setMapOrder] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [driverLocation, setDriverLocation] = useState(null);

  useEffect(() => {
    getCurrentGpsPosition().then((pos) => {
      if (pos) setDriverLocation(pos);
    });
  }, []);

  useEffect(() => {
    if (mapOrder) {
      document.body.classList.add('modal-open');
      return () => document.body.classList.remove('modal-open');
    }
  }, [mapOrder]);

  /* Filtrlangan ro'yxat (takrorlanmas ID bilan) */
  const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const now = Date.now();

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    const seen = new Set();
    const uniqueOrders = [];
    for (const o of (orders || [])) {
      if (o && o.id && !seen.has(o.id)) {
        seen.add(o.id);
        uniqueOrders.push(o);
      }
    }
    return uniqueOrders.filter(o => {
      const orderAge = now - new Date(o.createdAt).getTime();
      const isWithinWeek = orderAge <= ONE_WEEK_MS;
      const isOlderThanWeek = orderAge > ONE_WEEK_MS;

      // 1 hafta mantiqi:
      // 'all' (standart): 1 hafta ichidagi faol buyurtmalar (bekor qilinganlar alohida bo'limda)
      // 'tarix': 1 haftadan oshgan arxiv buyurtmalar (bekor qilinganlardan tashqari)
      // 'all_with_history': barcha faol buyurtmalar
      let matchPeriod = true;
      if (statusFilter === 'all') {
        matchPeriod = isWithinWeek && o.status !== 'bekor_qilindi';
      } else if (statusFilter === 'tarix') {
        matchPeriod = isOlderThanWeek && o.status !== 'bekor_qilindi';
      } else if (statusFilter === 'all_with_history') {
        matchPeriod = o.status !== 'bekor_qilindi';
      }

      const matchStatus =
        statusFilter === 'all' ||
        statusFilter === 'tarix' ||
        statusFilter === 'all_with_history' ||
        o.status === statusFilter ||
        (statusFilter === 'qarz' && o.status !== 'bekor_qilindi' && (o.paymentStatus === 'qarz' || (o.debtAmount && o.debtAmount > 0)));

      const matchSearch = !q ||
        o.shopName?.toLowerCase().includes(q) ||
        o.id?.toLowerCase().includes(q) ||
        o.contactPerson?.toLowerCase().includes(q) ||
        o.phone?.includes(q);

      return matchPeriod && matchStatus && matchSearch;
    });
  }, [orders, search, statusFilter, now]);

  const selectedOrder = orders.find(o => o.id === selectedId) || null;

  const activeOrders = orders.filter(o => o.status !== 'bekor_qilindi');
  const cancelledCount = orders.filter(o => o.status === 'bekor_qilindi').length;
  const newCount = activeOrders.filter(o => o.status === 'yangi').length;
  const deliveredCount = activeOrders.filter(o => o.status === 'yetkazildi').length;
  const historyOrdersCount = activeOrders.filter(o => (now - new Date(o.createdAt).getTime()) > ONE_WEEK_MS).length;
  const debtOrdersCount = activeOrders.filter(o => o.paymentStatus === 'qarz' || (o.debtAmount && o.debtAmount > 0)).length;
  const totalRevenue = activeOrders.reduce((a, o) => a + Number(o.totalSum || 0), 0);

  // Barcha mijozlarning jami qarzi (Nasiya summasi)
  const totalDebtAllOrders = useMemo(() => {
    return (orders || []).reduce((acc, o) => {
      if (o.status === 'bekor_qilindi') return acc;
      const debt = Number(o.debtAmount !== undefined ? o.debtAmount : (o.paymentStatus === 'tolandi' ? 0 : o.totalSum || 0));
      return acc + (debt > 0 ? debt : 0);
    }, 0);
  }, [orders]);

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100%',
      background: '#020617', color: '#f1f5f9', overflow: 'hidden'
    }}>
      {/* ── Top stat bar ── */}
      <div className="admin-stat-bar" style={{
        display: 'flex', gap: '12px', padding: '10px 16px',
        borderBottom: '1px solid #1e293b', flexWrap: 'wrap',
        alignItems: 'center', justifyContent: 'space-between',
        background: '#0f172a'
      }}>
        <div className="admin-stat-pills" style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
          <StatPill label="Faol Zakazlar" value={`${activeOrders.length} ta`} color="#94a3b8" />
          <StatPill label="Yangi" value={`${newCount} ta`} color="#f59e0b" />
          <StatPill label="Yetkazilgan" value={`${deliveredCount} ta`} color="#10b981" />
          <div
            onClick={() => setStatusFilter(statusFilter === 'bekor_qilindi' ? 'all' : 'bekor_qilindi')}
            style={{ cursor: 'pointer' }}
            title="Bekor qilingan buyurtmalarni alohida ko'rish (daromadga kirmaydi)"
          >
            <StatPill
              label="❌ Bekor qilingan"
              value={`${cancelledCount} ta`}
              color="#ef4444"
            />
          </div>
          <div
            onClick={() => setStatusFilter(statusFilter === 'tarix' ? 'all' : 'tarix')}
            style={{ cursor: 'pointer' }}
            title="1 haftadan oshgan buyurtmalar tarixini ko'rish"
          >
            <StatPill
              label="📜 Tarixda (1+ hafta)"
              value={`${historyOrdersCount} ta`}
              color="#a78bfa"
            />
          </div>
          <div
            onClick={() => setStatusFilter(statusFilter === 'qarz' ? 'all' : 'qarz')}
            style={{ cursor: 'pointer' }}
            title="Qarzli buyurtmalarni filtrlash uchun bosing"
          >
            <StatPill
              label="⚖️ Jami Nasiya (Qarz)"
              value={`${formatMoney(totalDebtAllOrders)} (${debtOrdersCount} ta)`}
              color="#f87171"
            />
          </div>
          <StatPill label="Jami Savdo" value={formatMoney(totalRevenue)} color="#34d399" />
        </div>
        <div className="admin-stat-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {onCreateOrderClick && (
            <button
              type="button"
              className="admin-panel-create-btn"
              onClick={onCreateOrderClick}
              style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                padding: '7px 14px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '800',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.35)'
              }}
            >
              <span>✍️</span> + Zakaz Urib Ketish
            </button>
          )}

          <button
            className="admin-sound-btn"
            onClick={() => { setSoundEnabled(s => !s); if (!soundEnabled) playOrderAlertSound(); }}
            style={{
              background: soundEnabled ? '#164e63' : '#1e293b',
              color: soundEnabled ? '#22d3ee' : '#64748b',
              border: 'none', borderRadius: '8px', padding: '6px 10px',
              cursor: 'pointer', fontSize: '11px', fontWeight: '600'
            }}
          >
            {soundEnabled ? '🔔 Ovoz: ON' : '🔕 Ovoz: OFF'}
          </button>
        </div>
      </div>

      {/* ── Ikki panel (Mobile Responsive Split Layout) ── */}
      <div className={`admin-split-layout ${selectedId ? 'has-selected' : ''}`} style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* ── CHAP: Qidiruv + ro'yxat ── */}
        <div className="admin-sidebar-panel" style={{
          borderRight: '1px solid #1e293b',
          display: 'flex', flexDirection: 'column',
          background: '#0a0f1e'
        }}>
          {/* Qidiruv */}
          <div style={{ padding: '12px', borderBottom: '1px solid #1e293b' }}>
            <input
              type="text"
              placeholder="🔍  Do'kon nomi, ID, tel..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                width: '100%', padding: '9px 12px',
                background: '#1e293b', border: '1px solid #334155',
                borderRadius: '8px', color: '#f1f5f9', fontSize: '13px',
                outline: 'none', boxSizing: 'border-box'
              }}
            />

            {/* Status filtri */}
            <div style={{
              display: 'flex', gap: '4px', marginTop: '8px', flexWrap: 'wrap'
            }}>
              {[
                { val: 'all',              label: '⚡ 1 Haftalik (Faol)' },
                { val: 'yangi',            label: '🟡 Yangi' },
                { val: 'yetkazildi',       label: '✅ Yetkazildi' },
                { val: 'qarz',             label: '⚖️ Qarzli' },
                { val: 'bekor_qilindi',    label: '❌ Bekor' },
                { val: 'tarix',            label: '📜 1 haftadan eski (Tarix)' },
                { val: 'all_with_history', label: '📋 Barchasi' },
              ].map(f => (
                <button key={f.val} onClick={() => setStatusFilter(f.val)} style={{
                  fontSize: '11px', padding: '4px 8px', borderRadius: '6px', border: 'none',
                  cursor: 'pointer', fontWeight: '600',
                  background: statusFilter === f.val ? '#1e40af' : '#1e293b',
                  color: statusFilter === f.val ? '#fff' : '#94a3b8',
                  transition: 'all 0.15s'
                }}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Qarzlar Jamisi Banner */}
          {statusFilter === 'qarz' && (
            <div style={{
              background: 'linear-gradient(135deg, #450a0a 0%, #1c0606 100%)',
              border: '1px solid #ef444490',
              borderRadius: '10px',
              padding: '12px 14px',
              margin: '10px 10px 4px 10px',
              boxShadow: '0 4px 14px rgba(239, 68, 68, 0.25)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', color: '#fca5a5', fontWeight: '800', textTransform: 'uppercase' }}>
                  ⚖️ Mijozlar Qarzlar Jamisi
                </span>
                <span style={{ fontSize: '11px', background: '#ef4444', color: '#fff', padding: '2px 8px', borderRadius: '99px', fontWeight: '800' }}>
                  {filtered.length} ta buyurtma
                </span>
              </div>
              <div style={{ fontSize: '20px', fontWeight: '900', color: '#fee2e2', marginTop: '4px' }}>
                {formatMoney(totalDebtAllOrders)}
              </div>
              <div style={{ fontSize: '11px', color: '#fca5a5', marginTop: '4px', lineHeight: '1.4' }}>
                Pastdagi do'konni tanlab, qarzni bitta tugma bilan to'liq yoki qisman yopishingiz mumkin.
              </div>
            </div>
          )}

          {/* Ro'yxat */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
            {orders.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#64748b', padding: '50px 16px', fontSize: '13px' }}>
                <div style={{ fontSize: '36px', marginBottom: '8px' }}>📭</div>
                <div style={{ fontWeight: '700', color: '#94a3b8', fontSize: '14px' }}>Buyurtmalar ro'yxati bo'sh</div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>Hozircha yangi savdo qilinmagan</div>
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#475569', padding: '40px 16px', fontSize: '13px' }}>
                📦 Mos keladigan buyurtma topilmadi
              </div>
            ) : filtered.map((order, idx) => (
              <OrderListItem
                key={order.id ? `${order.id}_${idx}` : idx}
                order={order}
                isSelected={order.id === selectedId}
                onClick={() => setSelectedId(order.id)}
              />
            ))}
          </div>

          <div style={{ padding: '8px 12px', borderTop: '1px solid #1e293b', fontSize: '12px', color: '#475569' }}>
            {filtered.length} ta buyurtma ko'rsatilmoqda
          </div>
        </div>

        {/* ── O'NG: Detail ── */}
        <div className="admin-detail-panel" style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          <OrderDetail
            order={selectedOrder}
            ordersCount={orders.length}
            onStatusChange={onUpdateOrderStatus}
            onPaymentUpdate={onUpdateOrderPayment}
            onMapOpen={setMapOrder}
            onBackToList={() => setSelectedId(null)}
            driverLocation={driverLocation}
          />
        </div>
      </div>

      {/* ── Xarita modali ── */}
      {mapOrder && (
        <div
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
            zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setMapOrder(null)}
        >
          <div
            style={{
              background: '#0f172a', borderRadius: '16px', padding: '0',
              width: '100%', maxWidth: '700px', overflow: 'hidden',
              boxShadow: '0 25px 60px rgba(0,0,0,0.7)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{
              padding: '14px 18px', display: 'flex', justifyContent: 'space-between',
              alignItems: 'center', borderBottom: '1px solid #1e293b'
            }}>
              <div>
                <div style={{ fontWeight: '700', color: '#f1f5f9' }}>📍 {mapOrder.shopName}</div>
                <div style={{ fontSize: '13px', color: '#64748b' }}>{mapOrder.address}</div>
              </div>
              <button onClick={() => setMapOrder(null)} style={{
                background: 'none', border: 'none', color: '#64748b', cursor: 'pointer'
              }}>
                <IconClose size={22} />
              </button>
            </div>
            <iframe
              title="Xarita"
              width="100%" height="360"
              frameBorder="0" scrolling="no"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${mapOrder.location.lng - 0.008}%2C${mapOrder.location.lat - 0.005}%2C${mapOrder.location.lng + 0.008}%2C${mapOrder.location.lat + 0.005}&layer=mapnik&marker=${mapOrder.location.lat}%2C${mapOrder.location.lng}`}
            />
            <div style={{ padding: '12px 18px', display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap', alignItems: 'center' }}>
              {driverLocation && (
                <span style={{ marginRight: 'auto', fontSize: '13px', fontWeight: '800', color: '#fbbf24' }}>
                  🛣️ Masofa: {formatDistanceKm(calculateDistanceKm(driverLocation.lat, driverLocation.lng, mapOrder.location.lat, mapOrder.location.lng))}
                </span>
              )}
              <a href={getYandexRouteUrl(mapOrder.location.lat, mapOrder.location.lng, driverLocation?.lat, driverLocation?.lng)}
                target="_blank" rel="noopener noreferrer"
                style={mapBtn('#1a1a3e', '#a78bfa')}>
                🧭 Yo'nalish (Yandex)
              </a>
              <a href={getGoogleRouteUrl(mapOrder.location.lat, mapOrder.location.lng, driverLocation?.lat, driverLocation?.lng)}
                target="_blank" rel="noopener noreferrer"
                style={mapBtn('#1a2e1a', '#4ade80')}>
                🧭 Yo'nalish (Google)
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatPill({ label, value, color }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</span>
      <span style={{ fontSize: '15px', fontWeight: '800', color }}>{value}</span>
    </div>
  );
}
