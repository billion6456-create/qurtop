// QURTOP rasmiy mahsulotlar va boshlang'ich ma'lumotlar bazasi
// Qurt turlari: Kiloli (kg), Pachkali (blok) va Karopkali (quti)

export const INITIAL_PRODUCTS = [
  {
    id: 'qurt-1',
    name: "Samarqand Klassik Sho'r Qurt",
    category: "shor",
    badge: "Eng Ko'p Sotiladigan",
    discountPercent: 10,
    description: "An'anaviy Samarqand usulida tayyorlangan, tabiiy suzma va dengiz tuzi bilan quritilgan toza qurt. O'rtacha qattiqlikda, mazasi o'tkir sho'r.",
    color: "#e8ded1",
    tagColor: "#c28938",
    rating: 4.9,
    ordersCount: 0,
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
    ordersCount: 0,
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
        sublabel: "Maxsus havo o'tkazuvchi qopda",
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
    discountPercent: 15,
    description: "Quritilgan qizil qalampir, maydalangan zira va tog' ko'kati qo'shilgan o'tkir maza qurt. Ishtahani ochuvchi va qizdiruvchi.",
    color: "#d87a55",
    tagColor: "#d9381e",
    rating: 4.8,
    ordersCount: 0,
    stockStatus: "Omborda yetarli",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Quti)',
        sublabel: '1 karopka = 80 dona qadoq',
        price: 210000,
        unit: 'karopka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'pachka',
        label: '🛍️ Pachkali (Blok)',
        sublabel: '1 pachka = 20 dona qadoq',
        price: 48000,
        unit: 'pachka',
        minOrder: 2,
        step: 1
      },
      {
        type: 'kg',
        label: '⚖️ Kiloli (Vesovoy)',
        sublabel: 'Zichlangan konteynerda',
        price: 45000,
        unit: 'kg',
        minOrder: 5,
        step: 1
      }
    ]
  },
  {
    id: 'qurt-4',
    name: "Tog' Rayhonli Qurt (Ziravorli)",
    category: "ziravorli",
    badge: "Tabiiy Gi'yoh",
    description: "Tog' rayhoni, kashnich urug'i va shivit bilan boyitilgan xushbo'y qurt. Yozgi salqin ichimliklar bilan zo'r ketadi.",
    color: "#c5d1b8",
    tagColor: "#4f772d",
    rating: 4.7,
    ordersCount: 0,
    stockStatus: "Omborda yetarli",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Quti)',
        sublabel: '1 karopka = 80 dona',
        price: 205000,
        unit: 'karopka',
        minOrder: 1,
        step: 1
      },
      {
        type: 'pachka',
        label: '🛍️ Pachkali (Blok)',
        sublabel: '1 pachka = 20 dona',
        price: 46000,
        unit: 'pachka',
        minOrder: 2,
        step: 1
      },
      {
        type: 'kg',
        label: '⚖️ Kiloli (Vesovoy)',
        sublabel: 'Chelakda qadoqlangan',
        price: 44000,
        unit: 'kg',
        minOrder: 5,
        step: 1
      }
    ]
  },
  {
    id: 'qurt-5',
    name: "Qurtob & Sho'rva Uchun Ezilgan Qurt",
    category: "shor",
    badge: "Oshxona Xiti",
    description: "Milliy taomlar — qurtob, moshxo'rda va sho'rvalar uchun maxsus tayyorlangan tez eruvchi mayin qurt toshchalari.",
    color: "#f2eadf",
    tagColor: "#8b6d46",
    rating: 4.8,
    ordersCount: 0,
    stockStatus: "Omborda yetarli",
    packageOptions: [
      {
        type: 'karopka',
        label: '📦 Karopkali (Quti)',
        sublabel: '1 karopka = 60 dona yirik',
        price: 185000,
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
    ordersCount: 0,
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
    ordersCount: 0,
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
    ordersCount: 0,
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

export const INITIAL_ORDERS = [];

export const INITIAL_WORKERS = [];
