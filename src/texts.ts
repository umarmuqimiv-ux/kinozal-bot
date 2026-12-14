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
    `• <b>To'plamlar / Seriallar</b> — papka yoki serialni tanlab qismlarni ko'ring.\n` +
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
    collections: `📁 To'plamlar`,
    series: `📺 Seriallar`,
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
  noCollectionsAvailable: `📭 Hozircha ochiq to'plamlar mavjud emas.`,
  noSeriesAvailable: `📭 Hozircha seriallar mavjud emas.`,
  noEpisodesAvailable: `📭 Bu mavsumda hozircha qismlar yo'q.`,
  collectionsHeader: (total: number, page: number, totalPages: number) =>
    `📁 <b>To'plamlar</b> (${total} ta)\n📄 Sahifa: ${page}/${totalPages}`,
  collectionItemsHeader: (name: string, total: number, page: number, totalPages: number) =>
    `📁 <b>${escapeHtml(name)}</b> (${total} ta)\n📄 Sahifa: ${page}/${totalPages}`,
  seriesListHeader: (total: number, page: number, totalPages: number) =>
    `📺 <b>Seriallar</b> (${total} ta)\n📄 Sahifa: ${page}/${totalPages}`,
  seriesDetails: (title: string, code: number, seasonCount: number) =>
    `📺 <b>${escapeHtml(title)}</b>\n🔢 Kodi: <code>${code}</code>\n📂 Mavsumlar: ${seasonCount}\n\nMavsumni tanlang:`,
  seriesHasNoSeasons: (title: string, code: number) =>
    `📺 <b>${escapeHtml(title)}</b>\n🔢 Kodi: <code>${code}</code>\n\nHozircha mavsumlar mavjud emas.`,
  catalog: {
    season: (number: number) => `Mavsum ${number}`,
    episode: (number: number) => `Qism ${number}`,
    episodesHeader: (seriesTitle: string, seasonNumber: number, total: number, page: number, totalPages: number) =>
      `📺 <b>${escapeHtml(seriesTitle)}</b>\n📂 ${seasonNumber}-mavsum · ${total} ta qism\n📄 Sahifa: ${page}/${totalPages}`,
    episodeCaption: (seriesTitle: string, seasonNumber: number, episodeNumber: number) =>
      `📺 <b>${escapeHtml(seriesTitle)}</b>\n📂 ${seasonNumber}-mavsum · ▶️ ${episodeNumber}-qism`,
  },

  // Admin Panel
  admin: {
    noAccess: `⛔️ Sizda admin huquqi mavjud emas.`,
    panelTitle: `🛠 <b>Admin paneli</b>\n\nKerakli bo'limni tanlang:`,
    buttons: {
      addMovie: `➕ Kino qo'shish`,
      editMovie: `✏️ Kinoni tahrirlash`,
      deleteMovie: `🗑 Kinoni o'chirish`,
      catalog: `📚 Seriallar va to'plamlar`,
      addSeries: `📺 Serial qo'shish`,
      addSeason: `📂 Mavsum qo'shish`,
      addEpisode: `▶️ Qism qo'shish`,
      manageCollections: `📁 To'plamlar`,
      deleteCatalog: `🗑 Serial / mavsum / qism`,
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
        collection: `📁 To'plami`,
      },
      askNewValue: (fieldLabel: string) => `✍️ Yangi qiymatni kiriting (<b>${fieldLabel}</b>):`,
      askNewFile: `🎥 Yangi video yoki faylni yuboring:`,
      askCollectionValue: `📁 Mavjud to'plam nomini aynan yuboring yoki to'plamdan chiqarish uchun <code>-</code> kiriting:`,
      collectionNotFound: `❗️ Bunday nomli to'plam topilmadi. Mavjud to'plam nomini kiriting yoki <code>-</code> yuboring.`,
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

    catalog: {
      menuTitle: `📚 <b>Seriallar va to'plamlar</b>\n\nKerakli amalni tanlang:`,
      collectionsTitle: (count: number) =>
        `📁 <b>To'plamlar boshqaruvi</b> (${count} ta)\nKerakli amalni tanlang:`,
      addSeriesTitle: `📺 Serial nomini yuboring:`,
      invalidSeriesTitle: `❗️ Serial nomi 1 dan 500 tagacha belgidan iborat bo'lishi kerak.`,
      askPoster: `🖼 Serial uchun poster rasmini yuboring yoki o'tkazib yuboring:`,
      invalidPoster: `❗️ Iltimos, rasm yuboring yoki "O'tkazish" tugmasini bosing.`,
      seriesCreated: (title: string, code: number) =>
        `✅ Serial yaratildi: <b>${escapeHtml(title)}</b> (Kod: <code>${code}</code>)`,
      askSeriesCode: `📺 Serial kodini kiriting:`,
      seriesNotFound: (code: number) => `😕 <code>${code}</code> kodli serial topilmadi.`,
      askSeasonNumber: `📂 Mavsum raqamini kiriting (musbat butun son):`,
      seasonCreated: (seriesTitle: string, number: number) =>
        `✅ ${escapeHtml(seriesTitle)} uchun ${number}-mavsum yaratildi.`,
      seasonExists: (seriesTitle: string, number: number) =>
        `❗️ ${escapeHtml(seriesTitle)} serialida ${number}-mavsum allaqachon mavjud.`,
      seasonNotFound: (seriesTitle: string, number: number) =>
        `😕 ${escapeHtml(seriesTitle)} serialida ${number}-mavsum topilmadi.`,
      askEpisodeNumber: `▶️ Qism raqamini kiriting (musbat butun son):`,
      askEpisodeVideo: `🎥 Qism videosini yoki video faylini yuboring:`,
      invalidEpisodeVideo: `❗️ Iltimos, video yoki video fayl yuboring.`,
      episodeExists: (number: number) => `❗️ ${number}-qism allaqachon mavjud.`,
      episodeNotFound: (number: number) => `😕 ${number}-qism topilmadi.`,
      episodeCreated: (seriesTitle: string, season: number, episode: number) =>
        `✅ ${escapeHtml(seriesTitle)} · ${season}-mavsum · ${episode}-qism saqlandi.`,
      collectionsEmpty: `📭 Hozircha to'plam yo'q. Avval yangi to'plam yarating.`,
      askCollectionName: `📁 To'plam nomini yuboring:`,
      invalidCollectionName: `❗️ To'plam nomi 1 dan 255 tagacha belgidan iborat bo'lishi kerak.`,
      collectionNotFound: (name: string) => `😕 "${escapeHtml(name)}" nomli to'plam topilmadi.`,
      collectionCreated: (name: string) => `✅ To'plam yaratildi: <b>${escapeHtml(name)}</b>`,
      collectionAlreadyExists: `❗️ Bunday nomli to'plam allaqachon mavjud.`,
      askNewCollectionName: `✏️ To'plamning yangi nomini yuboring:`,
      collectionRenamed: (name: string) => `✅ To'plam nomi yangilandi: <b>${escapeHtml(name)}</b>`,
      askCollectionForItem: `📁 Kontent qo'shiladigan to'plam nomini yuboring:`,
      askItemKind: `Nimani to'plamga qo'shamiz?`,
      askItemCode: `🔢 Qo'shiladigan kino yoki serial kodini yuboring:`,
      itemAdded: (title: string, collection: string) =>
        `✅ <b>${escapeHtml(title)}</b> "${escapeHtml(collection)}" to'plamiga qo'shildi.`,
      itemRemoved: (title: string) => `✅ <b>${escapeHtml(title)}</b> to'plamdan chiqarildi.`,
      itemNotInCollection: `❗️ Bu kontent ko'rsatilgan to'plamga biriktirilmagan.`,
      askCollectionForRemoval: `📁 Kontenti chiqariladigan to'plam nomini yuboring:`,
      askItemToRemove: `🔢 To'plamdan chiqariladigan kino yoki serial kodini yuboring:`,
      askCollectionToDelete: `🗑 O'chiriladigan to'plam nomini yuboring:`,
      confirmDeleteCollection: (name: string) =>
        `⚠️ "<b>${escapeHtml(name)}</b>" to'plamini o'chirishni tasdiqlaysizmi?\nKinolar va seriallar o'chmaydi, faqat to'plamdan ajratiladi.`,
      collectionDeleted: (name: string) => `🗑 To'plam o'chirildi: <b>${escapeHtml(name)}</b>`,
      askDeleteType: `🗑 O'chiriladigan turini tanlang:`,
      deleteSeries: (title: string, code: number) =>
        `⚠️ <b>${escapeHtml(title)}</b> seriali (Kod: <code>${code}</code>), barcha mavsumlari va qismlari bilan o'chiriladi. Tasdiqlaysizmi?`,
      deleteSeason: (title: string, season: number) =>
        `⚠️ <b>${escapeHtml(title)}</b> serialining ${season}-mavsum va undagi barcha qismlari o'chiriladi. Tasdiqlaysizmi?`,
      deleteEpisode: (title: string, season: number, episode: number) =>
        `⚠️ <b>${escapeHtml(title)}</b> serialining ${season}-mavsum ${episode}-qismi o'chiriladi. Tasdiqlaysizmi?`,
      deleted: `✅ Tanlangan ma'lumot o'chirildi.`,
      movieOrSeries: `🎬 Kino yoki 📺 serial`,
      chooseDeleteType: `📺 Serial / mavsum / qism`,
      chooseCollectionAction: `Kerakli to'plam amalini tanlang:`,
      no: `❌ Yo'q`,
      createCollection: `➕ To'plam yaratish`,
      renameCollection: `✏️ To'plam nomini o'zgartirish`,
      addToCollection: `➕ Kontent qo'shish`,
      removeFromCollection: `➖ Kontentni chiqarish`,
      deleteCollection: `🗑 To'plamni o'chirish`,
      deleteSeriesButton: `📺 Serial`,
      deleteSeasonButton: `📂 Mavsum`,
      deleteEpisodeButton: `▶️ Qism`,
      itemMovie: `🎬 Kino`,
      itemSeries: `📺 Serial`,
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
        totalSeries: number;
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
          `📺 <b>Jami seriallar:</b> ${data.totalSeries}\n\n` +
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
      saveFailed:
        `⚠️ Kino qoralamasini bazaga saqlab bo'lmadi. Video qoralama sifatida qo'shilmadi.\n` +
        `Xatolik tafsilotlari Railway loglarida yozildi. Sozlamalarni tekshirib, qayta urinib ko'ring.`,
      backupFailed:
        `⚠️ Sozlangan zaxira kanaliga video nusxalab bo'lmadi. Kino saqlanmadi.\n` +
        `Zaxira kanalidan foydalanayotgan bo'lsangiz, botning kanalga xabar joylash huquqini tekshiring.`,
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
