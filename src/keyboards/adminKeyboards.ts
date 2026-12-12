import { InlineKeyboard } from 'grammy';
import type { Channel } from '@prisma/client';
import { TEXTS } from '../texts';

export function buildAdminPanelKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text(TEXTS.admin.buttons.addMovie, 'adm:add_movie')
    .text(TEXTS.admin.buttons.editMovie, 'adm:edit_movie')
    .row()
    .text(TEXTS.admin.buttons.deleteMovie, 'adm:delete_movie')
    .text(TEXTS.admin.buttons.channels, 'adm:channels')
    .row()
    .text(TEXTS.admin.buttons.stats, 'adm:stats')
    .text(TEXTS.admin.buttons.broadcast, 'adm:broadcast')
    .row()
    .text(TEXTS.admin.buttons.admins, 'adm:admins')
    .text(TEXTS.admin.buttons.banUnban, 'adm:ban_menu')
    .row()
    .text(TEXTS.admin.buttons.exportCsv, 'adm:export_csv')
    .text(TEXTS.admin.buttons.close, 'adm:close');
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

export function buildAdminsMenuKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text(TEXTS.admin.admins.addBtn, 'adm:adm_add')
    .text(TEXTS.admin.admins.removeBtn, 'adm:adm_del')
    .row()
    .text(TEXTS.buttons.back, 'adm:panel');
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
