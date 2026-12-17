import { dateKey, defaultAccess, type Campaign, type State } from './model.ts';
import { boardDefaults } from './game-boards.ts';

const places = [
  ['Sudirman Central', 'Jakarta Selatan', 'DKI Jakarta'],
  ['Kemang Avenue', 'Jakarta Selatan', 'DKI Jakarta'],
  ['Menteng Corner', 'Jakarta Pusat', 'DKI Jakarta'],
  ['Setiabudi Terrace', 'Jakarta Selatan', 'DKI Jakarta'],
  ['Kelapa Gading Walk', 'Jakarta Utara', 'DKI Jakarta'],
  ['Puri Junction', 'Jakarta Barat', 'DKI Jakarta'],
  ['Rawamangun Plaza', 'Jakarta Timur', 'DKI Jakarta'],
  ['Bintaro Exchange', 'Tangerang Selatan', 'Banten'],
  ['Serpong Point', 'Tangerang Selatan', 'Banten'],
  ['Bekasi Boulevard', 'Bekasi', 'Jawa Barat'],
  ['Depok Margonda', 'Depok', 'Jawa Barat'],
  ['Cibubur Gateway', 'Bogor', 'Jawa Barat'],
];
export function blankCampaign(): Campaign {
  const now = Date.now();
  return {
    id: '',
    name: '',
    sponsor: '',
    description: '',
    type: 'Video & game',
    start: dateKey(now),
    end: dateKey(now + 30 * 86400000),
    stores: [],
    status: 'Draft',
    priority: 10,
    banner: '/creative/kopi-loka.png',
    bannerFormat: 'medium',
    video: '',
    seconds: 7,
    game: 'spin',
    questions: [
      {
        prompt: 'Produk apa yang ditampilkan pada gambar?',
        options: ['Kopi susu', 'Teh melati', 'Air mineral'],
        correct: 0,
        hint: 'Minuman dengan aroma biji panggang.',
        image: '/creative/kopi-loka.png',
      },
      {
        prompt: 'Apa nama sponsor kampanye ini?',
        options: ['Rasa Rimba', 'Kopi Loka', 'Sora Soda'],
        correct: 1,
        hint: 'Perhatikan tulisan di kaleng.',
        image: '/creative/kopi-loka.png',
      },
      {
        prompt: 'Bagaimana menggunakan voucher demo?',
        options: ['Tunjukkan di kasir', 'Kirim lewat SMS', 'Cetak poster'],
        correct: 0,
        hint: 'Siapkan QR atau kode voucher.',
        image: '',
      },
    ],
    prizes: [
      { label: 'Rp5.000', value: 5000, weight: 55 },
      { label: 'Rp10.000', value: 10000, weight: 25 },
      { label: 'Rp15.000', value: 15000, weight: 20 },
    ],
    minScore: 2,
    boardSettings: { ...boardDefaults, memoryImages: [] },
    rewardName: 'Potongan Belanja',
    amount: 5000,
    rewardType: 'Fixed discount',
    quantity: 500,
    validity: 7,
    terms: 'Berlaku satu kali di gerai demo yang berpartisipasi. Tidak dapat diuangkan.',
    social: [],
    cta: 'Main & Menang',
    target: 25000,
    maxParticipants: 2000,
  };
}
export function demoGameCampaigns(): Campaign[] {
  const now = Date.now();
  const shared: Campaign = {
    ...blankCampaign(),
    sponsor: 'kopi-loka',
    status: 'Active',
    priority: 110,
    start: dateKey(now),
    end: dateKey(now + 90 * 86400000),
    type: 'Sponsored game',
    questions: [],
    amount: 10000,
  };
  return [
    {
      ...shared,
      id: 'kampanye-scratch',
      name: 'Kopi Loka Scratch & Win',
      description: 'Gosok kartu untuk mengungkap voucher dari Kopi Loka.',
      stores: ['store-009'],
      game: 'scratch',
      cta: 'Gosok kartu',
    },
    {
      ...shared,
      id: 'kampanye-memory',
      name: 'Kopi Loka Memory Match',
      description: 'Temukan delapan pasangan kartu untuk memperoleh voucher belanja.',
      stores: ['store-010'],
      game: 'memory',
      cta: 'Cari pasangan',
      boardSettings: { ...boardDefaults, memoryImages: ['/creative/kopi-loka.png'] },
    },
    {
      ...shared,
      id: 'kampanye-puzzle',
      name: 'Kopi Loka Slide Puzzle',
      description: 'Geser keping untuk menyusun gambar Kopi Loka dan meraih voucher belanja.',
      stores: ['store-011'],
      game: 'puzzle',
      cta: 'Susun puzzle',
      boardSettings: { ...boardDefaults, puzzleImage: '/creative/kopi-loka.png' },
    },
  ];
}
export function makeSeed(): State {
  const now = Date.now();
  const stores: State['stores'] = places.map(([name, city, region], index) => {
    const suffix = String(index + 1).padStart(3, '0');
    return {
      id: 'store-' + suffix,
      code: 'FM-DEMO-' + suffix,
      name,
      address: 'Area ' + name + ' (lokasi ilustratif)',
      city,
      region,
      status: index === 11 ? 'Offline' : 'Active',
      gateway: 'GW-DEMO-' + suffix,
    };
  });
  const sponsors: State['sponsors'] = [
    {
      id: 'kopi-loka',
      name: 'Kopi Loka',
      category: 'Food & Beverage',
      color: '#00783f',
      logo: '',
      description: 'Fictional Indonesian ready-to-drink coffee brand.',
      contact: 'Demo team',
      email: '',
      website: '',
      social: '',
      plan: 'Engage',
    },
    {
      id: 'sora-soda',
      name: 'Sora Soda',
      category: 'Beverage',
      color: '#0074c8',
      logo: '',
      description: 'Illustrative sparkling drink sponsor.',
      contact: 'Demo team',
      email: '',
      website: '',
      social: '',
      plan: 'Premium',
    },
    {
      id: 'rasa-rimba',
      name: 'Rasa Rimba',
      category: 'FMCG',
      color: '#a65c00',
      logo: '',
      description: 'Illustrative convenience snack sponsor.',
      contact: 'Demo team',
      email: '',
      website: '',
      social: '',
      plan: 'Basic',
    },
  ];
  const common = {
    ...blankCampaign(),
    start: dateKey(now - 90 * 86400000),
    end: dateKey(now + 90 * 86400000),
  };
  const campaigns: Campaign[] = [
    {
      ...common,
      id: 'kampanye-kopi',
      sponsor: 'kopi-loka',
      name: 'Kopi Loka Spin & Win',
      description: 'Segarkan harimu dengan Kopi Loka. Putar roda dan raih voucher belanja.',
      status: 'Active',
      priority: 80,
    },
    {
      ...common,
      id: 'kampanye-quiz',
      sponsor: 'rasa-rimba',
      name: 'Rasa Rimba Quiz Challenge',
      description: 'Uji pengetahuan dan kumpulkan reward belanja.',
      status: 'Active',
      stores: [stores[4].id, stores[5].id],
      game: 'quiz',
      priority: 90,
      banner: '',
      cta: 'Mulai Kuis',
      questions: [
        {
          prompt: 'Apa nama sponsor kampanye ini?',
          options: ['Rasa Rimba', 'Kopi Loka', 'Sora Soda'],
          correct: 0,
          hint: 'Lihat label sponsor.',
          image: '',
        },
        {
          prompt: 'Di mana voucher ini bisa dipakai?',
          options: ['Di kasir demo', 'Di media sosial', 'Di ATM'],
          correct: 0,
          hint: 'Tunjukkan kode voucher.',
          image: '',
        },
      ],
    },
    {
      ...common,
      id: 'kampanye-tebak',
      sponsor: 'kopi-loka',
      name: 'Kopi Loka Product Discovery',
      description: 'Tebak produk dan dapatkan hadiah.',
      status: 'Paused',
      game: 'guess',
      priority: 95,
      cta: 'Tebak Produknya',
    },
    ...demoGameCampaigns(),
  ];
  const history: State['history'] = [];
  for (let day = 1; day <= 90; day++) {
    for (let index = 0; index < stores.length; index++) {
      const wave = [0.85, 0.76, 0.92, 1, 0.9, 1.15, 1.21][(day + 1) % 7];
      const users = Math.round(
        (175 + ((index * 67 + day * 11) % 90) + (90 - day) * 1.9) * wave * (1 - index * 0.045),
      );
      const impressions = Math.round(users * (0.78 + (index % 3) * 0.035));
      const engagement = Math.round(impressions * (0.23 + (index % 4) * 0.055));
      const claimed = Math.round(engagement * 0.49);
      history.push({
        date: dateKey(now - day * 86400000),
        store: stores[index].id,
        campaign: campaigns[index % 3].id,
        users,
        newUsers: Math.round(users * (0.59 + (day % 4) * 0.056)),
        impressions,
        completed: Math.round(impressions * 0.84),
        engagement,
        claimed,
        redeemed: Math.round(claimed * 0.53),
        average: 780 + ((day * 79 + index * 71) % 950),
        qr: Math.round(users * 0.23),
        voucher: Math.round(users * 0.08),
        direct: Math.round(users * 0.69),
      });
    }
  }
  return {
    stores,
    sponsors,
    campaigns,
    history,
    sessions: [],
    vouchers: [],
    events: [],
    audit: [],
    limits: {},
    passwords: {},
    resets: {},
    assets: [
      {
        id: 'kopi-pack-shot',
        name: 'Kopi Loka campaign artwork',
        category: 'Welcome banner',
        kind: 'image',
        url: '/creative/kopi-loka.png',
      },
    ],
    settings: {
      access: structuredClone(defaultAccess),
      welcome: 'WiFi gratis di FamilyMart',
      terms:
        'Gunakan akses demo ini secara wajar. Voucher dan gerai di platform ini bersifat ilustratif.',
      privacy:
        'Gunakan nomor contoh. Demo memproses persetujuan dan menyimpan pengenal turunan untuk mencegah klaim ganda. Nomor telepon asli tidak disimpan.',
      cta: 'Hubungkan sekarang',
    },
  };
}
