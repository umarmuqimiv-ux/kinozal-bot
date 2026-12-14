import type { BotContext } from '../types';
import { getMovieByCode, incrementMovieViews } from '../services/movieService';
import { isEnvAdmin } from '../services/adminService';
import { buildMovieShareKeyboard } from '../keyboards/userKeyboards';
import { escapeHtml, TEXTS } from '../texts';

export async function sendMovieByCode(ctx: BotContext, code: number): Promise<void> {
  const existing = await getMovieByCode(code);
  const userIsAdmin = ctx.from?.id ? isEnvAdmin(BigInt(ctx.from.id), ctx.config.adminIds) : false;

  if (!existing || (!existing.isPublished && !userIsAdmin)) {
    await ctx.reply(TEXTS.movieNotFoundByCode(code), { parse_mode: 'HTML' });
    return;
  }

  const movie = await incrementMovieViews(code);

  const caption = TEXTS.movieCaption({
    code: movie.code,
    title: movie.title,
    description: movie.description || '-',
    genre: movie.genre,
    year: movie.year,
    language: movie.language,
    quality: movie.quality,
    views: movie.views,
  });

  const shareKeyboard = ctx.me?.username
    ? buildMovieShareKeyboard(ctx.me.username, {
        id: movie.id,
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
