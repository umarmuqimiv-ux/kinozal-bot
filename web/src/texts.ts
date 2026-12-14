export const WEB_TEXTS = {
  appName: 'KinoZal',
  loading: 'Yuklanmoqda...',
  retry: 'Qayta urinish',
  close: 'Yopish',
  cancel: 'Bekor qilish',
  save: 'Saqlash',
  delete: "O'chirish",
  edit: 'Tahrirlash',
  all: 'Barchasi',

  nav: {
    home: 'Bosh sahifa',
    search: 'Qidiruv',
    library: "Ro'yxatim",
    admin: 'Admin',
  },

  auth: {
    outsideTelegramTitle: 'Telegram Mini App orqali oching',
    outsideTelegramDesc:
      "Xavfsizlik uchun ushbu ilova faqat Telegram ichida rasmiy initData orqali ishlaydi. Botingizga o'tib KinoZal tugmasini bosing.",
    bannedTitle: 'Kirish cheklangan',
    errorTitle: 'Ulanish xatoligi',
  },

  subscription: {
    title: "Majburiy obuna",
    subtitle: "Kinolarni tomosha qilish uchun quyidagi kanallarga obuna bo'ling:",
    joinBtn: "Obuna bo'lish",
    verifyBtn: '✅ Tekshirish',
    stillMissing: "Hali barcha kanallarga obuna bo'lmadingiz.",
  },

  home: {
    featuredBadge: 'Tavsiya etiladi',
    watchNow: '▶ Tomosha qilish',
    details: 'Batafsil',
    newestTitle: '🆕 Yangi kinolar',
    topTitle: '🔥 Top kinolar',
    emptyCatalog: "Hozircha nashr qilingan kinolar yo'q.",
  },

  search: {
    placeholder: "Kino nomi bo'yicha qidirish...",
    filtersTitle: 'Filtrlar',
    genre: 'Janr',
    year: 'Yil',
    language: 'Til',
    sortNewest: 'Yangi',
    sortTop: 'Mashhur',
    resetFilters: 'Tozalash',
    noResults: "So'rovingiz bo'yicha kino topilmadi.",
    resultsCount: (count: number) => `${count} ta kino topildi`,
  },

  movie: {
    watchBtn: '▶ Tomosha qilish',
    sendingToChat: 'Yuborilmoqda...',
    sentToChatSuccess: '✅ Kino Telegram chatingizga yuborildi!',
    addFavorite: 'Sevimlilarga',
    removeFavorite: 'Sevimlilardan olish',
    shareBtn: 'Ulashish',
    shareCopied: 'Havola nusxalandi!',
    codeLabel: 'Kod',
    genreLabel: 'Janr',
    yearLabel: 'Yil',
    languageLabel: 'Til',
    qualityLabel: 'Sifat',
    durationLabel: 'Davomiyligi',
    durationUnit: 'daq',
    viewsLabel: "Ko'rishlar",
    descriptionTitle: 'Tavsif',
    onlinePlayerTitle: 'Onlayn pleer',
  },

  library: {
    favoritesTab: '❤️ Sevimlilar',
    historyTab: "🕒 Ko'rilganlar",
    emptyFavorites: "Sevimlilar ro'yxatingiz hozircha bo'sh.",
    emptyHistory: "Hali birorta kino tomosha qilmadingiz.",
  },

  admin: {
    title: 'Admin boshqaruvi',
    tabs: {
      movies: 'Kinolar',
      stats: 'Statistika',
      broadcast: 'Xabar',
      settings: 'Kanallar & Userlar',
    },
    draftsSection: '📥 Yangi yuklangan kinolar (Qoralamalar)',
    draftHint:
      "Yangi kino qo'shish uchun videoni botning shaxsiy chatiga yuboring — u avtomatik shu yerda paydo bo'ladi.",
    publishedSection: '🎬 Nashr qilingan kinolar',
    noDrafts: "Yangi yuklangan qoralamalar yo'q.",
    noMovies: "Kinolar topilmadi.",
    statusDraft: 'Qoralama',
    statusPublished: 'Nashr qilingan',
    featuredBadge: 'Banner',

    form: {
      editTitle: 'Kinoni tahrirlash',
      posterLabel: 'Poster rasmi (Telegramga yuklanadi)',
      uploadPoster: '🖼 Poster tanlash',
      uploadingPoster: 'Yuklanmoqda...',
      title: 'Kino nomi',
      code: 'Kino kodi',
      description: 'Tavsif',
      genre: 'Janr (vergul bilan)',
      year: 'Yil',
      language: 'Til',
      quality: 'Sifat',
      duration: 'Davomiyligi (daqiqa)',
      videoUrl: 'Tashqi video URL (ixtiyoriy, masalan R2)',
      isPublished: 'Nashr qilish (foydalanuvchilarga ko‘rinsin)',
      isFeatured: 'Bosh sahifa banneriga chiqarish',
      savePublish: 'Saqlash',
      confirmDelete: "Haqiqatan ham bu kinoni o'chirmoqchimisiz?",
    },

    stats: {
      totalUsers: 'Jami foydalanuvchilar',
      todayUsers: 'Bugun',
      weekUsers: '7 kunda',
      totalMovies: 'Jami kinolar',
      publishedShort: 'nashr',
      draftShort: 'qoralama',
      dailyChartTitle: '📈 Kunlik faollik (oxirgi 7 kun)',
      legendUsers: 'Yangi foydalanuvchilar',
      legendWatches: "Ko'rishlar",
      topMoviesTitle: "🔥 Eng ko'p ko'rilgan kinolar",
    },

    broadcast: {
      title: '📣 Ommaviy xabar yuborish',
      textPlaceholder: 'Barcha foydalanuvchilarga yuboriladigan xabar matnini yozing...',
      imageLabel: 'Rasm biriktirish (ixtiyoriy)',
      sendBtn: 'Barchaga yuborish',
      sending: 'Yuborilmoqda... Iltimos kuting.',
      reportTitle: '✅ Xabar yuborish yakunlandi',
      reportSummary: (r: { total: number; sent: number; blocked: number; failed: number; durationSec: number }) =>
        `Jami: ${r.total} | Yetkazildi: ${r.sent} | Bloklagan: ${r.blocked} | Xato: ${r.failed} | Vaqt: ${r.durationSec}s`,
    },

    channels: {
      title: '📢 Majburiy obuna kanallari',
      identifierPlaceholder: '@kanal_username yoki -100...',
      invitePlaceholder: 'Taklif havolasi (shaxsiy kanal bo‘lsa)',
      addBtn: "Kanal qo'shish",
      empty: "Majburiy kanallar yo'q.",
    },

    users: {
      title: '👥 Foydalanuvchilar (Ban / Unban)',
      banBtn: 'Ban',
      unbanBtn: 'Unban',
      bannedTag: 'Banlangan',
      reasonPrompt: 'Ban sababini kiriting (ixtiyoriy):',
    },
  },
} as const;
