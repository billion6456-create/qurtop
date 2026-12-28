// OFTOB QURT rasmiy mahsulotlar va boshlang'ich ma'lumotlar bazasi
// Boshlang'ich holatda 0 ta mahsulot — mahsulotlar Admin panel orqali qo'shiladi.

export const INITIAL_PRODUCTS = [
  {
    id: 'oftob-qurt-klassik',
    name: 'Oftob Qurt Klassik',
    category: 'shor',
    badge: 'Yangi',
    description: "Tabiiy Andijon usulida tayyorlangan sara oftob qurt. Do'konlar va ulgurji savdo uchun qulay qadoqda.",
    fullDescription: "100% tabiiy suzmadan tayyorlangan, tuz va ziravorlari me'yorida bo'lgan Andijon klassik qurti. Do'kon rastalari va ulgurji xaridorlar uchun maxsus qadoqlangan.",
    color: '#e8ded1',
    tagColor: '#f59e0b',
    rating: 5.0,
    ordersCount: 12,
    stockStatus: 'Omborda yetarli',
    stockCount: 50,
    discountPercent: 0,
    image: '',
    packageOptions: [
      { type: 'karopka', label: '📦 Karopkali', sublabel: '1 karopka = 100 dona', price: 190000, unit: 'karopka', minOrder: 1, step: 1 },
      { type: 'pachka', label: '🛍️ Pachkali', sublabel: '1 pachka = 10 dona', price: 22000, unit: 'pachka', minOrder: 1, step: 1 },
      { type: 'kg', label: '⚖️ Kiloli', sublabel: 'Kiloli qopda', price: 45000, unit: 'kg', minOrder: 1, step: 1 }
    ]
  },
];

export const INITIAL_ORDERS = [];

export const INITIAL_WORKERS = [];
