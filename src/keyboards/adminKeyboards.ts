import { InlineKeyboard } from 'grammy';
import type { Channel } from '@prisma/client';
import { TEXTS } from '../texts';

export function buildAdminPanelKeyboard(webappUrl?: string): InlineKeyboard {
  const kb = new InlineKeyboard();
  if (webappUrl) {
    kb.webApp(TEXTS.admin.draftIntake.openAdminMiniApp, webappUrl).row();
  }
  return kb
    .text(TEXTS.admin.buttons.addMovie, 'adm:add_movie')
    .text(TEXTS.admin.buttons.editMovie, 'adm:edit_movie')
    .row()
    .text(TEXTS.admin.buttons.deleteMovie, 'adm:delete_movie')
    .text(TEXTS.admin.buttons.catalog, 'adm:catalog')
    .row()
    .text(TEXTS.admin.buttons.stats, 'adm:stats')
    .text(TEXTS.admin.buttons.channels, 'adm:channels')
    .row()
    .text(TEXTS.admin.buttons.banUnban, 'adm:ban_menu')
    .text(TEXTS.admin.buttons.exportCsv, 'adm:export_csv')
    .row()
    .text(TEXTS.admin.buttons.broadcast, 'adm:broadcast')
    .row()
    .text(TEXTS.admin.buttons.close, 'adm:close');
}

export function buildCatalogAdminKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text(TEXTS.admin.buttons.addSeries, 'adm:add_series')
    .text(TEXTS.admin.buttons.addSeason, 'adm:add_season')
    .row()
    .text(TEXTS.admin.buttons.addEpisode, 'adm:add_episode')
    .text(TEXTS.admin.buttons.manageCollections, 'adm:collections')
    .row()
    .text(TEXTS.admin.buttons.deleteCatalog, 'adm:delete_catalog')
    .row()
    .text(TEXTS.buttons.back, 'adm:panel');
}

export function buildCollectionsAdminKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text(TEXTS.admin.catalog.createCollection, 'adm:collection_create')
    .text(TEXTS.admin.catalog.renameCollection, 'adm:collection_rename')
    .row()
    .text(TEXTS.admin.catalog.addToCollection, 'adm:collection_add')
    .text(TEXTS.admin.catalog.removeFromCollection, 'adm:collection_remove')
    .row()
    .text(TEXTS.admin.catalog.deleteCollection, 'adm:collection_delete')
    .row()
    .text(TEXTS.buttons.back, 'adm:catalog');
}

export function buildDeleteCatalogKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text(TEXTS.admin.catalog.deleteSeriesButton, 'adm:delete_series')
    .text(TEXTS.admin.catalog.deleteSeasonButton, 'adm:delete_season')
    .row()
    .text(TEXTS.admin.catalog.deleteEpisodeButton, 'adm:delete_episode')
    .row()
    .text(TEXTS.buttons.back, 'adm:catalog');
}

export function buildCatalogItemKindKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text(TEXTS.admin.catalog.itemMovie, 'conv:item_kind:movie')
    .text(TEXTS.admin.catalog.itemSeries, 'conv:item_kind:series')
    .row()
    .text(TEXTS.buttons.cancel, 'conv:cancel');
}

export function buildCancelInlineKeyboard(): InlineKeyboard {
  return new InlineKeyboard().text(TEXTS.buttons.cancel, 'conv:cancel');
}

export function buildSuggestedCodeKeyboard(code: number): InlineKeyboard {
  return new InlineKeyboard()
    .text(TEXTS.admin.addMovie.useSuggestedCode(code), `conv:use_code:${code}`)
    .row()
    .text(TEXTS.buttons.cancel, 'conv:cancel');
}

export function buildConfirmKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text(TEXTS.buttons.confirmYes, 'conv:confirm_yes')
    .text(TEXTS.buttons.confirmNo, 'conv:cancel');
}

export function buildSkipOrCancelKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text(TEXTS.buttons.skip, 'conv:skip')
    .row()
    .text(TEXTS.buttons.cancel, 'conv:cancel');
}

export function buildEditFieldKeyboard(): InlineKeyboard {
  const f = TEXTS.admin.editMovie.fields;
  return new InlineKeyboard()
    .text(f.title, 'conv:field:title')
    .text(f.description, 'conv:field:description')
    .row()
    .text(f.genre, 'conv:field:genre')
    .text(f.year, 'conv:field:year')
    .row()
    .text(f.language, 'conv:field:language')
    .text(f.quality, 'conv:field:quality')
    .row()
    .text(f.file, 'conv:field:file')
    .text(f.code, 'conv:field:code')
    .row()
    .text(f.collection, 'conv:field:collection')
    .row()
    .text(TEXTS.buttons.cancel, 'conv:cancel');
}

export function buildChannelsMenuKeyboard(channels: Channel[]): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const ch of channels) {
    kb.text(`🗑 ${ch.title}`, `adm:ch_del:${ch.id}`).row();
  }
  kb.text(TEXTS.admin.channels.addBtn, 'adm:ch_add')
    .text(TEXTS.buttons.back, 'adm:panel');
  return kb;
}

export function buildBanMenuKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text(TEXTS.admin.ban.banBtn, 'adm:ban_user')
    .text(TEXTS.admin.ban.unbanBtn, 'adm:unban_user')
    .row()
    .text(TEXTS.buttons.back, 'adm:panel');
}

export function buildBackToAdminKeyboard(): InlineKeyboard {
  return new InlineKeyboard().text(TEXTS.buttons.back, 'adm:panel');
}
