import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Eye, Film, Heart, Play, Share2 } from 'lucide-react';
import type { ChannelItem, MovieItem } from '../types';
import { WEB_TEXTS } from '../texts';
import { ApiError, api } from '../lib/api';
import { DetailSkeleton } from '../components/Skeletons';
import { SubscriptionGate } from '../components/SubscriptionGate';
import {
  hapticImpact,
  hapticNotification,
  openTelegramUrl,
  useTelegramBackButton,
  useTelegramMainButton,
} from '../lib/telegram';

interface MovieDetailPageProps {
  movieId: number;
  botUsername: string | null;
  onBack: () => void;
}

export function MovieDetailPage({ movieId, botUsername, onBack }: MovieDetailPageProps) {
  const [movie, setMovie] = useState<MovieItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [watching, setWatching] = useState(false);
  const [watchNotice, setWatchNotice] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [missingChannels, setMissingChannels] = useState<ChannelItem[] | null>(null);

  useTelegramBackButton(true, onBack);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setWatchNotice(null);
    setErrorMsg(null);

    api
      .getMovie(movieId)
      .then((res) => {
        if (active) setMovie(res.movie);
      })
      .catch((err) => {
        if (active) setErrorMsg(err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [movieId]);

  const handleWatch = useCallback(async () => {
    if (!movie || watching) return;
    setWatching(true);
    setErrorMsg(null);
    setWatchNotice(null);
    hapticImpact('medium');

    try {
      const res = await api.watchMovie(movie.id);
      hapticNotification('success');
      setMovie((prev) => (prev ? { ...prev, views: res.views, isWatched: true } : prev));
      setWatchNotice(res.message);
    } catch (err) {
      if (err instanceof ApiError && err.requiresSubscription && err.missingChannels) {
        hapticNotification('warning');
        setMissingChannels(err.missingChannels);
      } else {
        hapticNotification('error');
        setErrorMsg(err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle);
      }
    } finally {
      setWatching(false);
    }
  }, [movie, watching]);

  useTelegramMainButton({
    visible: Boolean(movie),
    text: watching ? WEB_TEXTS.movie.sendingToChat : WEB_TEXTS.movie.watchBtn,
    loading: watching,
    onClick: handleWatch,
  });

  const handleToggleFavorite = async () => {
    if (!movie) return;
    hapticImpact('light');
    try {
      const res = await api.toggleFavorite(movie.id);
      setMovie((prev) => (prev ? { ...prev, isFavorite: res.isFavorite } : prev));
      hapticNotification('success');
    } catch {
      hapticNotification('error');
    }
  };

  const handleShare = () => {
    if (!movie) return;
    hapticImpact('light');
    const deepLink = botUsername
      ? `https://t.me/${botUsername}?startapp=movie_${movie.id}`
      : window.location.href;
    const shareText = `🎬 ${movie.title} (${movie.year}) — KinoZal`;

    if (botUsername) {
      openTelegramUrl(
        `https://t.me/share/url?url=${encodeURIComponent(deepLink)}&text=${encodeURIComponent(shareText)}`
      );
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(deepLink);
      setShareNotice(true);
      setTimeout(() => setShareNotice(false), 2000);
    }
  };

  if (loading) {
    return <DetailSkeleton />;
  }

  if (!movie) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm text-[var(--kz-muted)]">{errorMsg || WEB_TEXTS.auth.errorTitle}</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 rounded-xl bg-[var(--kz-surface-2)] px-4 py-2 text-xs font-bold"
        >
          {WEB_TEXTS.nav.home}
        </button>
      </div>
    );
  }

  return (
    <div className="pb-28">
      <div className="relative h-[360px] w-full overflow-hidden bg-[var(--kz-surface)]">
        {movie.posterUrl ? (
          <img src={movie.posterUrl} alt={movie.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-black">
            <Film className="h-16 w-16 text-[var(--kz-accent)] opacity-70" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--kz-bg)] via-black/35 to-black/40" />

        <button
          type="button"
          onClick={onBack}
          className="absolute left-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      </div>

      <div className="-mt-12 relative z-10 space-y-4 px-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-md bg-[var(--kz-accent)] px-2 py-0.5 font-bold text-white">
              {movie.quality}
            </span>
            <span className="rounded-md bg-[var(--kz-surface-2)] px-2 py-0.5 font-semibold text-[var(--kz-text)]">
              {WEB_TEXTS.movie.codeLabel}: #{movie.code}
            </span>
            {movie.isWatched && (
              <span className="flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {WEB_TEXTS.catalog.watched}
              </span>
            )}
            <span className="flex items-center gap-1 text-[var(--kz-muted)]">
              <Eye className="h-3.5 w-3.5" />
              {movie.views}
            </span>
          </div>

          <h1 className="text-2xl font-extrabold leading-tight text-[var(--kz-text)]">
            {movie.title}
          </h1>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--kz-muted)]">
            <span>📅 {movie.year}</span>
            <span>🎭 {movie.genre}</span>
            <span>🗣 {movie.language}</span>
            {movie.duration && (
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {movie.duration} {WEB_TEXTS.movie.durationUnit}
              </span>
            )}
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            disabled={watching}
            onClick={handleWatch}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--kz-accent)] py-3 text-sm font-bold text-white shadow-lg transition active:scale-[0.98] disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-white" />
            {watching ? WEB_TEXTS.movie.sendingToChat : WEB_TEXTS.movie.watchBtn.replace('▶ ', '')}
          </button>

          <button
            type="button"
            onClick={handleToggleFavorite}
            className={`flex items-center justify-center rounded-xl border px-4 py-3 transition active:scale-[0.97] ${
              movie.isFavorite
                ? 'border-[var(--kz-accent)] bg-[var(--kz-accent)]/15 text-[var(--kz-accent)]'
                : 'border-[var(--kz-border)] bg-[var(--kz-surface)] text-[var(--kz-text)]'
            }`}
            aria-label={
              movie.isFavorite ? WEB_TEXTS.movie.removeFavorite : WEB_TEXTS.movie.addFavorite
            }
          >
            <Heart className={`h-5 w-5 ${movie.isFavorite ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="flex items-center justify-center rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface)] px-4 py-3 text-[var(--kz-text)] transition active:scale-[0.97]"
            aria-label={WEB_TEXTS.movie.shareBtn}
          >
            <Share2 className="h-5 w-5" />
          </button>
        </div>

        {watchNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{watchNotice}</span>
          </div>
        )}

        {shareNotice && (
          <div className="rounded-xl bg-[var(--kz-surface-2)] px-4 py-2 text-xs text-[var(--kz-text)]">
            {WEB_TEXTS.movie.shareCopied}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-red-500/15 px-4 py-3 text-xs text-red-400">
            {errorMsg}
          </div>
        )}

        {movie.videoUrl && (
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-[var(--kz-text)]">
              {WEB_TEXTS.movie.onlinePlayerTitle}
            </h2>
            <video
              src={movie.videoUrl}
              poster={movie.posterUrl || undefined}
              controls
              playsInline
              preload="metadata"
              className="aspect-video w-full rounded-xl border border-[var(--kz-border)] bg-black"
            />
          </div>
        )}

        {movie.description && (
          <div className="space-y-1.5 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--kz-muted)]">
              {WEB_TEXTS.movie.descriptionTitle}
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--kz-text)]">
              {movie.description}
            </p>
          </div>
        )}
      </div>

      {missingChannels && (
        <SubscriptionGate
          channels={missingChannels}
          onClose={() => setMissingChannels(null)}
          onVerified={() => {
            setMissingChannels(null);
            void handleWatch();
          }}
        />
      )}
    </div>
  );
}
