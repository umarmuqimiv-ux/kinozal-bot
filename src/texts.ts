export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface MovieCardData {
  code: number;
  title: string;
  description: string;
  genre: string;
  year: number;
  language: string;
  quality: string;
  views: number;
}

export const TEXTS = {
  // General & Navigation
  welcome: (firstName: string) =>
    `🎬 <b>Assalomu alaykum, ${escapeHtml(firstName)}!</b>\n\n` +
    `<b>KinoZal</b> botiga xush kelibsiz!\n\n` +
    `📌 Kino tomosha qilish uchun <b>kino kodini</b> yuboring (masalan: <code>101</code>) ` +
    `yoki quyidagi menyudan foydalaning:`,

  help:
    `ℹ️ <b>Botdan foydalanish qo'llanmasi:</b>\n\n` +
    `• <b>Kino kodi</b> — istalgan raqamli kodni yuboring (masalan: <code>101</code>).\n` +
    `• <b>Qidiruv</b> — kino nomini yoki uning bir qismini yozing.\n` +
    `• <b>Janrlar / Yangi / Top</b> — pastki tugmalar orqali saralangan kinolarni ko'ring.`,

  unknownInput:
    `🤔 Kechirasiz, tushunmadim.\n` +
    `Kino kodini (raqam) yuboring yoki menyudan kerakli bo'limni tanlang.`,

  rateLimitWarning: `⏳ Iltimos, biroz sekinroq! Sekundiga ko'pi bilan 1 ta so'rov yuborish mumkin.`,
  bannedUser: (reason?: string | null) =>
    `🚫 <b>Siz botdan foydalanishdan cheklangansiz.</b>` +
    (reason ? `\n\n📝 Sabab: ${escapeHtml(reason)}` : ''),

  unexpectedError: `⚠️ Kutilmagan xatolik yuz berdi. Iltimos, keyinroq qayta urinib ko'ring.`,
  cancelled: `❌ Amal bekor qilindi.`,
  actionExpired: `⌛ Bu amal muddati tugagan. Qaytadan urinib ko'ring.`,

  // Reply Keyboard Buttons
  buttons: {
    openMiniApp: `🎬 KinoZal'ni ochish`,
    searchByName: `🔍 Nomi bo'yicha qidirish`,
    genres: `🎭 Janrlar`,
    newMovies: `🆕 Yangi kinolar`,
    topMovies: `🔥 Top kinolar`,
    help: `ℹ️ Yordam`,
    cancel: `❌ Bekor qilish`,
    checkSubscription: `✅ Tekshirish`,
    shareMovie: `📤 Ulashish`,
    back: `⬅️ Orqaga`,
    prevPage: `◀️ Oldingi`,
    nextPage: `Keyingi ▶️`,
    skip: `⏭ O'tkazib yuborish`,
    confirmYes: `✅ Tasdiqlash`,
    confirmNo: `❌ Bekor qilish`,
  },

  // Subscription Gate
  subscriptionRequired:
    `📢 <b>Botdan foydalanish uchun quyidagi kanallarga obuna bo'ling:</b>\n\n` +
    `Obuna bo'lgach, <b>"${`✅ Tekshirish`}"</b> tugmasini bosing.`,
  subscriptionNotComplete: `❗️ Siz hali barcha kanallarga obuna bo'lmadingiz. Iltimos, barcha kanallarga a'zo bo'lib qayta tekshiring.`,
  subscriptionVerified: `✅ Obuna tasdiqlandi! Endi botdan bemalol foydalanishingiz mumkin.`,
  subscriptionChannelPrefix: `📢`,

  // Movie Display & Search
  movieCaption: (m: MovieCardData) =>
    `🎬 <b>${escapeHtml(m.title)}</b>\n\n` +
    `🔢 <b>Kodi:</b> <code>${m.code}</code>\n` +
    `🎭 <b>Janri:</b> ${escapeHtml(m.genre)}\n` +
    `📅 <b>Yili:</b> ${m.year}\n` +
    `🗣 <b>Tili:</b> ${escapeHtml(m.language)}\n` +
    `💿 <b>Sifati:</b> ${escapeHtml(m.quality)}\n` +
    `👁 <b>Ko'rishlar:</b> ${m.views}\n\n` +
    `📝 <b>Tavsif:</b>\n${escapeHtml(m.description)}`,

  movieShareText: (title: string, code: number) =>
    `🎬 "${title}" (Kod: ${code}) — KinoZal botida tomosha qiling!`,

  movieNotFoundByCode: (code: number) =>
    `😕 <code>${code}</code> kodli kino topilmadi.\nBoshqa kod kiriting yoki nom bo'yicha qidiring.`,

  enterSearchQuery:
    `🔍 Qidirmoqchi bo'lgan kino nomini kiriting (kamida 2 ta belgi):`,
  searchQueryTooShort: `❗️ Iltimos, qidiruv uchun kamida 2 ta belgi kiriting.`,
  searchResultsHeader: (query: string, total: number, page: number, totalPages: number) =>
    `🔍 <b>"${escapeHtml(query)}"</b> bo'yicha natijalar (${total} ta)\n` +
    `📄 Sahifa: ${page}/${totalPages}`,
  searchNoResults: (query: string) =>
    `😕 <b>"${escapeHtml(query)}"</b> bo'yicha hech qanday kino topilmadi.`,

  selectGenre: `🎭 <b>Janrni tanlang:</b>`,
  noGenresAvailable: `📭 Hozircha kinolar bazasi bo'sh.`,
  genreResultsHeader: (genre: string, total: number, page: number, totalPages: number) =>
    `🎭 <b>Janr:</b> ${escapeHtml(genre)} (${total} ta kino)\n` +
    `📄 Sahifa: ${page}/${totalPages}`,
  newMoviesHeader: (total: number, page: number, totalPages: number) =>
    `🆕 <b>Yangi qo'shilgan kinolar</b> (${total} ta)\n` +
    `📄 Sahifa: ${page}/${totalPages}`,
  topMoviesHeader: (total: number, page: number, totalPages: number) =>
    `🔥 <b>Eng ko'p ko'rilgan kinolar</b> (${total} ta)\n` +
    `📄 Sahifa: ${page}/${totalPages}`,
  noMoviesAvailable: `📭 Hozircha kinolar mavjud emas.`,

  // Admin Panel
  admin: {
    noAccess: `⛔️ Sizda admin huquqi mavjud emas.`,
    panelTitle: `🛠 <b>Admin paneli</b>\n\nKerakli bo'limni tanlang:`,
    buttons: {
      addMovie: `➕ Kino qo'shish`,
      editMovie: `✏️ Kinoni tahrirlash`,
      deleteMovie: `🗑 Kinoni o'chirish`,
      channels: `📢 Kanallar`,
      stats: `📊 Statistika`,
      broadcast: `📣 Ommaviy xabar`,
      admins: `👮‍♂️ Adminlar`,
      banUnban: `🚫 Ban / Unban`,
      exportCsv: `📥 Foydalanuvchilar (CSV)`,
      close: `✖️ Yopish`,
    },

    // Add Movie Flow
    addMovie: {
      askVideo: `🎥 <b>1/8-qadam:</b> Kino videosini yoki faylini yuboring:`,
      invalidVideo: `❗️ Iltimos, video yoki hujjat (fayl) yuboring.`,
      askCode: (suggestedCode: number) =>
        `🔢 <b>2/8-qadam:</b> Kino kodini kiriting (musbat butun son).\n\n` +
        `💡 Tavsiya etilgan bo'sh kod: <code>${suggestedCode}</code>\n` +
        `Tavsiya etilgan kodni tanlash uchun pastdagi tugmani bosing yoki o'zingiz kiriting:`,
      useSuggestedCode: (code: number) => `✅ ${code} kodidan foydalanish`,
      invalidCode: `❗️ Kod musbat butun son bo'lishi kerak (masalan: 101).`,
      codeAlreadyExists: (code: number) =>
        `❗️ <code>${code}</code> kodi allaqachon band. Boshqa kod kiriting:`,
      askTitle: `🎬 <b>3/8-qadam:</b> Kino nomini kiriting:`,
      invalidTitle: `❗️ Kino nomi kamida 1 ta va ko'pi bilan 500 ta belgidan iborat bo'lishi kerak.`,
      askDescription: `📝 <b>4/8-qadam:</b> Kino tavsifini kiriting:`,
      invalidDescription: `❗️ Tavsif matn ko'rinishida va bo'sh bo'lmasligi kerak.`,
      askGenre: `🎭 <b>5/8-qadam:</b> Kino janrini kiriting (masalan: <i>Jangari, Fantastika</i>):`,
      invalidGenre: `❗️ Janr 2 dan 255 tagacha belgidan iborat bo'lishi kerak.`,
      askYear: `📅 <b>6/8-qadam:</b> Kino ishlab chiqarilgan yilini kiriting (masalan: <code>2024</code>):`,
      invalidYear: `❗️ Yil 1888 dan 2100 gacha bo'lgan butun son bo'lishi kerak.`,
      askLanguage: `🗣 <b>7/8-qadam:</b> Kino tilini kiriting (masalan: <i>O'zbek tilida</i>):`,
      invalidLanguage: `❗️ Til 2 dan 128 tagacha belgidan iborat bo'lishi kerak.`,
      askQuality: `💿 <b>8/8-qadam:</b> Kino sifatini kiriting (masalan: <i>1080p Full HD</i>):`,
      invalidQuality: `❗️ Sifat 2 dan 64 tagacha belgidan iborat bo'lishi kerak.`,
      confirmPrompt: (m: Omit<MovieCardData, 'views'>) =>
        `📋 <b>Ma'lumotlarni tekshiring:</b>\n\n` +
        `🎬 <b>Nom:</b> ${escapeHtml(m.title)}\n` +
        `🔢 <b>Kod:</b> <code>${m.code}</code>\n` +
        `🎭 <b>Janr:</b> ${escapeHtml(m.genre)}\n` +
        `📅 <b>Yil:</b> ${m.year}\n` +
        `🗣 <b>Til:</b> ${escapeHtml(m.language)}\n` +
        `💿 <b>Sifat:</b> ${escapeHtml(m.quality)}\n` +
        `📝 <b>Tavsif:</b> ${escapeHtml(m.description)}\n\n` +
        `Saqlashni tasdiqlaysizmi?`,
      saved: (code: number, title: string) =>
        `✅ <b>Kino muvaffaqiyatli qo'shildi!</b>\n🎬 ${escapeHtml(title)} (Kod: <code>${code}</code>)`,
    },

    // Edit Movie Flow
    editMovie: {
      askCode: `✏️ Tahrirlamoqchi bo'lgan kinoning <b>kodini</b> kiriting:`,
      notFound: (code: number) => `😕 <code>${code}</code> kodli kino topilmadi.`,
      selectField: (title: string, code: number) =>
        `✏️ <b>"${escapeHtml(title)}"</b> (Kod: <code>${code}</code>)\n\nQaysi maydonni o'zgartirmoqchisiz?`,
      fields: {
        title: `🎬 Nomi`,
        description: `📝 Tavsifi`,
        genre: `🎭 Janri`,
        year: `📅 Yili`,
        language: `🗣 Tili`,
        quality: `💿 Sifati`,
        file: `🎥 Video / Fayl`,
        code: `🔢 Kodi`,
      },
      askNewValue: (fieldLabel: string) => `✍️ Yangi qiymatni kiriting (<b>${fieldLabel}</b>):`,
      askNewFile: `🎥 Yangi video yoki faylni yuboring:`,
      updated: (title: string, code: number) =>
        `✅ Kino yangilandi: <b>${escapeHtml(title)}</b> (Kod: <code>${code}</code>)`,
    },

    // Delete Movie Flow
    deleteMovie: {
      askCode: `🗑 O'chirmoqchi bo'lgan kinoning <b>kodini</b> kiriting:`,
      confirm: (title: string, code: number) =>
        `⚠️ <b>"${escapeHtml(title)}"</b> (Kod: <code>${code}</code>) kinosini o'chirishni tasdiqlaysizmi?\n` +
        `Bu amalni ortga qaytarib bo'lmaydi!`,
      deleted: (title: string, code: number) =>
        `🗑 Kino o'chirildi: <b>${escapeHtml(title)}</b> (Kod: <code>${code}</code>)`,
    },

    // Channels Management
    channels: {
      menuTitle: (count: number) =>
        `📢 <b>Majburiy obuna kanallari</b> (${count} ta)\n\nKerakli amalni tanlang:`,
      addBtn: `➕ Kanal qo'shish`,
      listEmpty: `📭 Hozircha majburiy kanallar qo'shilmagan.`,
      listHeader: `📋 <b>Ulangan kanallar ro'yxati:</b>\n(O'chirish uchun kanal tugmasini bosing)`,
      askChatId:
        `📢 Kanal username (masalan: <code>@kinozal_uz</code>) yoki raqamli ID (masalan: <code>-1001234567890</code>) kiriting.\n\n` +
        `⚠️ <i>Bot ushbu kanalda admin bo'lishi shart!</i>`,
      askInviteLink: (title: string) =>
        `🔗 <b>${escapeHtml(title)}</b> kanali uchun taklif havolasini (invite link) kiriting (masalan: <code>https://t.me/kinozal_uz</code>):`,
      invalidInviteLink: `❗️ Havola <code>https://t.me/...</code> yoki <code>http://...</code> formatida bo'lishi kerak.`,
      botNotAdmin:
        `⚠️ Bot bu kanalda admin emas yoki kanal topilmadi!\n` +
        `Iltimos, avval botni kanalga admin qilib qo'shing, so'ng qayta urinib ko'ring.`,
      alreadyExists: `❗️ Bu kanal allaqachon ro'yxatda mavjud.`,
      added: (title: string) => `✅ Kanal qo'shildi: <b>${escapeHtml(title)}</b>`,
      deleted: (title: string) => `🗑 Kanal o'chirildi: <b>${escapeHtml(title)}</b>`,
    },

    // Statistics
    stats: {
      template: (data: {
        totalUsers: number;
        todayUsers: number;
        weekUsers: number;
        totalMovies: number;
        bannedCount: number;
        topMovies: Array<{ code: number; title: string; views: number }>;
      }) => {
        const topList =
          data.topMovies.length > 0
            ? data.topMovies
                .map(
                  (m, idx) =>
                    `${idx + 1}. <b>${escapeHtml(m.title)}</b> (<code>${m.code}</code>) — 👁 ${m.views}`
                )
                .join('\n')
            : `Hozircha kinolar yo'q.`;

        return (
          `📊 <b>KinoZal statistikasi</b>\n\n` +
          `👥 <b>Jami foydalanuvchilar:</b> ${data.totalUsers}\n` +
          `🆕 <b>Bugun qo'shilganlar:</b> ${data.todayUsers}\n` +
          `📅 <b>Oxirgi 7 kunda:</b> ${data.weekUsers}\n` +
          `🚫 <b>Bloklanganlar:</b> ${data.bannedCount}\n` +
          `🎬 <b>Jami kinolar:</b> ${data.totalMovies}\n\n` +
          `🔥 <b>Eng ko'p ko'rilgan 10 ta kino:</b>\n${topList}`
        );
      },
    },

    // Broadcast
    broadcast: {
      askMessage:
        `📣 <b>Ommaviy xabar yuborish</b>\n\n` +
        `Barcha foydalanuvchilarga yubormoqchi bo'lgan xabaringizni yuboring (matn, rasm, video yoki istalgan kanaldan forward qilingan post):`,
      confirm: (totalUsers: number) =>
        `📣 Ushbu xabar <b>${totalUsers}</b> nafar foydalanuvchiga yuboriladi.\nDavom etasizmi?`,
      started: (totalUsers: number) =>
        `🚀 Xabar yuborish boshlandi...\nJami: 0/${totalUsers}`,
      progress: (processed: number, total: number, sent: number, failed: number) =>
        `⏳ Yuborilmoqda: <b>${processed}/${total}</b>\n` +
        `✅ Yetkazildi: ${sent}\n` +
        `❌ Yetkazilmadi (bloklagan/xato): ${failed}`,
      completed: (total: number, sent: number, blocked: number, failed: number, durationSec: number) =>
        `✅ <b>Ommaviy xabar yakunlandi!</b>\n\n` +
        `👥 Jami foydalanuvchilar: ${total}\n` +
        `📨 Muvaffaqiyatli yuborildi: ${sent}\n` +
        `🚫 Botni bloklagan/o'chirgan: ${blocked}\n` +
        `⚠️ Boshqa xatolar: ${failed}\n` +
        `⏱ Sarflangan vaqt: ${durationSec} soniya`,
    },

    // Admin Management
    admins: {
      menu: (list: Array<{ id: string; username?: string | null; isEnv: boolean }>) => {
        const lines = list
          .map(
            (a) =>
              `• <code>${a.id}</code>` +
              (a.username ? ` (@${escapeHtml(a.username)})` : '') +
              (a.isEnv ? ` [Asosiy]` : '')
          )
          .join('\n');
        return `👮‍♂️ <b>Adminlar ro'yxati:</b>\n\n${lines || "Bo'sh"}`;
      },
      addBtn: `➕ Admin qo'shish`,
      removeBtn: `➖ Admin o'chirish`,
      askAddId: `👮‍♂️ Yangi adminning Telegram ID raqamini kiriting:`,
      askRemoveId: `🗑 O'chirmoqchi bo'lgan adminning Telegram ID raqamini kiriting:`,
      invalidUserId: `❗️ Telegram ID musbat butun son bo'lishi kerak.`,
      cannotRemoveEnvAdmin: `⛔️ Muhit o'zgaruvchisidagi (ADMIN_IDS) asosiy adminni o'chirib bo'lmaydi.`,
      added: (id: string) => `✅ <code>${id}</code> admin sifatida qo'shildi.`,
      removed: (id: string) => `🗑 <code>${id}</code> adminlikdan olib tashlandi.`,
      notFound: `❗️ Bunday ID li admin bazadan topilmadi.`,
    },

    // Ban / Unban
    ban: {
      menuTitle: `🚫 <b>Foydalanuvchini boshqarish</b>\n\nKerakli amalni tanlang:`,
      banBtn: `🚫 Ban qilish`,
      unbanBtn: `✅ Bandan chiqarish`,
      askBanId: `🚫 Ban qilinadigan foydalanuvchining Telegram ID raqamini kiriting:`,
      askBanReason: `📝 Ban sababini kiriting (ixtiyoriy, o'tkazib yuborish uchun tugmani bosing):`,
      askUnbanId: `✅ Bandan chiqariladigan foydalanuvchining Telegram ID raqamini kiriting:`,
      cannotBanAdmin: `⛔️ Adminni ban qilib bo'lmaydi!`,
      banned: (id: string) => `🚫 Foydalanuvchi (<code>${id}</code>) ban qilindi.`,
      unbanned: (id: string) => `✅ Foydalanuvchi (<code>${id}</code>) bandan chiqarildi.`,
      notBanned: (id: string) => `ℹ️ Foydalanuvchi (<code>${id}</code>) ban ro'yxatida emas.`,
    },

    // CSV Export
    exportCsv: {
      generating: `⏳ CSV fayl tayyorlanmoqda...`,
      caption: (count: number) => `📥 Jami <b>${count}</b> ta foydalanuvchi ro'yxati.`,
    },

    draftIntake: {
      saved: (title: string, code: number) =>
        `✅ <b>Video qabul qilindi va qoralama sifatida saqlandi!</b>\n\n` +
        `🎬 <b>Nomi:</b> ${escapeHtml(title)}\n` +
        `🔢 <b>Kodi:</b> <code>${code}</code>\n\n` +
        `📱 Endi Mini App'dagi <b>Admin -> Yangi yuklangan kinolar</b> bo'limiga kirib poster, tavsif va ma'lumotlarni to'ldirib nashr qiling.`,
      openAdminMiniApp: `🛠 Mini App'da tahrirlash`,
    },
  },

  miniApp: {
    openPrompt: `🎬 Kinolarni qulay katalogda ko'rish uchun quyidagi tugma orqali <b>KinoZal Mini App</b> ni oching:`,
    authRequired: `Telegram initData tasdiqlanmadi.`,
    forbiddenAdmin: `Sizda admin huquqi mavjud emas (403).`,
    movieNotFound: `Kino topilmadi.`,
    sentToChat: `✅ Kino Telegram chatingizga yuborildi!`,
    deliveryFailed: `Kino Telegram chatiga yuborilmadi. Bot bilan suhbatni ochib, qayta urinib ko'ring.`,
    watchSentBotNotice: (title: string, code: number) =>
      `🎬 <b>${escapeHtml(title)}</b> (Kod: <code>${code}</code>) — yoqimli tomosha!`,
    subscriptionBlocked: `Botdan foydalanish uchun avval majburiy kanallarga obuna bo'ling.`,
  },
} as const;
