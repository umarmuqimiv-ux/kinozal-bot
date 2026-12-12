import type { BotContext } from '../types';
import { incrementMovieViews } from '../services/movieService';
import { buildMovieShareKeyboard } from '../keyboards/userKeyboards';
import { escapeHtml, TEXTS } from '../texts';

export async function sendMovieByCode(ctx: BotContext, code: number): Promise<void> {
  const movie = await incrementMovieViews(code);
  if (!movie) {
    await ctx.reply(TEXTS.movieNotFoundByCode(code), { parse_mode: 'HTML' });
    return;
  }

  const caption = TEXTS.movieCaption({
    code: movie.code,
    title: movie.title,
    description: movie.description,
    genre: movie.genre,
    year: movie.year,
    language: movie.language,
    quality: movie.quality,
    views: movie.views,
  });

  const shareKeyboard = ctx.me?.username
    ? buildMovieShareKeyboard(ctx.me.username, {
        code: movie.code,
        title: movie.title,
      })
    : undefined;

  if (caption.length <= 1024) {
    if (movie.fileType === 'video') {
      await ctx.replyWithVideo(movie.fileId, {
        caption,
        parse_mode: 'HTML',
        reply_markup: shareKeyboard,
      });
    } else {
      await ctx.replyWithDocument(movie.fileId, {
        caption,
        parse_mode: 'HTML',
        reply_markup: shareKeyboard,
      });
    }
    return;
  }

  // Fallback for long descriptions exceeding Telegram's 1024-char media caption limit
  const shortCaption = `🎬 <b>${escapeHtml(movie.title)}</b> (<code>${movie.code}</code>)`;
  if (movie.fileType === 'video') {
    await ctx.replyWithVideo(movie.fileId, {
      caption: shortCaption,
      parse_mode: 'HTML',
    });
  } else {
    await ctx.replyWithDocument(movie.fileId, {
      caption: shortCaption,
      parse_mode: 'HTML',
    });
  }

  await ctx.reply(caption, {
    parse_mode: 'HTML',
    reply_markup: shareKeyboard,
  });
}
