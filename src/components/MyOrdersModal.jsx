import React, { useState, useEffect } from 'react';
import { IconClose, IconClock, IconPhone } from './Icons';
import { formatMoney, formatTimeAgo } from '../utils/storage';

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export default function MyOrdersModal({ isOpen, onClose, orders = [], onConfirmReceived, onCancelOrder }) {
  // Qaysi buyurtma bekor qilinayotgani va uning sababi
  const [cancellingOrderId, setCancellingOrderId] = useState(null);
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [cancelError, setCancelError] = useState('');

  // 'all' | 'recent' | 'history'
  const [orderTab, setOrderTab] = useState('all');

  // Modal ochiq bo'lganda scroll to'xtatish
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('modal-open');
      return () => document.body.classList.remove('modal-open');
    }
  }, [isOpen]);

  const handleClose = () => {
    setCancellingOrderId(null);
    setCancelReasonInput('');
    setCancelError('');
    if (onClose) onClose();
  };

  if (!isOpen) return null;

  const now = Date.now();
  const recentOrders = orders.filter(o => (now - new Date(o.createdAt).getTime()) <= ONE_WEEK_MS);
  const historyOrders = orders.filter(o => (now - new Date(o.createdAt).getTime()) > ONE_WEEK_MS);

  // Tanlangan tabga mos buyurtmalar
  const displayedOrders = orderTab === 'recent'
    ? recentOrders
    : orderTab === 'history'
      ? historyOrders
      : orders;

  const handleStartCancel = (orderId) => {
    setCancellingOrderId(orderId);
    setCancelReasonInput('');
    setCancelError('');
  };

  const handleConfirmCancel = (orderId) => {
    if (!cancelReasonInput.trim()) {
      setCancelError("Iltimos, bekor qilish sababini yozing!");
      return;
    }

    if (onCancelOrder) {
      onCancelOrder(orderId, cancelReasonInput.trim());
    }
    setCancellingOrderId(null);
    setCancelReasonInput('');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.85)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '12px 10px',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch'
      }}
      onClick={handleClose}
    >
      <div style={{
        background: '#0f172a',
        border: '1px solid #334155',
        borderRadius: '20px',
        width: '100%',
        maxWidth: '560px',
        maxHeight: '94dvh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 60px rgba(0,0,0,0.9)',
        color: '#f8fafc',
        overflow: 'hidden',
        margin: 'auto'
      }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid #1e293b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#090d16'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '20px' }}>📦</span>
            <span style={{ fontWeight: '800', fontSize: '16px' }}>Mening Buyurtmalarim</span>
            <span style={{
              background: '#1e293b',
              color: '#38bdf8',
              fontSize: '11px',
              fontWeight: '700',
              padding: '2px 8px',
              borderRadius: '99px'
            }}>
              {orders.length} ta
            </span>
          </div>
          <button
            onClick={handleClose}
            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
          >
            <IconClose size={22} />
          </button>
        </div>

        {/* 1 hafta va Tarix tablari */}
        <div style={{
          display: 'flex',
          gap: '6px',
          padding: '10px 16px',
          background: '#020617',
          borderBottom: '1px solid #1e293b',
          alignItems: 'center'
        }}>
          <button
            type="button"
            onClick={() => setOrderTab('recent')}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: '8px',
              border: orderTab === 'recent' ? '1px solid #3b82f6' : '1px solid transparent',
              background: orderTab === 'recent' ? '#1e293b' : 'transparent',
              color: orderTab === 'recent' ? '#38bdf8' : '#94a3b8',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            ⚡ Yangi (1 haftalik) ({recentOrders.length})
          </button>

          <button
            type="button"
            onClick={() => setOrderTab('history')}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: '8px',
              border: orderTab === 'history' ? '1px solid #a855f7' : '1px solid transparent',
              background: orderTab === 'history' ? '#2e1065' : 'transparent',
              color: orderTab === 'history' ? '#d8b4fe' : '#94a3b8',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            📜 Tarix (1+ hafta) ({historyOrders.length})
          </button>

          <button
            type="button"
            onClick={() => setOrderTab('all')}
            style={{
              padding: '8px 12px',
              borderRadius: '8px',
              border: orderTab === 'all' ? '1px solid #475569' : '1px solid transparent',
              background: orderTab === 'all' ? '#1e293b' : 'transparent',
              color: orderTab === 'all' ? '#f8fafc' : '#64748b',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            Barchasi ({orders.length})
          </button>
        </div>

        {/* Ro'yxat */}
        <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
          {displayedOrders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 10px', color: '#64748b' }}>
              <span style={{ fontSize: '48px', display: 'block', marginBottom: '10px' }}>
                {orderTab === 'history' ? '📜' : '🛒'}
              </span>
              <p style={{ fontSize: '15px', fontWeight: '600', color: '#f8fafc' }}>
                {orderTab === 'history' ? "Hozircha 1 haftadan eski buyurtmalar yo'q" : "1 hafta ichida yangi buyurtmalaringiz yo'q"}
              </p>
              <p style={{ fontSize: '12px' }}>
                {orderTab === 'history'
                  ? "Buyurtmalaringiz berilganidan 7 kun o'tgach avtomatik shu yerda saqlanadi."
                  : "Katalogdan o'zingizga ma'qul qurtlarni tanlab, yangi buyurtma bering."}
              </p>
            </div>
          ) : (
            displayedOrders.map((order, idx) => {
              const isArrived = order.status === 'yetib_bordi';
              const isDelivered = order.status === 'yetkazildi';
              const isCancelled = order.status === 'bekor_qilindi';
              const isCancelling = cancellingOrderId === order.id;
              const orderAgeDays = Math.floor((now - new Date(order.createdAt).getTime()) / (24 * 60 * 60 * 1000));

              return (
                <div
                  key={order.id ? `${order.id}_${idx}` : idx}
                  style={{
                    background: '#020617',
                    border: isCancelled ? '1.5px solid #ef4444' : isDelivered ? '1.5px solid #10b981' : isArrived ? '2px solid #10b981' : '1px solid #1e293b',
                    borderRadius: '14px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: '800', fontSize: '15px', color: '#f8fafc' }}>{order.shopName}</span>
                        {orderAgeDays >= 7 && (
                          <span style={{ background: '#334155', color: '#cbd5e1', fontSize: '10px', fontWeight: '700', padding: '1px 5px', borderRadius: '4px' }}>
                            {orderAgeDays} kun oldin
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                        ID: {order.id} &bull; <IconClock size={11} style={{ verticalAlign: 'middle' }} /> {formatTimeAgo(order.createdAt)}
                      </div>
                    </div>

                    {/* Status nishoni */}
                    <span style={{
                      fontSize: '11px',
                      fontWeight: '800',
                      padding: '4px 10px',
                      borderRadius: '99px',
                      background: isCancelled ? '#450a0a' : isDelivered ? '#064e3b' : isArrived ? '#14532d' : '#1e3a5f',
                      color: isCancelled ? '#fca5a5' : isDelivered ? '#6ee7b7' : isArrived ? '#4ade80' : '#38bdf8'
                    }}>
                      {order.status === 'yangi' && '🟡 Yangi'}
                      {order.status === 'tayyorlanmoqda' && '🔧 Tayyorlanmoqda'}
                      {order.status === 'yetkazilmoqda' && '🚚 Yetkazilmoqda'}
                      {order.status === 'yetib_bordi' && '📍 Yetib bordi'}
                      {order.status === 'yetkazildi' && '✅ Yetkazildi (Qabul qilindi)'}
                      {order.status === 'bekor_qilindi' && '❌ Bekor qilingan'}
                    </span>
                  </div>

                  {/* ❌ Agar bekor qilingan bo'lsa, sababi ko'rinishi */}
                  {isCancelled && (
                    <div style={{
                      background: 'rgba(239, 68, 68, 0.15)',
                      border: '1px solid #ef4444',
                      borderRadius: '10px',
                      padding: '10px 12px',
                      fontSize: '12px',
                      color: '#fca5a5'
                    }}>
                      <div style={{ fontWeight: '800', marginBottom: '2px' }}>❌ Buyurtma bekor qilingan:</div>
                      <div>Sabab: <strong>{order.cancelReason || "Sabab ko'rsatilmagan"}</strong></div>
                    </div>
                  )}

                  {/* Buyurtma tarkibi */}
                  <div style={{ fontSize: '12px', color: '#cbd5e1', background: '#0f172a', padding: '8px 12px', borderRadius: '8px' }}>
                    <div>📦 {order.summaryText}</div>
                    <div style={{ marginTop: '4px', fontWeight: '800', color: '#fbbf24', fontSize: '13px' }}>
                      Jami: {formatMoney(order.totalSum)}
                    </div>
                  </div>

                  {/* 🟢 YUKNI OLDIM TUGMASI (Diller 'yetib bordi' qilganda mijoz tasdiqlaydi) */}
                  {isArrived && (
                    <div style={{
                      background: 'rgba(16, 185, 129, 0.15)',
                      border: '1px solid #10b981',
                      borderRadius: '12px',
                      padding: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      alignItems: 'center',
                      textAlign: 'center'
                    }}>
                      <div style={{ fontSize: '13px', fontWeight: '800', color: '#34d399' }}>
                        🎉 Diller yetib keldi! Yukni qabul qilib oldingizmi?
                      </div>
                      <button
                        type="button"
                        onClick={() => onConfirmReceived(order.id)}
                        style={{
                          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '10px',
                          padding: '10px 22px',
                          fontSize: '14px',
                          fontWeight: '800',
                          cursor: 'pointer',
                          boxShadow: '0 4px 15px rgba(16, 185, 129, 0.4)',
                          width: '100%'
                        }}
                      >
                        ✅ Yukni Oldim
                      </button>
                    </div>
                  )}

                  {isDelivered && (
                    <div style={{ fontSize: '12px', color: '#34d399', fontWeight: '700', textAlign: 'center' }}>
                      ✅ Siz bu yukni qabul qilib olgansiz!
                    </div>
                  )}

                  {/* 📝 Bekor qilish sababini yozish formasi */}
                  {isCancelling && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleConfirmCancel(order.id);
                      }}
                      style={{
                        background: '#1c0606',
                        border: '1.5px solid #ef4444',
                        borderRadius: '12px',
                        padding: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px'
                      }}
                    >
                      <div style={{ fontSize: '13px', fontWeight: '800', color: '#fca5a5' }}>
                        ✍️ Bekor qilish sababini yozing:
                      </div>
                      {cancelError && (
                        <div style={{ fontSize: '12px', color: '#fca5a5', fontWeight: '700' }}>⚠️ {cancelError}</div>
                      )}
                      <input
                        type="text"
                        placeholder="Masalan: Boshqa do'kondan oldim / Narxi to'g'ri kelmadi..."
                        value={cancelReasonInput}
                        onChange={e => {
                          setCancelReasonInput(e.target.value);
                          if (cancelError) setCancelError('');
                        }}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          background: '#020617',
                          border: '1px solid #ef444480',
                          borderRadius: '8px',
                          color: '#fff',
                          fontSize: '16px',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                        autoFocus
                      />
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '4px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setCancellingOrderId(null);
                            setCancelReasonInput('');
                            setCancelError('');
                          }}
                          style={{
                            background: '#1e293b',
                            color: '#94a3b8',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '8px 14px',
                            fontSize: '13px',
                            fontWeight: '600',
                            cursor: 'pointer'
                          }}
                        >
                          Ortga
                        </button>
                        <button
                          type="submit"
                          style={{
                            background: cancelReasonInput.trim() ? '#ef4444' : '#7f1d1d',
                            color: '#fff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '8px 16px',
                            fontSize: '13px',
                            fontWeight: '800',
                            cursor: 'pointer',
                            opacity: cancelReasonInput.trim() ? 1 : 0.75
                          }}
                        >
                          ❌ Bekor Qilishni Tasdiqlash
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Amallar: Faqat Bekor qilish */}
                  {!isCancelling && !isDelivered && !isCancelled && (
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', alignItems: 'center', marginTop: '6px' }}>
                      <button
                        type="button"
                        onClick={() => handleStartCancel(order.id)}
                        style={{
                          background: '#7f1d1d25',
                          border: '1px solid #ef444460',
                          color: '#f87171',
                          borderRadius: '8px',
                          padding: '7px 14px',
                          fontSize: '12px',
                          fontWeight: '700',
                          cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: '4px'
                        }}
                      >
                        ❌ Bekor Qilish
                      </button>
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
