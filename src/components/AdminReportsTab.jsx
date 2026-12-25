import React, { useState, useMemo } from 'react';
import { formatMoney, formatTimeAgo } from '../utils/storage';
import { IconClock, IconPhone, IconMapPin } from './Icons';

const UZ_MONTHS = [
  'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
  'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'
];

export default function AdminReportsTab({ orders, onUpdateOrderPayment }) {
  const [activeSubTab, setActiveSubTab] = useState('pullar'); // 'pullar' | 'qarzlar' | 'bekor'
  const [timeFilter, setTimeFilter] = useState('all'); // 'all' | 'today' | 'week' | 'month' | 'year'
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth());
  const [searchQuery, setSearchQuery] = useState('');
  const [debtSearch, setDebtSearch] = useState('');

  // Mavjud yillar ro'yxati
  const availableYears = useMemo(() => {
    const curY = new Date().getFullYear();
    const set = new Set([curY]);
    orders.forEach(o => {
      const d = new Date(o.createdAt);
      if (!isNaN(d.getTime())) set.add(d.getFullYear());
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [orders]);

  // Filtrlangan buyurtmalar (vaqt bo'yicha)
  const filteredOrders = useMemo(() => {
    const now = Date.now();
    return orders.filter(o => {
      const dt = new Date(o.createdAt);
      const orderDate = dt.getTime();
      const diffHours = (now - orderDate) / (1000 * 3600);

      if (timeFilter === 'today' && diffHours > 24) return false;
      if (timeFilter === 'week' && diffHours > 24 * 7) return false;
      if (timeFilter === 'month') {
        if (isNaN(orderDate) || dt.getFullYear() !== selectedYear || dt.getMonth() !== selectedMonth) return false;
      }
      if (timeFilter === 'year') {
        if (isNaN(orderDate) || dt.getFullYear() !== selectedYear) return false;
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          o.shopName?.toLowerCase().includes(q) ||
          o.id?.toLowerCase().includes(q) ||
          o.paymentMethod?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, timeFilter, selectedYear, selectedMonth, searchQuery]);

  // Yillik va Oylik daromad + sotilgan mahsulotlar kesimi (Yillik daromad ichida oylik daromad ko'rinishi uchun)
  const yearlyAndMonthlyStats = useMemo(() => {
    const yearOrders = orders.filter(o => {
      if (o.status === 'bekor_qilindi') return false;
      const dt = new Date(o.createdAt);
      return !isNaN(dt.getTime()) && dt.getFullYear() === selectedYear;
    });

    let yearTotal = 0;
    let yearPaid = 0;
    let yearDebt = 0;
    let yearItemsQty = 0;

    const monthsMap = Array.from({ length: 12 }, (_, idx) => ({
      monthIndex: idx,
      monthName: UZ_MONTHS[idx],
      ordersCount: 0,
      totalSum: 0,
      paidSum: 0,
      debtSum: 0,
      itemsQty: 0,
      products: {}
    }));

    yearOrders.forEach(o => {
      const dt = new Date(o.createdAt);
      const mIdx = dt.getMonth();
      const sum = Number(o.totalSum) || 0;
      const paid = Number(o.paidAmount !== undefined ? o.paidAmount : (o.paymentStatus === 'tolandi' ? sum : 0));
      const debt = Math.max(0, sum - paid);

      yearTotal += sum;
      yearPaid += paid;
      yearDebt += debt;

      const m = monthsMap[mIdx];
      m.ordersCount += 1;
      m.totalSum += sum;
      m.paidSum += paid;
      m.debtSum += debt;

      (o.items || []).forEach(it => {
        const q = Number(it.quantity) || 0;
        const unit = it.unit || 'ta';
        const pName = it.name || 'Qurt';
        yearItemsQty += q;
        m.itemsQty += q;
        if (!m.products[pName]) m.products[pName] = { name: pName, qty: 0, unit, sum: 0 };
        m.products[pName].qty += q;
        m.products[pName].sum += Number(it.sum) || 0;
      });
    });

    const activeMonths = monthsMap.filter(m => m.ordersCount > 0 || m.monthIndex === selectedMonth);
    const currentMonthStat = monthsMap[selectedMonth];

    return {
      yearOrdersCount: yearOrders.length,
      yearTotal,
      yearPaid,
      yearDebt,
      yearItemsQty,
      currentMonthStat,
      activeMonths
    };
  }, [orders, selectedYear, selectedMonth]);

  // Qarzdorlar ro'yxati (Qolgan qarz summasi > 0)
  const debtOrders = useMemo(() => {
    const q = debtSearch.toLowerCase();
    return orders.filter(o => {
      const debt = Number(o.debtAmount !== undefined ? o.debtAmount : (o.paymentStatus === 'tolandi' ? 0 : o.totalSum));
      const isDebt = debt > 0 && o.status !== 'bekor_qilindi';
      const matches = !q ||
        o.shopName?.toLowerCase().includes(q) ||
        o.contactPerson?.toLowerCase().includes(q) ||
        o.phone?.includes(q) ||
        o.address?.toLowerCase().includes(q);
      return isDebt && matches;
    });
  }, [orders, debtSearch]);

  const totalDebtSum = debtOrders.reduce((sum, o) => {
    const d = Number(o.debtAmount !== undefined ? o.debtAmount : (o.paymentStatus === 'tolandi' ? 0 : o.totalSum));
    return sum + d;
  }, 0);

  const cancelledOrdersList = useMemo(
    () => orders.filter(o => o.status === 'bekor_qilindi'),
    [orders]
  );

  // Moliyaviy hisob-kitoblar
  const stats = useMemo(() => {
    let totalRevenue = 0;           // Jami hisoblangan savdo summasi
    let totalPaidRevenue = 0;       // Haqiqiy tushgan / to'langan summa
    let totalDebtRevenue = 0;       // Jami qarz
    let completedRevenue = 0;       // Yetkazilgan jami savdo
    let completedPaidRevenue = 0;   // Yetkazilganlardan olingan pul
    let completedOrdersCount = 0;   // Yetkazilgan buyurtmalar soni
    let pendingRevenue = 0;         // Kutilayotgan
    let cancelledRevenue = 0;       // Bekor qilingan summa

    const paymentBreakdown = {
      naqd: { total: 0, paid: 0, debt: 0 },
      perechisleniye: { total: 0, paid: 0, debt: 0 }
    };

    const productSales = {};

    filteredOrders.forEach(o => {
      const sum = Number(o.totalSum) || 0;

      if (o.status === 'bekor_qilindi') {
        cancelledRevenue += sum;
        return;
      }

      const orderPaid = Number(o.paidAmount !== undefined ? o.paidAmount : (o.paymentStatus === 'tolandi' ? sum : 0));
      const orderDebt = Math.max(0, sum - orderPaid);

      totalRevenue += sum;
      totalPaidRevenue += orderPaid;
      totalDebtRevenue += orderDebt;

      if (o.status === 'yetkazildi') {
        completedRevenue += sum;
        completedPaidRevenue += orderPaid;
        completedOrdersCount += 1;
      } else {
        pendingRevenue += sum;
      }

      const pm = (o.paymentMethod || '').toLowerCase();
      const isPerechisleniye = pm.includes('perechisleniye') || pm.includes('hisob');
      const targetMethod = isPerechisleniye ? paymentBreakdown.perechisleniye : paymentBreakdown.naqd;

      targetMethod.total += sum;
      targetMethod.paid += orderPaid;
      targetMethod.debt += orderDebt;

      const payRatio = sum > 0 ? Math.min(1, Math.max(0, orderPaid / sum)) : (o.paymentStatus === 'tolandi' ? 1 : 0);

      (o.items || []).forEach(item => {
        const pName = item.name || 'Boshqa qurt';
        const itemSum = Number(item.sum) || (Number(item.price) * Number(item.quantity)) || 0;
        const itemQty = Number(item.quantity) || 1;
        const unit = item.unit || 'dona';

        const itemPaid = Math.round(itemSum * payRatio);
        const itemDebt = Math.max(0, itemSum - itemPaid);

        if (!productSales[pName]) {
          productSales[pName] = {
            name: pName,
            totalSum: 0,
            paidSum: 0,
            debtSum: 0,
            totalQty: 0,
            unit
          };
        }
        productSales[pName].totalSum += itemSum;
        productSales[pName].paidSum += itemPaid;
        productSales[pName].debtSum += itemDebt;
        productSales[pName].totalQty += itemQty;
      });
    });

    const activeOrdersCount = filteredOrders.filter(o => o.status !== 'bekor_qilindi').length;
    const topProducts = Object.values(productSales).sort((a, b) => (b.paidSum || b.totalSum) - (a.paidSum || a.totalSum));

    return {
      totalRevenue,
      totalPaidRevenue,
      totalDebtRevenue,
      completedRevenue,
      completedPaidRevenue,
      completedOrdersCount,
      pendingRevenue,
      cancelledRevenue,
      activeOrdersCount,
      paymentBreakdown,
      topProducts
    };
  }, [filteredOrders]);

  const handlePayOffDebt = (order) => {
    if (window.confirm(`"${order.shopName}" (${order.contactPerson}) ning barcha qarzi to'liq olindimi?`)) {
      onUpdateOrderPayment(order.id, {
        paidAmount: order.totalSum,
        debtAmount: 0,
        paymentStatus: 'tolandi'
      });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflowY: 'auto', background: '#020617', color: '#f1f5f9', padding: '20px' }}>
      {/* ── Sub-tab Switcher: Savdo Pullari vs Qarz Daftari ── */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '20px',
        borderBottom: '1px solid #1e293b',
        paddingBottom: '14px'
      }}>
        <div style={{ display: 'flex', gap: '8px', background: '#0a0f1e', padding: '4px', borderRadius: '12px', border: '1px solid #1e293b' }}>
          <button
            type="button"
            onClick={() => setActiveSubTab('pullar')}
            style={{
              background: activeSubTab === 'pullar' ? '#0891b2' : 'transparent',
              color: activeSubTab === 'pullar' ? '#fff' : '#94a3b8',
              border: 'none',
              borderRadius: '9px',
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>💰</span> Savdo Pullari Hisoboti
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('qarzlar')}
            style={{
              background: activeSubTab === 'qarzlar' ? '#b91c1c' : 'transparent',
              color: activeSubTab === 'qarzlar' ? '#fff' : '#94a3b8',
              border: 'none',
              borderRadius: '9px',
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>📑</span> Qarz Daftari (Nasiyalar)
            {debtOrders.length > 0 && (
              <span style={{
                background: '#ef4444',
                color: '#fff',
                fontSize: '11px',
                fontWeight: '800',
                padding: '2px 7px',
                borderRadius: '99px'
              }}>
                {debtOrders.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('bekor')}
            style={{
              background: activeSubTab === 'bekor' ? '#7f1d1d' : 'transparent',
              color: activeSubTab === 'bekor' ? '#fff' : '#fca5a5',
              border: 'none',
              borderRadius: '9px',
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>❌</span> Bekor Qilinganlar
            {cancelledOrdersList.length > 0 && (
              <span style={{
                background: '#ef4444',
                color: '#fff',
                fontSize: '11px',
                fontWeight: '800',
                padding: '2px 7px',
                borderRadius: '99px'
              }}>
                {cancelledOrdersList.length}
              </span>
            )}
          </button>
        </div>

        {activeSubTab === 'pullar' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', background: '#0f172a', padding: '4px', borderRadius: '10px', border: '1px solid #1e293b' }}>
              {[
                { id: 'all', label: 'Barcha Vaqt' },
                { id: 'today', label: 'Bugun (24 soat)' },
                { id: 'week', label: 'So\'nggi 7 kun' },
                { id: 'month', label: '📅 Oylik' },
                { id: 'year', label: '📆 Yillik' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setTimeFilter(f.id)}
                  style={{
                    background: timeFilter === f.id ? '#1e40af' : 'transparent',
                    color: timeFilter === f.id ? '#ffffff' : '#94a3b8',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer'
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {(timeFilter === 'month' || timeFilter === 'year') && (
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <select
                  value={selectedYear}
                  onChange={e => setSelectedYear(Number(e.target.value))}
                  style={{ background: '#0f172a', color: '#f8fafc', border: '1px solid #334155', borderRadius: '8px', padding: '6px 10px', fontSize: '12px', fontWeight: '700', outline: 'none' }}
                >
                  {availableYears.map(y => (
                    <option key={y} value={y}>{y}-yil</option>
                  ))}
                </select>
                {timeFilter === 'month' && (
                  <select
                    value={selectedMonth}
                    onChange={e => setSelectedMonth(Number(e.target.value))}
                    style={{ background: '#0f172a', color: '#f8fafc', border: '1px solid #334155', borderRadius: '8px', padding: '6px 10px', fontSize: '12px', fontWeight: '700', outline: 'none' }}
                  >
                    {UZ_MONTHS.map((mName, idx) => (
                      <option key={idx} value={idx}>{mName}</option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────────
          1-BO'LIM: SAVDO PULLARI HISOBOTI
      ───────────────────────────────────────────────────────────────── */}
      {activeSubTab === 'pullar' && (
        <>
          {/* Asosiy Pullar Ko'rsatkichlari */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '14px',
            marginBottom: '24px'
          }}>
            {/* 1. Jami Tushum (Tushgan / to'langan summa) */}
            <div style={statCardStyle('#10b98120', '#10b981')}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '12px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700' }}>Jami Tushum (To'langan)</span>
                <span style={{ fontSize: '20px' }}>💎</span>
              </div>
              <div style={{ fontSize: '24px', fontWeight: '900', color: '#34d399' }}>
                {formatMoney(stats.totalPaidRevenue)}
              </div>
              <div style={{ fontSize: '11px', color: '#6ee7b7', marginTop: '6px' }}>
                Jami savdo: {formatMoney(stats.totalRevenue)} ({stats.activeOrdersCount} ta zakaz)
              </div>
            </div>

            {/* 2. Yetkazilgan Buyurtmalar */}
            <div style={statCardStyle('#04785720', '#047857')}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '12px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700' }}>Yetkazilgan Buyurtmalar</span>
                <span style={{ fontSize: '20px' }}>🚚</span>
              </div>
              <div style={{ fontSize: '24px', fontWeight: '900', color: '#10b981' }}>
                {stats.completedOrdersCount} ta
              </div>
              <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '6px' }}>
                Yetkazilgan qiymat: {formatMoney(stats.completedPaidRevenue || stats.completedRevenue)}
              </div>
            </div>

            {/* 3. Jami Qarzlar */}
            <div style={statCardStyle('#ef444420', '#ef4444')}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '12px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700' }}>Jami Qarzlar (Nasiyalar)</span>
                <span style={{ fontSize: '20px' }}>📑</span>
              </div>
              <div style={{ fontSize: '24px', fontWeight: '900', color: '#f87171' }}>
                {formatMoney(totalDebtSum)}
              </div>
              <div style={{ fontSize: '11px', color: '#fca5a5', marginTop: '6px' }}>
                {debtOrders.length} ta do'konda qarz bor
              </div>
            </div>

            {/* 4. To'lov Qilingan Summa */}
            <div style={statCardStyle('#3b82f620', '#3b82f6')}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '12px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700' }}>To'lov Qilingan Summa</span>
                <span style={{ fontSize: '20px' }}>💵</span>
              </div>
              <div style={{ fontSize: '24px', fontWeight: '900', color: '#60a5fa' }}>
                {formatMoney(stats.totalPaidRevenue)}
              </div>
              <div style={{ fontSize: '11px', color: '#93c5fd', marginTop: '6px' }}>
                Haqiqiy undirilgan naqd pul
              </div>
            </div>
          </div>

          {/* ── YILLIK DAROMAD VA UNING ICHIDA OYLIK DAROMAD + SOTILGAN MAHSULOTLAR ── */}
          <div style={{
            background: '#0f172a',
            border: '1px solid #3b82f640',
            borderRadius: '16px',
            padding: '18px',
            marginBottom: '24px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>📆</span> {selectedYear}-Yillik Daromad va Oylik Kesim
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                  Yillik umumiy daromad ichida har bir oyning daromadi va qancha mahsulot sotilgani
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ background: '#020617', border: '1px solid #10b98140', borderRadius: '10px', padding: '8px 14px' }}>
                  <div style={{ fontSize: '10px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>{selectedYear}-Yil Daromadi</div>
                  <div style={{ fontSize: '16px', fontWeight: '900', color: '#34d399' }}>{formatMoney(yearlyAndMonthlyStats.yearPaid)}</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                    Jami savdo: {formatMoney(yearlyAndMonthlyStats.yearTotal)} &bull; {yearlyAndMonthlyStats.yearItemsQty} ta mahsulot
                  </div>
                </div>
                <div style={{ background: '#020617', border: '1px solid #38bdf840', borderRadius: '10px', padding: '8px 14px' }}>
                  <div style={{ fontSize: '10px', color: '#94a3b8', fontWeight: '700', textTransform: 'uppercase' }}>{UZ_MONTHS[selectedMonth]} (Oylik Daromad)</div>
                  <div style={{ fontSize: '16px', fontWeight: '900', color: '#38bdf8' }}>{formatMoney(yearlyAndMonthlyStats.currentMonthStat.paidSum)}</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                    Savdo: {formatMoney(yearlyAndMonthlyStats.currentMonthStat.totalSum)} &bull; {yearlyAndMonthlyStats.currentMonthStat.itemsQty} ta mahsulot
                  </div>
                </div>
              </div>
            </div>

            {/* Oylar ro'yxati (Yillik daromad ichida) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: '10px' }}>
              {yearlyAndMonthlyStats.activeMonths.map(m => {
                const isSelected = m.monthIndex === selectedMonth;
                const prodList = Object.values(m.products);
                return (
                  <div
                    key={m.monthIndex}
                    onClick={() => { setSelectedMonth(m.monthIndex); setTimeFilter('month'); }}
                    style={{
                      background: isSelected ? '#1e293b' : '#020617',
                      border: isSelected ? '1.5px solid #38bdf8' : '1px solid #1e293b',
                      borderRadius: '12px',
                      padding: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span style={{ fontSize: '13px', fontWeight: '800', color: isSelected ? '#38bdf8' : '#f8fafc' }}>
                        📅 {m.monthName} {selectedYear}
                      </span>
                      <span style={{ fontSize: '11px', color: '#94a3b8', background: '#0f172a', padding: '2px 7px', borderRadius: '6px' }}>
                        {m.ordersCount} zakaz
                      </span>
                    </div>
                    <div style={{ fontSize: '15px', fontWeight: '900', color: '#34d399', marginBottom: '2px' }}>
                      {formatMoney(m.paidSum)}
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: prodList.length > 0 ? '8px' : 0 }}>
                      Jami: {formatMoney(m.totalSum)} &bull; Sotildi: <strong style={{ color: '#fbbf24' }}>{m.itemsQty} ta</strong>
                    </div>
                    {prodList.length > 0 && (
                      <div style={{ borderTop: '1px solid #1e293b', paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        {prodList.slice(0, 3).map((pr, i) => (
                          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#cbd5e1' }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '140px' }}>{pr.name}</span>
                            <span style={{ color: '#fbbf24', fontWeight: '700' }}>{pr.qty} {pr.unit}</span>
                          </div>
                        ))}
                        {prodList.length > 3 && (
                          <div style={{ fontSize: '10px', color: '#64748b' }}>+ yana {prodList.length - 3} xil mahsulot</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* To'lov turlari va Eng ko'p daromad keltirgan mahsulotlar */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
            gap: '20px',
            marginBottom: '24px'
          }}>
            <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '18px' }}>
              <h3 style={{ margin: '0 0 16px 0', fontSize: '15px', fontWeight: '800', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>💵</span> To'lov Usullari Bo'yicha Tushum
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <PaymentRow
                  label="💵 Naqd Pul (Yetkazilganda)"
                  paidAmount={stats.paymentBreakdown.naqd.paid}
                  totalAmount={stats.paymentBreakdown.naqd.total}
                  color="#10b981"
                />
                {stats.paymentBreakdown.perechisleniye.total > 0 && (
                  <PaymentRow
                    label="🏢 Perechisleniye (Hisob raqam)"
                    paidAmount={stats.paymentBreakdown.perechisleniye.paid}
                    totalAmount={stats.paymentBreakdown.perechisleniye.total}
                    color="#f59e0b"
                  />
                )}
              </div>
            </div>

            <div style={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: '16px', padding: '18px' }}>
              <h3 style={{ margin: '0 0 16px 0', fontSize: '15px', fontWeight: '800', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>🏆</span> Eng Ko'p Daromad Keltirgan Qurtlar
              </h3>

              {stats.topProducts.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#64748b', padding: '20px' }}>
                  Ma'lumot mavjud emas
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {stats.topProducts.map((p, idx) => {
                    const isFullyPaid = p.debtSum === 0 || p.paidSum >= p.totalSum;
                    const isZeroPaid = p.paidSum === 0;
                    const percent = p.totalSum > 0 ? Math.round((p.paidSum / p.totalSum) * 100) : 100;
                    const isHalf = percent >= 45 && percent <= 55;

                    // Qaysi summa ko'rinadi: agar yarmi to'langan bo'lsa faqat yarmi, to'liq bo'lsa to'liq, qarzdor bo'lsa 0
                    const displayAmount = isFullyPaid ? p.totalSum : p.paidSum;

                    let statusLabel = "To'liq to'langan";
                    let statusColor = '#34d399';
                    let statusBg = 'rgba(16, 185, 129, 0.15)';
                    let statusBorder = 'rgba(16, 185, 129, 0.3)';

                    if (isZeroPaid) {
                      statusLabel = "Qarzdor";
                      statusColor = '#f87171';
                      statusBg = 'rgba(239, 68, 68, 0.15)';
                      statusBorder = 'rgba(239, 68, 68, 0.3)';
                    } else if (isHalf) {
                      statusLabel = "50% to'lagan";
                      statusColor = '#fbbf24';
                      statusBg = 'rgba(245, 158, 11, 0.15)';
                      statusBorder = 'rgba(245, 158, 11, 0.3)';
                    } else if (!isFullyPaid) {
                      statusLabel = `${percent}% to'lagan`;
                      statusColor = '#fbbf24';
                      statusBg = 'rgba(245, 158, 11, 0.15)';
                      statusBorder = 'rgba(245, 158, 11, 0.3)';
                    }

                    return (
                      <div key={idx} style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        background: '#020617',
                        borderRadius: '10px',
                        border: '1px solid #1e293b'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                          <span style={{
                            width: '24px', height: '24px', borderRadius: '50%',
                            background: idx === 0 ? '#fbbf24' : idx === 1 ? '#94a3b8' : '#b45309',
                            color: '#000', fontWeight: '800', fontSize: '11px',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            {idx + 1}
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '13px', fontWeight: '700', color: '#f1f5f9' }}>{p.name}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '11px', color: '#64748b' }}>Jami sotilgan: {p.totalQty} {p.unit}</span>
                              <span style={{
                                fontSize: '10px',
                                fontWeight: '700',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                background: statusBg,
                                color: statusColor,
                                border: `1px solid ${statusBorder}`,
                                display: 'inline-flex',
                                alignItems: 'center'
                              }}>
                                {statusLabel}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: '12px' }}>
                          <div style={{ fontSize: '13px', fontWeight: '800', color: isZeroPaid ? '#f87171' : '#34d399' }}>
                            {formatMoney(displayAmount)}
                          </div>
                          {!isFullyPaid && p.paidSum > 0 && (
                            <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '2px' }}>
                              Jami: {formatMoney(p.totalSum)}
                            </div>
                          )}
                          {isZeroPaid && (
                            <div style={{ fontSize: '10px', color: '#f87171', marginTop: '2px' }}>
                              Qarz: {formatMoney(p.totalSum)}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ─────────────────────────────────────────────────────────────────
          2-BO'LIM: 📑 QARZ DAFTARI (NASIYAGA OLGANLAR VA MA'LUMOTLARI)
      ───────────────────────────────────────────────────────────────── */}
      {activeSubTab === 'qarzlar' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Qarzlar umumiy statistikasi */}
          <div style={{
            background: 'linear-gradient(135deg, #450a0a 0%, #1e293b 100%)',
            border: '1.5px solid #ef4444',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '14px'
          }}>
            <div>
              <span style={{ fontSize: '13px', color: '#fca5a5', fontWeight: '700', textTransform: 'uppercase' }}>
                📑 Umumiy Qarz (Nasiyalar) Miqdori
              </span>
              <div style={{ fontSize: '32px', fontWeight: '900', color: '#ffffff', marginTop: '4px' }}>
                {formatMoney(totalDebtSum)}
              </div>
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#fca5a5' }}>
                {debtOrders.length} ta do'kon/mijozdan olinishi kutilayotgan pullar
              </p>
            </div>

            <input
              type="text"
              placeholder="🔍 Ism, do'kon, nomer yoki manzil bo'yicha..."
              value={debtSearch}
              onChange={e => setDebtSearch(e.target.value)}
              style={{
                padding: '10px 16px',
                background: '#020617',
                border: '1px solid #ef444460',
                borderRadius: '10px',
                color: '#fff',
                fontSize: '13px',
                width: '280px',
                outline: 'none'
              }}
            />
          </div>

          {/* Qarz olganlar ro'yxati */}
          {debtOrders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b', background: '#0f172a', borderRadius: '16px' }}>
              <span style={{ fontSize: '52px', display: 'block', marginBottom: '10px' }}>🎉</span>
              <h3 style={{ margin: 0, color: '#34d399', fontSize: '18px', fontWeight: '800' }}>Hozircha hech kimda qarz yo'q!</h3>
              <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '4px' }}>Barcha buyurtmalar to'lovi to'liq qilingan.</p>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
              gap: '16px'
            }}>
              {debtOrders.map((order, idx) => {
                const total = Number(order.totalSum) || 0;
                const paid = Number(order.paidAmount) || 0;
                const debt = Number(order.debtAmount !== undefined ? order.debtAmount : total - paid);

                return (
                  <div
                    key={order.id ? `${order.id}_${idx}` : idx}
                    style={{
                      background: '#0f172a',
                      border: '1.5px solid #ef444450',
                      borderRadius: '16px',
                      padding: '18px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '12px',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.3)'
                    }}
                  >
                    <div>
                      {/* Do'kon nomi va Ism-familiyasi */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '900', color: '#f8fafc' }}>
                            {order.shopName}
                          </h4>
                          <span style={{ fontSize: '13px', color: '#38bdf8', fontWeight: '700' }}>
                            👤 {order.contactPerson || "Do'kon egasi"}
                          </span>
                        </div>
                        <span style={{
                          background: '#450a0a',
                          color: '#fca5a5',
                          fontSize: '11px',
                          fontWeight: '800',
                          padding: '3px 8px',
                          borderRadius: '6px'
                        }}>
                          QARZ
                        </span>
                      </div>

                      {/* Telefon raqami va Joylashuvi */}
                      <div style={{ background: '#020617', padding: '12px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                          <IconPhone size={14} style={{ color: '#38bdf8' }} />
                          <a href={`tel:${order.phone}`} style={{ color: '#38bdf8', textDecoration: 'none', fontWeight: '700' }}>
                            {order.phone}
                          </a>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', color: '#cbd5e1' }}>
                          <IconMapPin size={14} style={{ color: '#f87171', marginTop: '2px', flexShrink: 0 }} />
                          <span>{order.address}</span>
                        </div>
                      </div>

                      {/* Nima olganligi (Tovarlar ro'yxati) */}
                      <div style={{ background: '#020617', padding: '10px 12px', borderRadius: '10px', marginBottom: '10px' }}>
                        <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', marginBottom: '6px' }}>
                          📦 Nima olganligi (Tovarlar):
                        </div>
                        {(order.items || []).map((it, idx) => (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#cbd5e1', marginBottom: '3px' }}>
                            <span>&bull; {it.name} ({it.quantity} {it.unit})</span>
                            <span style={{ fontWeight: '700', color: '#fbbf24' }}>{formatMoney(it.sum || it.price * it.quantity)}</span>
                          </div>
                        ))}
                      </div>

                      {/* Moliyaviy balans (Jami, Olingan, Qolgan qarz) */}
                      <div style={{
                        background: '#1a0d0d',
                        border: '1px solid #7f1d1d',
                        padding: '12px',
                        borderRadius: '10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#94a3b8' }}>
                          <span>Jami hisob:</span>
                          <span style={{ color: '#fff', fontWeight: '700' }}>{formatMoney(total)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#94a3b8' }}>
                          <span>Berilgan pul:</span>
                          <span style={{ color: '#34d399', fontWeight: '700' }}>{formatMoney(paid)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', borderTop: '1px solid #7f1d1d', paddingTop: '6px', marginTop: '4px' }}>
                          <strong style={{ color: '#fca5a5' }}>Qolgan Qarz:</strong>
                          <strong style={{ color: '#ef4444', fontSize: '16px' }}>{formatMoney(debt)}</strong>
                        </div>
                      </div>
                    </div>

                    {/* Harakatlar: Bog'lanish va Qarzni Yopish */}
                    <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid #1e293b', paddingTop: '12px' }}>
                      <a
                        href={`tel:${order.phone}`}
                        style={{
                          flex: 1,
                          background: '#1e3a5f',
                          color: '#60a5fa',
                          border: '1px solid #60a5fa40',
                          borderRadius: '8px',
                          padding: '8px 12px',
                          fontSize: '12px',
                          fontWeight: '700',
                          textDecoration: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px'
                        }}
                      >
                        <IconPhone size={13} /> Qo'ng'iroq
                      </a>

                      <button
                        type="button"
                        onClick={() => handlePayOffDebt(order)}
                        style={{
                          flex: 1,
                          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '8px',
                          padding: '8px 12px',
                          fontSize: '12px',
                          fontWeight: '800',
                          cursor: 'pointer'
                        }}
                      >
                        ✅ Qarz To'landi
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────
          3-BO'LIM: ❌ BEKOR QILINGAN BUYURTMALAR (DAROMADGA QO'SHILMAYDI)
      ───────────────────────────────────────────────────────────────── */}
      {activeSubTab === 'bekor' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{
            background: 'linear-gradient(135deg, #450a0a 0%, #1e293b 100%)',
            border: '1.5px solid #ef4444',
            borderRadius: '16px',
            padding: '18px'
          }}>
            <div style={{ fontSize: '13px', color: '#fca5a5', fontWeight: '800', textTransform: 'uppercase' }}>
              ❌ Bekor Qilingan Buyurtmalar ({cancelledOrdersList.length} ta)
            </div>
            <div style={{ fontSize: '24px', fontWeight: '900', color: '#ffffff', marginTop: '4px', textDecoration: 'line-through' }}>
              {formatMoney(cancelledOrdersList.reduce((s, o) => s + (Number(o.totalSum) || 0), 0))}
            </div>
            <div style={{ fontSize: '12px', color: '#fca5a5', marginTop: '4px' }}>
              Ushbu buyurtmalar jami savdo, tushum va yillik/oylik daromad hisobiga qo'shilmaydi.
            </div>
          </div>

          {cancelledOrdersList.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '50px 20px', color: '#64748b', background: '#0f172a', borderRadius: '16px' }}>
              ✅ Hozircha bekor qilingan buyurtmalar yo'q
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '14px' }}>
              {cancelledOrdersList.map((order, idx) => (
                <div key={order.id ? `${order.id}_${idx}` : idx} style={{
                  background: '#0f172a',
                  border: '1.5px solid #ef444450',
                  borderRadius: '14px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: '#f8fafc', fontSize: '15px' }}>{order.shopName}</strong>
                    <span style={{ fontSize: '11px', color: '#fca5a5', background: '#450a0a', padding: '2px 8px', borderRadius: '6px', fontWeight: '700' }}>❌ Bekor</span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                    {order.id} &bull; {formatTimeAgo(order.cancelledAt || order.createdAt)}
                  </div>
                  <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid #ef444460', borderRadius: '8px', padding: '8px 10px', fontSize: '12px', color: '#fecaca' }}>
                    <strong>Sabab:</strong> {order.cancelReason || "Sabab ko'rsatilmagan"}
                  </div>
                  <div style={{ fontSize: '12px', color: '#cbd5e1' }}>
                    📦 {order.summaryText || '—'}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', borderTop: '1px solid #1e293b', paddingTop: '6px' }}>
                    <span style={{ color: '#64748b' }}>Daromadga kirmaydi:</span>
                    <span style={{ color: '#f87171', fontWeight: '800', textDecoration: 'line-through' }}>{formatMoney(order.totalSum)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PaymentRow({ label, paidAmount, totalAmount, color }) {
  const percent = totalAmount > 0 ? Math.round((paidAmount / totalAmount) * 100) : (paidAmount > 0 ? 100 : 0);
  const remainingDebt = Math.max(0, totalAmount - paidAmount);

  return (
    <div style={{ background: '#020617', padding: '12px 14px', borderRadius: '12px', border: '1px solid #1e293b' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', marginBottom: '6px' }}>
        <span style={{ color: '#cbd5e1', fontWeight: '700' }}>{label}</span>
        <div style={{ textAlign: 'right' }}>
          <span style={{ fontWeight: '900', color, fontSize: '14px' }}>
            {formatMoney(paidAmount)}
          </span>
          <span style={{
            marginLeft: '6px',
            fontSize: '11px',
            fontWeight: '700',
            padding: '2px 6px',
            borderRadius: '4px',
            background: `${color}25`,
            color: color
          }}>
            {percent}% to'langan
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ width: '100%', height: '7px', background: '#0f172a', borderRadius: '99px', overflow: 'hidden', marginBottom: '6px' }}>
        <div style={{ width: `${percent}%`, height: '100%', background: color, borderRadius: '99px', transition: 'width 0.3s' }} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b' }}>
        <span>Jami buyurtma: {formatMoney(totalAmount)}</span>
        {remainingDebt > 0 ? (
          <span style={{ color: '#f87171', fontWeight: '600' }}>Qolgan qarz: {formatMoney(remainingDebt)}</span>
        ) : (
          <span style={{ color: '#34d399', fontWeight: '600' }}>✅ To'liq yopilgan</span>
        )}
      </div>
    </div>
  );
}

function statCardStyle(bg, border) {
  return {
    background: '#0f172a',
    border: `1px solid ${border}40`,
    borderRadius: '16px',
    padding: '16px 18px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.25)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between'
  };
}
