import React, { useState, useMemo } from 'react';
import { formatMoney, formatTimeAgo } from '../utils/storage';
import { IconClock, IconPhone, IconMapPin } from './Icons';

export default function AdminCancelledTab({ orders = [] }) {
  const [search, setSearch] = useState('');

  const cancelledOrders = useMemo(() => {
    const q = search.toLowerCase().trim();
    return (orders || [])
      .filter(o => o && o.status === 'bekor_qilindi')
      .filter(o => {
        if (!q) return true;
        return (
          o.shopName?.toLowerCase().includes(q) ||
          o.id?.toLowerCase().includes(q) ||
          o.contactPerson?.toLowerCase().includes(q) ||
          o.phone?.toLowerCase().includes(q) ||
          o.cancelReason?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.cancelledAt || b.createdAt).getTime() - new Date(a.cancelledAt || a.createdAt).getTime());
  }, [orders, search]);

  const totalCancelledAmount = useMemo(
    () => cancelledOrders.reduce((sum, o) => sum + (Number(o.totalSum) || 0), 0),
    [cancelledOrders]
  );

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      overflowY: 'auto',
      background: '#020617',
      color: '#f1f5f9',
      padding: '16px 20px'
    }}>
      {/* Yuqori banner */}
      <div style={{
        background: 'linear-gradient(135deg, #450a0a 0%, #1e293b 100%)',
        border: '1.5px solid #ef4444',
        borderRadius: '16px',
        padding: '16px 20px',
        marginBottom: '16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div>
          <div style={{ fontSize: '12px', color: '#fca5a5', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            ❌ Bekor Qilingan Buyurtmalar (Alohida Bo'lim)
          </div>
          <div style={{ fontSize: '26px', fontWeight: '900', color: '#ffffff', marginTop: '4px' }}>
            {cancelledOrders.length} ta buyurtma
          </div>
          <div style={{ fontSize: '12px', color: '#fca5a5', marginTop: '4px' }}>
            Bekor qilingan summa ({formatMoney(totalCancelledAmount)}) daromad va savdo hisobotiga <strong>qo'shilmaydi</strong>.
          </div>
        </div>

        <input
          type="text"
          placeholder="🔍 Do'kon, ID, tel yoki sabab bo'yicha qidirish..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{
            padding: '10px 14px',
            background: '#020617',
            border: '1px solid #ef444460',
            borderRadius: '10px',
            color: '#fff',
            fontSize: '13px',
            width: '100%',
            maxWidth: '300px',
            outline: 'none'
          }}
        />
      </div>

      {cancelledOrders.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '60px 20px',
          background: '#0f172a',
          borderRadius: '16px',
          border: '1px solid #1e293b',
          color: '#64748b'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '10px' }}>✅</div>
          <div style={{ fontSize: '16px', fontWeight: '800', color: '#e2e8f0' }}>
            Bekor qilingan buyurtmalar yo'q
          </div>
          <div style={{ fontSize: '13px', marginTop: '4px' }}>
            Mijoz yoki admin tomonidan bekor qilingan barcha zakazlar shu yerda alohida saqlanadi.
          </div>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
          gap: '14px'
        }}>
          {cancelledOrders.map((order, idx) => (
            <div
              key={order.id ? `${order.id}_${idx}` : idx}
              style={{
                background: '#0f172a',
                border: '1.5px solid #ef444455',
                borderRadius: '14px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: '800', color: '#f8fafc' }}>
                    {order.shopName}
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                    {order.id} &bull; <IconClock size={11} style={{ verticalAlign: 'middle' }} /> {formatTimeAgo(order.cancelledAt || order.createdAt)}
                  </div>
                </div>
                <span style={{
                  background: '#450a0a',
                  color: '#fca5a5',
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '3px 9px',
                  borderRadius: '99px',
                  whiteSpace: 'nowrap'
                }}>
                  ❌ Bekor qilindi
                </span>
              </div>

              {/* Sababi */}
              <div style={{
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid #ef444480',
                borderRadius: '10px',
                padding: '10px 12px',
                fontSize: '12px',
                color: '#fecaca'
              }}>
                <div style={{ fontWeight: '800', color: '#f87171', marginBottom: '2px' }}>
                  Sabab {order.cancelledBy === 'client' ? '(Mijoz)' : order.cancelledBy === 'admin' || order.cancelledBy === 'worker' ? '(Admin/Diller)' : ''}:
                </div>
                <div>{order.cancelReason || "Sabab ko'rsatilmagan"}</div>
              </div>

              {/* Mijoz ma'lumotlari */}
              <div style={{ background: '#020617', padding: '10px 12px', borderRadius: '10px', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ color: '#e2e8f0', fontWeight: '700' }}>👤 {order.contactPerson || "Mijoz"}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#38bdf8' }}>
                  <IconPhone size={12} />
                  <a href={`tel:${order.phone}`} style={{ color: '#38bdf8', textDecoration: 'none', fontWeight: '700' }}>{order.phone}</a>
                </div>
                {order.address && (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', color: '#94a3b8' }}>
                    <IconMapPin size={12} style={{ marginTop: '2px', flexShrink: 0, color: '#f87171' }} />
                    <span>{order.address}</span>
                  </div>
                )}
              </div>

              {/* Tovarlar va daromaddan chiqarilgan summa */}
              <div style={{ background: '#020617', padding: '10px 12px', borderRadius: '10px', fontSize: '12px' }}>
                {(order.items || []).map((it, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', color: '#cbd5e1', marginBottom: '2px' }}>
                    <span>&bull; {it.name} ({it.quantity} {it.unit})</span>
                    <span style={{ color: '#94a3b8' }}>{formatMoney(it.sum || (Number(it.price) || 0) * (Number(it.quantity) || 0))}</span>
                  </div>
                ))}
                <div style={{
                  borderTop: '1px solid #1e293b',
                  marginTop: '6px',
                  paddingTop: '6px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <span style={{ color: '#64748b', fontSize: '11px' }}>Daromadga qo'shilmagan summa:</span>
                  <span style={{ color: '#f87171', fontWeight: '800', textDecoration: 'line-through' }}>
                    {formatMoney(order.totalSum)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
