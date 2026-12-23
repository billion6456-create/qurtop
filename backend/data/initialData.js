// QURTOP Boshlang'ich Mahsulotlar va Buyurtmalar Ma'lumotlari

export const INITIAL_PRODUCTS = [
  {
    id: 'qurt-1',
    name: "Samarqand Klassik Sho'r Qurt",
    category: "shor",
    badge: "Eng Ko'p Sotiladigan",
    description: "An'anaviy Samarqand usulida tayyorlangan, tabiiy suzma va dengiz tuzi bilan quritilgan toza qurt. O'rtacha qattiqlikda, mazasi o'tkir sho'r.",
    color: "#e8ded1",
    tagColor: "#c28938",
    rating: 4.9,
    ordersCount: 342,
    stockStatus: "Omborda yetarli",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Quti)',
        sublabel: '1 karopka = 100 dona (5 kg)',
        price: 195000,
        unit: 'karopka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'pachka',
        label: '🛍️ Pachkali (Blok)',
        sublabel: '1 pachka = 20 dona qadoq',
        price: 45000,
        unit: 'pachka',
        minOrder: 3,
        step: 1
      },
      {
        type: 'kg',
        label: '⚖️ Kiloli (Vesovoy)',
        sublabel: 'Qop yoki chelakda',
        price: 42000,
        unit: 'kg',
        minOrder: 5,
        step: 5
      }
    ]
  },
  {
    id: 'qurt-2',
    name: "Dudlangan Xushbo'y Qurt",
    category: "dudlangan",
    badge: "Premial Nav",
    description: "Tabiiy mevali yog'och tutunida dudlangan qurt. Yoqimli dud hidi va nozik qovurilgan ta'mi bilan barcha pivo va choyxonalar sevimli gazagi.",
    color: "#a47148",
    tagColor: "#b25e24",
    rating: 5.0,
    ordersCount: 215,
    stockStatus: "Omborda yetarli",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Quti)',
        sublabel: '1 karopka = 80 dona vakuum qadoq',
        price: 245000,
        unit: 'karopka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'pachka',
        label: '🛍️ Pachkali (Blok)',
        sublabel: '1 pachka = 15 dona qadoqda',
        price: 52000,
        unit: 'pachka',
        minOrder: 2,
        step: 1
      },
      {
        type: 'kg',
        label: '⚖️ Kiloli (Vesovoy)',
        sublabel: 'Maxsus havo o\'tkazuvchi qopda',
        price: 54000,
        unit: 'kg',
        minOrder: 3,
        step: 1
      }
    ]
  },
  {
    id: 'qurt-3',
    name: "Qalampirli Achchiq Qurt (Spicy)",
    category: "achchiq",
    badge: "O'tkir Maza",
    description: "Quritilgan qizil qalampir, maydalangan zira va tog' ko'kati qo'shilgan o'tkir maza qurt. Ishtahani ochuvchi va qizdiruvchi.",
    color: "#d87a55",
    tagColor: "#d9381e",
    rating: 4.8,
    ordersCount: 180,
    stockStatus: "Omborda yetarli",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Quti)',
        sublabel: '1 karopka = 60 dona maxsus karopka',
        price: 185000,
        unit: 'karopka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'pachka',
        label: '🛍️ Pachkali (Blok)',
        sublabel: '1 pachka = 12 dona yorqin paket',
        price: 42000,
        unit: 'pachka',
        minOrder: 3,
        step: 1
      },
      {
        type: 'kg',
        label: '⚖️ Kiloli (Vesovoy)',
        sublabel: 'Ulgurji qoplarda',
        price: 46000,
        unit: 'kg',
        minOrder: 5,
        step: 5
      }
    ]
  },
  {
    id: 'qurt-4',
    name: "Surxondaryo Tosh Qurt (Qattiq)",
    category: "shor",
    badge: "Uzoq Saqlanuvchi",
    description: "Surxon tog'larida quyoshda toshdek qotirilgan, uzoq yo'llar va uzoq saqlashga mo'ljallangan qadimiy retsept bo'yicha tayyorlangan qurt.",
    color: "#f3ede3",
    tagColor: "#8b6f47",
    rating: 4.7,
    ordersCount: 290,
    stockStatus: "Omborda yetarli",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Quti)',
        sublabel: '1 karopka = 120 dona tosh qurt',
        price: 210000,
        unit: 'karopka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'pachka',
        label: '🛍️ Pachkali (Blok)',
        sublabel: '1 pachka = 25 dona',
        price: 48000,
        unit: 'pachka',
        minOrder: 2,
        step: 1
      },
      {
        type: 'kg',
        label: '⚖️ Kiloli (Vesovoy)',
        sublabel: '10 kg va 25 kg qoplar',
        price: 39000,
        unit: 'kg',
        minOrder: 10,
        step: 5
      }
    ]
  },
  {
    id: 'qurt-5',
    name: "Rayhonli & Tog' Yalpizli Qurt",
    category: "ziravorli",
    badge: "Maxsus Retsept",
    description: "Yangisi terilgan tog' rayhoni va yalpiz shirasi bilan qorilgan xushbo'y yashil chiziqli qurt. O'zgacha tetiklashtiruvchi maza.",
    color: "#9db893",
    tagColor: "#2e7d32",
    rating: 4.9,
    ordersCount: 130,
    stockStatus: "Omborda yetarli",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Quti)',
        sublabel: '1 karopka = 60 ta sovg\'abop quti',
        price: 220000,
        unit: 'karopka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'pachka',
        label: '🛍️ Pachkali (Blok)',
        sublabel: '1 pachka = 15 dona qadoq',
        price: 46000,
        unit: 'pachka',
        minOrder: 2,
        step: 1
      },
      {
        type: 'kg',
        label: '⚖️ Kiloli (Vesovoy)',
        sublabel: 'Kilogrammlab qadoqda',
        price: 48000,
        unit: 'kg',
        minOrder: 3,
        step: 1
      }
    ]
  },
  {
    id: 'qurt-6',
    name: "Sarimsoqli Gazak Qurt",
    category: "ziravorli",
    badge: "Yangi",
    description: "Tabiiy maydalangan sarimsoqpiyoz va qora murch uyg'unligi. Erkaklar va gazak ixlosmandlari uchun maxsus.",
    color: "#ded5c2",
    tagColor: "#785834",
    rating: 4.6,
    ordersCount: 95,
    stockStatus: "Omborda yetarli",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Quti)',
        sublabel: '1 karopka = 80 dona gazakbop',
        price: 215000,
        unit: 'karopka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'pachka',
        label: '🛍️ Pachkali (Blok)',
        sublabel: '1 pachka = 20 dona',
        price: 49000,
        unit: 'pachka',
        minOrder: 2,
        step: 1
      },
      {
        type: 'kg',
        label: '⚖️ Kiloli (Vesovoy)',
        sublabel: 'Maxsus yopiq chelakda',
        price: 47000,
        unit: 'kg',
        minOrder: 5,
        step: 1
      }
    ]
  },
  {
    id: 'qurt-7',
    name: "Mini Qurt Toshchalar (Kassa Uchun)",
    category: "qadoqlangan",
    badge: "Kassa Xiti",
    description: "Supermarket va oziq-ovqat do'konlari kassasi oldi javonlariga qo'yish uchun brendli kichik paketlarda qadoqlangan xaridorgir qurtlar.",
    color: "#f5f0e8",
    tagColor: "#d97706",
    rating: 4.9,
    ordersCount: 410,
    stockStatus: "Xaridorgir mahsulot",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Katta Quti)',
        sublabel: '1 karopka = 200 ta kichik paket',
        price: 360000,
        unit: 'karopka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'pachka',
        label: '🛍️ Pachkali (Kassa Bloki)',
        sublabel: '1 blok = 50 ta 40g lik paket',
        price: 98000,
        unit: 'pachka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'kg',
        label: '⚖️ Kiloli (Ulgurji)',
        sublabel: 'Chakana qadoqlash uchun',
        price: 58000,
        unit: 'kg',
        minOrder: 5,
        step: 5
      }
    ]
  },
  {
    id: 'qurt-8',
    name: "Qaymoqli Mayin Qurt (Yumshoq)",
    category: "shor",
    badge: "Yog'li Qaymoq",
    description: "Eritilgan tabiiy sariyog' va yangi suzma qorishmasidan tayyorlangan yumshoqroq, tishga botmaydigan og'izda eriydigan nozik qurt.",
    color: "#fbf3db",
    tagColor: "#b48316",
    rating: 4.9,
    ordersCount: 165,
    stockStatus: "Omborda yetarli",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Quti)',
        sublabel: '1 karopka = 50 dona mayin qurt',
        price: 230000,
        unit: 'karopka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'pachka',
        label: '🛍️ Pachkali (Blok)',
        sublabel: '1 pachka = 10 dona',
        price: 49000,
        unit: 'pachka',
        minOrder: 3,
        step: 1
      },
      {
        type: 'kg',
        label: '⚖️ Kiloli (Vesovoy)',
        sublabel: '4 kg va 8 kg chelaklarda',
        price: 52000,
        unit: 'kg',
        minOrder: 4,
        step: 2
      }
    ]
  }
];

export const INITIAL_ORDERS = [
  {
    id: "ORD-9482",
    createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    shopName: "Rayhon Supermarket (Filial 4)",
    contactPerson: "Rustam aka",
    phone: "+998 90 987 65 43",
    address: "Toshkent sh., Chilonzor 9-mavze, 24-uy oldi",
    location: {
      lat: 41.27214,
      lng: 69.20452,
      accuracy: 8,
      source: "GPS Jonli Lokatsiya"
    },
    items: [
      {
        id: 'qurt-1',
        packageType: 'karopka',
        name: "Samarqand Klassik Sho'r Qurt",
        formatLabel: "📦 Karopkali (100 dona)",
        unit: "karopka",
        quantity: 3,
        price: 195000,
        sum: 585000
      },
      {
        id: 'qurt-7',
        packageType: 'pachka',
        name: "Mini Qurt Toshchalar (Kassa)",
        formatLabel: "🛍️ Pachkali (50 ta paket)",
        unit: "pachka",
        quantity: 4,
        price: 98000,
        sum: 392000
      },
      {
        id: 'qurt-2',
        packageType: 'kg',
        name: "Dudlangan Xushbo'y Qurt",
        formatLabel: "⚖️ Kiloli (Vesovoy)",
        unit: "kg",
        quantity: 10,
        price: 54000,
        sum: 540000
      }
    ],
    totalSum: 1517000,
    summaryText: "3 karopka, 4 pachka, 10 kg",
    paymentMethod: "Naqd pul (yetkazilganda)",
    comment: "Karopkalari ezilmagan bo'lsin, kassa yoniga qo'yiladi.",
    status: "yangi"
  },
  {
    id: "ORD-9479",
    createdAt: new Date(Date.now() - 48 * 60 * 1000).toISOString(),
    shopName: "Baraka 24 Minimalmarket",
    contactPerson: "Jamshid Qodirov",
    phone: "+998 93 456 12 34",
    address: "Toshkent sh., Yunusobod 11-kvartal, Megaplanet orqasi",
    location: {
      lat: 41.36541,
      lng: 69.28912,
      accuracy: 12,
      source: "GPS Jonli Lokatsiya"
    },
    items: [
      {
        id: 'qurt-3',
        packageType: 'karopka',
        name: "Qalampirli Achchiq Qurt",
        formatLabel: "📦 Karopkali (60 dona)",
        unit: "karopka",
        quantity: 2,
        price: 185000,
        sum: 370000
      },
      {
        id: 'qurt-1',
        packageType: 'pachka',
        name: "Samarqand Klassik Sho'r Qurt",
        formatLabel: "🛍️ Pachkali (20 dona)",
        unit: "pachka",
        quantity: 6,
        price: 45000,
        sum: 270000
      }
    ],
    totalSum: 640000,
    summaryText: "2 karopka, 6 pachka",
    paymentMethod: "Humo / Uzcard (Terminall)",
    comment: "Kassa cheki va nakladnoy tayyorlab kelinglar.",
    status: "yolda"
  },
  {
    id: "ORD-9471",
    createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    shopName: "Toshkent Chorsu Maydon Savdo",
    contactPerson: "Sherzodbek",
    phone: "+998 97 712 33 44",
    address: "Toshkent sh., Chorsu bozori, 4-qator, 88-do'kon",
    location: {
      lat: 41.32675,
      lng: 69.23721,
      accuracy: 6,
      source: "GPS Jonli Lokatsiya"
    },
    items: [
      {
        id: 'qurt-4',
        packageType: 'kg',
        name: "Surxondaryo Tosh Qurt (Qattiq)",
        formatLabel: "⚖️ Kiloli (Qoplarda)",
        unit: "kg",
        quantity: 50,
        price: 39000,
        sum: 1950000
      },
      {
        id: 'qurt-2',
        packageType: 'karopka',
        name: "Dudlangan Xushbo'y Qurt",
        formatLabel: "📦 Karopkali (80 dona)",
        unit: "karopka",
        quantity: 5,
        price: 245000,
        sum: 1225000
      }
    ],
    totalSum: 3175000,
    summaryText: "5 karopka, 50 kg",
    paymentMethod: "Perechisleniye / Hisob raqamga",
    comment: "Dillerlik shartnomasi asosida.",
    status: "yetkazildi"
  }
];

