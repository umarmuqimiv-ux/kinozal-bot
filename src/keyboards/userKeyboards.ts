import { InlineKeyboard, Keyboard } from 'grammy';
import type { Channel, Movie } from '@prisma/client';
import type { PaginationMeta } from '../services/pagination';
import { TEXTS } from '../texts';

export function buildMainMenuKeyboard(): Keyboard {
  return new Keyboard()
    .text(TEXTS.buttons.searchByName)
    .text(TEXTS.buttons.genres)
    .row()
    .text(TEXTS.buttons.newMovies)
    .text(TEXTS.buttons.topMovies)
    .row()
    .text(TEXTS.buttons.help)
    .resized();
}

export function buildMiniAppLaunchKeyboard(webappUrl: string): InlineKeyboard {
  return new InlineKeyboard().webApp(TEXTS.buttons.openMiniApp, webappUrl);
}

export function buildSubscriptionKeyboard(channels: Channel[]): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const ch of channels) {
    kb.url(`${TEXTS.subscriptionChannelPrefix} ${ch.title}`, ch.inviteLink).row();
  }
  kb.text(TEXTS.buttons.checkSubscription, 'check_sub');
  return kb;
}

export function buildMovieShareKeyboard(
  botUsername: string,
  movie: { id?: number; code: number; title: string }
): InlineKeyboard {
  const deepLink = movie.id
    ? `https://t.me/${botUsername}?startapp=movie_${movie.id}`
    : `https://t.me/${botUsername}?start=movie_${movie.code}`;
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(deepLink)}&text=${encodeURIComponent(
    TEXTS.movieShareText(movie.title, movie.code)
  )}`;
  return new InlineKeyboard().url(TEXTS.buttons.shareMovie, shareUrl);
}

function truncateLabel(text: string, maxLen = 42): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export function buildPaginatedMoviesKeyboard(
  movies: Movie[],
  meta: PaginationMeta,
  callbackPrefix: string,
  options?: { backCallback?: string }
): InlineKeyboard {
  const kb = new InlineKeyboard();

  for (const movie of movies) {
    const label = truncateLabel(`🎬 ${movie.title} (${movie.year}) [${movie.code}]`);
    kb.text(label, `mov:${movie.code}`).row();
  }

  if (meta.totalPages > 1) {
    if (meta.hasPrev) {
      kb.text(TEXTS.buttons.prevPage, `${callbackPrefix}:${meta.page - 1}`);
    }
    if (meta.hasNext) {
      kb.text(TEXTS.buttons.nextPage, `${callbackPrefix}:${meta.page + 1}`);
    }
    kb.row();
  }

  if (options?.backCallback) {
    kb.text(TEXTS.buttons.back, options.backCallback);
  }

  return kb;
}

export function buildGenresKeyboard(genres: Array<{ name: string; key: string }>): InlineKeyboard {
  const kb = new InlineKeyboard();
  genres.forEach((genre, idx) => {
    kb.text(`🎭 ${genre.name}`, `gnr:${genre.key}:1`);
    if (idx % 2 === 1) {
      kb.row();
    }
  });
  return kb;
}
