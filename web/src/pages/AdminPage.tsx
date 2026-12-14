import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Film,
  FolderOpen,
  ImagePlus,
  Megaphone,
  Plus,
  Settings2,
  Star,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import type {
  AdminCollection,
  AdminStatsResponse,
  AdminUserItem,
  BroadcastReport,
  ChannelItem,
  MovieItem,
} from '../types';
import { WEB_TEXTS } from '../texts';
import { api } from '../lib/api';
import { hapticImpact, hapticNotification } from '../lib/telegram';
import { CollectionsAdminPanel } from './CollectionsAdminPanel';
import { SeriesAdminPanel } from './SeriesAdminPanel';
import { AddMovieModal } from './AddMovieModal';

interface AdminPageProps {
  initialDraftId?: number | null;
  onCatalogChanged: () => void;
}

type AdminSubTab = 'movies' | 'collections' | 'series' | 'stats' | 'broadcast' | 'settings';

export function AdminPage({ initialDraftId, onCatalogChanged }: AdminPageProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('movies');
  const [movies, setMovies] = useState<MovieItem[]>([]);
  const [loadingMovies, setLoadingMovies] = useState(true);
  const [movieLoadError, setMovieLoadError] = useState<string | null>(null);
  const [movieActionError, setMovieActionError] = useState<string | null>(null);
  const [editingMovie, setEditingMovie] = useState<MovieItem | null>(null);
  const [addingMovie, setAddingMovie] = useState(false);

  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [users, setUsers] = useState<AdminUserItem[]>([]);

  // Broadcast state
  const [bcText, setBcText] = useState('');
  const [bcImage, setBcImage] = useState<File | undefined>(undefined);
  const [bcSending, setBcSending] = useState(false);
  const [bcReport, setBcReport] = useState<BroadcastReport | null>(null);
  const [bcError, setBcError] = useState<string | null>(null);

  // Channel form
  const [chIdentifier, setChIdentifier] = useState('');
  const [chInvite, setChInvite] = useState('');
  const [chError, setChError] = useState<string | null>(null);

  const loadMovies = async () => {
    setLoadingMovies(true);
    setMovieLoadError(null);
    try {
      const res = await api.adminListMovies('all');
      setMovies(res.items);
      if (initialDraftId) {
        const match = res.items.find((m) => m.id === initialDraftId);
        if (match) setEditingMovie(match);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to load movie drafts', err);
      setMovieLoadError(message);
    } finally {
      setLoadingMovies(false);
    }
  };

  useEffect(() => {
    void loadMovies();
  }, [initialDraftId]);

  useEffect(() => {
    if (subTab === 'stats') {
      void api.adminGetStats().then(setStats).catch(() => undefined);
    } else if (subTab === 'settings') {
      void api.adminGetChannels().then((r) => setChannels(r.channels)).catch(() => undefined);
      void api.adminGetUsers().then((r) => setUsers(r.users)).catch(() => undefined);
    }
  }, [subTab]);

  const drafts = movies.filter((m) => !m.isPublished);
  const published = movies.filter((m) => m.isPublished);

  const handleDeleteMovie = async (movie: MovieItem) => {
    if (!window.confirm(WEB_TEXTS.admin.form.confirmDelete)) return;
    hapticImpact('medium');
    setMovieActionError(null);
    try {
      await api.adminDeleteMovie(movie.id);
      hapticNotification('success');
      await loadMovies();
      onCatalogChanged();
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to delete movie', err);
      setMovieActionError(message);
      hapticNotification('error');
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcText.trim() && !bcImage) return;
    setBcSending(true);
    setBcError(null);
    setBcReport(null);
    try {
      const res = await api.adminBroadcast(bcText.trim(), bcImage);
      setBcReport(res.report);
      setBcText('');
      setBcImage(undefined);
      hapticNotification('success');
    } catch (err) {
      hapticNotification('error');
      setBcError(err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle);
    } finally {
      setBcSending(false);
    }
  };

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chIdentifier.trim()) return;
    setChError(null);
    try {
      await api.adminAddChannel(chIdentifier.trim(), chInvite.trim());
      setChIdentifier('');
      setChInvite('');
      const r = await api.adminGetChannels();
      setChannels(r.channels);
      hapticNotification('success');
    } catch (err) {
      hapticNotification('error');
      setChError(err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle);
    }
  };

  const handleDeleteChannel = async (id: number) => {
    await api.adminDeleteChannel(id);
    const r = await api.adminGetChannels();
    setChannels(r.channels);
    hapticNotification('success');
  };

  const handleToggleBan = async (u: AdminUserItem) => {
    if (u.isBanned) {
      await api.adminUnbanUser(u.id);
    } else {
      const reason = window.prompt(WEB_TEXTS.admin.users.reasonPrompt) ?? undefined;
      await api.adminBanUser(u.id, reason);
    }
    const r = await api.adminGetUsers();
    setUsers(r.users);
    hapticNotification('success');
  };

  return (
    <div className="space-y-4 pb-24 pt-3">
      <div className="px-4">
        <h1 className="text-lg font-extrabold text-[var(--kz-text)]">{WEB_TEXTS.admin.title}</h1>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
        {(
          [
            ['movies', WEB_TEXTS.admin.tabs.movies, Film],
            ['collections', WEB_TEXTS.admin.tabs.collections, FolderOpen],
            ['series', WEB_TEXTS.admin.series.title, Tv],
            ['stats', WEB_TEXTS.admin.tabs.stats, BarChart3],
            ['broadcast', WEB_TEXTS.admin.tabs.broadcast, Megaphone],
            ['settings', WEB_TEXTS.admin.tabs.settings, Settings2],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              subTab === key
                ? 'bg-[var(--kz-accent)] text-white'
                : 'border border-[var(--kz-border)] bg-[var(--kz-surface)] text-[var(--kz-muted)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {subTab === 'movies' && (
        <div className="space-y-5 px-4">
          {movieActionError && (
            <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-300">
              {movieActionError}
            </p>
          )}
          <div className="rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3 text-xs text-[var(--kz-muted)]">
            {WEB_TEXTS.admin.draftHint}
          </div>
          <button
            type="button"
            onClick={() => setAddingMovie(true)}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--kz-accent)] px-4 text-sm font-bold text-white"
          >
            <Plus className="h-4 w-4" />
            {WEB_TEXTS.admin.addMovie.button}
          </button>
          {movieLoadError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300"
            >
              <span>{movieLoadError}</span>
              <button
                type="button"
                onClick={() => void loadMovies()}
                className="shrink-0 font-bold underline"
              >
                {WEB_TEXTS.retry}
              </button>
            </div>
          )}

          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[var(--kz-text)]">
              {WEB_TEXTS.admin.draftsSection} ({drafts.length})
            </h2>
            {loadingMovies ? (
              <div className="skeleton h-20 rounded-xl" />
            ) : movieLoadError ? null : drafts.length === 0 ? (
              <p className="text-xs text-[var(--kz-muted)]">{WEB_TEXTS.admin.noDrafts}</p>
            ) : (
              <div className="space-y-2">
                {drafts.map((m) => (
                  <AdminMovieRow
                    key={m.id}
                    movie={m}
                    onEdit={() => setEditingMovie(m)}
                    onDelete={() => void handleDeleteMovie(m)}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[var(--kz-text)]">
              {WEB_TEXTS.admin.publishedSection} ({published.length})
            </h2>
            {loadingMovies ? (
              <div className="skeleton h-20 rounded-xl" />
            ) : movieLoadError ? null : published.length === 0 ? (
              <p className="text-xs text-[var(--kz-muted)]">{WEB_TEXTS.admin.noMovies}</p>
            ) : (
              <div className="space-y-2">
                {published.map((m) => (
                  <AdminMovieRow
                    key={m.id}
                    movie={m}
                    onEdit={() => setEditingMovie(m)}
                    onDelete={() => void handleDeleteMovie(m)}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {subTab === 'stats' && stats && (
        <div className="space-y-4 px-4">
          <div className="grid grid-cols-2 gap-3">
            <StatCard label={WEB_TEXTS.admin.stats.totalUsers} value={stats.userStats.totalUsers} />
            <StatCard
              label={`${WEB_TEXTS.admin.stats.todayUsers} / ${WEB_TEXTS.admin.stats.weekUsers}`}
              value={`${stats.userStats.todayUsers} / ${stats.userStats.weekUsers}`}
            />
            <StatCard label={WEB_TEXTS.admin.stats.totalMovies} value={stats.movieStats.totalMovies} />
            <StatCard
              label={`${WEB_TEXTS.admin.stats.publishedShort} / ${WEB_TEXTS.admin.stats.draftShort}`}
              value={`${stats.movieStats.publishedMovies} / ${stats.movieStats.draftMovies}`}
            />
          </div>

          <div className="rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-4">
            <h3 className="mb-3 text-sm font-bold text-[var(--kz-text)]">
              {WEB_TEXTS.admin.stats.dailyChartTitle}
            </h3>
            <DailyActivityChart data={stats.dailyActivity} />
          </div>

          <div className="rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-4">
            <h3 className="mb-3 text-sm font-bold text-[var(--kz-text)]">
              {WEB_TEXTS.admin.stats.topMoviesTitle}
            </h3>
            <div className="space-y-2">
              {stats.movieStats.topMovies.map((m, idx) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between text-xs text-[var(--kz-text)]"
                >
                  <span className="line-clamp-1">
                    {idx + 1}. {m.title} (#{m.code})
                  </span>
                  <span className="shrink-0 font-bold text-[var(--kz-accent)]">👁 {m.views}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'collections' && <CollectionsAdminPanel />}

      {subTab === 'series' && <SeriesAdminPanel />}

      {subTab === 'broadcast' && (
        <form onSubmit={handleBroadcast} className="space-y-3 px-4">
          <div className="rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-4 space-y-3">
            <h2 className="text-sm font-bold text-[var(--kz-text)]">
              {WEB_TEXTS.admin.broadcast.title}
            </h2>
            <textarea
              rows={4}
              value={bcText}
              onChange={(e) => setBcText(e.target.value)}
              placeholder={WEB_TEXTS.admin.broadcast.textPlaceholder}
              className="w-full rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] p-3 text-sm text-[var(--kz-text)] outline-none"
            />
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[var(--kz-border)] px-3 py-2.5 text-xs text-[var(--kz-muted)]">
              <span>{bcImage ? bcImage.name : WEB_TEXTS.admin.broadcast.imageLabel}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => setBcImage(e.target.files?.[0])}
              />
              <ImagePlus className="h-4 w-4" />
            </label>

            {bcError && <p className="text-xs text-red-400">{bcError}</p>}
            {bcReport && (
              <div className="rounded-xl bg-emerald-500/15 p-3 text-xs text-emerald-300">
                <p className="font-bold">{WEB_TEXTS.admin.broadcast.reportTitle}</p>
                <p className="mt-1">{WEB_TEXTS.admin.broadcast.reportSummary(bcReport)}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={bcSending || (!bcText.trim() && !bcImage)}
              className="w-full rounded-xl bg-[var(--kz-accent)] py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {bcSending ? WEB_TEXTS.admin.broadcast.sending : WEB_TEXTS.admin.broadcast.sendBtn}
            </button>
          </div>
        </form>
      )}

      {subTab === 'settings' && (
        <div className="space-y-5 px-4">
          <div className="space-y-3 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-4">
            <h2 className="text-sm font-bold text-[var(--kz-text)]">
              {WEB_TEXTS.admin.channels.title}
            </h2>
            <form onSubmit={handleAddChannel} className="space-y-2">
              <input
                type="text"
                value={chIdentifier}
                onChange={(e) => setChIdentifier(e.target.value)}
                placeholder={WEB_TEXTS.admin.channels.identifierPlaceholder}
                className="w-full rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)] outline-none"
              />
              <input
                type="text"
                value={chInvite}
                onChange={(e) => setChInvite(e.target.value)}
                placeholder={WEB_TEXTS.admin.channels.invitePlaceholder}
                className="w-full rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)] outline-none"
              />
              {chError && <p className="text-xs text-red-400">{chError}</p>}
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--kz-accent)] py-2.5 text-xs font-bold text-white"
              >
                <Plus className="h-4 w-4" />
                {WEB_TEXTS.admin.channels.addBtn}
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {channels.length === 0 ? (
                <p className="text-xs text-[var(--kz-muted)]">{WEB_TEXTS.admin.channels.empty}</p>
              ) : (
                channels.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between rounded-xl bg-[var(--kz-surface-2)] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-[var(--kz-text)]">{ch.title}</span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteChannel(ch.id)}
                      className="text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-4">
            <h2 className="text-sm font-bold text-[var(--kz-text)]">
              {WEB_TEXTS.admin.users.title}
            </h2>
            <div className="space-y-2">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between rounded-xl bg-[var(--kz-surface-2)] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--kz-text)]">
                      {u.firstName} {u.username ? `(@${u.username})` : ''}
                    </p>
                    <p className="text-[11px] text-[var(--kz-muted)]">
                      ID: {u.id} {u.isBanned ? `• ${WEB_TEXTS.admin.users.bannedTag}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleBan(u)}
                    className={`rounded-lg px-3 py-1.5 font-bold ${
                      u.isBanned
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-red-500/20 text-red-400'
                    }`}
                  >
                    {u.isBanned ? WEB_TEXTS.admin.users.unbanBtn : WEB_TEXTS.admin.users.banBtn}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {editingMovie && (
        <EditMovieModal
          movie={editingMovie}
          onClose={() => setEditingMovie(null)}
          onSaved={async () => {
            setEditingMovie(null);
            await loadMovies();
            onCatalogChanged();
          }}
        />
      )}
      {addingMovie && (
        <AddMovieModal
          drafts={drafts}
          onDraftUploaded={(movie) => {
            setMovies((current) => [
              movie,
              ...current.filter((item) => item.id !== movie.id),
            ]);
          }}
          onClose={() => setAddingMovie(false)}
          onSaved={async () => {
            await loadMovies();
            onCatalogChanged();
          }}
        />
      )}
    </div>
  );
}

function AdminMovieRow({
  movie,
  onEdit,
  onDelete,
}: {
  movie: MovieItem;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-2.5">
      <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-[var(--kz-surface-2)]">
        {movie.posterUrl ? (
          <img src={movie.posterUrl} alt={movie.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[var(--kz-muted)]">
            <Film className="h-5 w-5" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="line-clamp-1 text-sm font-bold text-[var(--kz-text)]">
            {movie.title}
          </span>
          {movie.isFeatured && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />}
        </div>
        <p className="text-[11px] text-[var(--kz-muted)]">
          #{movie.code} • {movie.year} • {movie.quality} •{' '}
          {movie.isPublished ? WEB_TEXTS.admin.statusPublished : WEB_TEXTS.admin.statusDraft}
        </p>
      </div>

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={onEdit}
          className="rounded-lg bg-[var(--kz-surface-2)] px-2.5 py-1.5 text-xs font-semibold text-[var(--kz-text)]"
        >
          {WEB_TEXTS.edit}
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="rounded-lg bg-red-500/15 p-1.5 text-red-400"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function EditMovieModal({
  movie,
  onClose,
  onSaved,
}: {
  movie: MovieItem;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [title, setTitle] = useState(movie.title);
  const [code, setCode] = useState(String(movie.code));
  const [description, setDescription] = useState(movie.description);
  const [genre, setGenre] = useState(movie.genre);
  const [year, setYear] = useState(String(movie.year));
  const [language, setLanguage] = useState(movie.language);
  const [quality, setQuality] = useState(movie.quality);
  const [duration, setDuration] = useState(movie.duration ? String(movie.duration) : '');
  const [videoUrl, setVideoUrl] = useState(movie.videoUrl || '');
  const [posterFileId, setPosterFileId] = useState(movie.posterFileId);
  const [posterPreview, setPosterPreview] = useState(movie.posterUrl);
  const [isPublished, setIsPublished] = useState(movie.isPublished);
  const [isFeatured, setIsFeatured] = useState(movie.isFeatured);
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [collectionIds, setCollectionIds] = useState(
    (movie.collectionIds ?? []).map(String)
  );

  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    api.adminListCollections()
      .then((result) => setCollections(result.collections))
      .catch((err) => {
        console.error('[KinoZal admin] failed to load collections in movie editor', err);
        setError(err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle);
      });
  }, []);

  const handlePosterUpload = async (file?: File) => {
    if (!file) return;
    setUploadingPoster(true);
    setError(null);
    try {
      const res = await api.adminUploadPoster(file);
      setPosterFileId(res.posterFileId);
      setPosterPreview(res.posterUrl);
      hapticNotification('success');
    } catch (err) {
      hapticNotification('error');
      setError(err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle);
    } finally {
      setUploadingPoster(false);
    }
  };

  const saveMovie = async (publish: boolean) => {
    setSaving(true);
    setError(null);
    try {
      await api.adminUpdateMovie(movie.id, {
        title: title.trim(),
        code: Number(code),
        description: description.trim(),
        genre: genre.trim(),
        year: Number(year),
        language: language.trim(),
        quality: quality.trim(),
        duration: duration.trim() ? Number(duration) : null,
        videoUrl: videoUrl.trim() || null,
        posterFileId,
        collectionIds: collectionIds.map(Number),
        isPublished: publish,
        isFeatured,
      });
      hapticNotification('success');
      await onSaved();
    } catch (err) {
      hapticNotification('error');
      setError(err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void saveMovie(isPublished);
  };

  const handlePublish = () => {
    if (!formRef.current?.reportValidity()) return;
    setIsPublished(true);
    void saveMovie(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--kz-text)]">
            {WEB_TEXTS.admin.form.editTitle}
          </h2>
          <button type="button" onClick={onClose} className="text-[var(--kz-muted)]">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form ref={formRef} onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-[var(--kz-surface-2)]">
              {posterPreview ? (
                <img src={posterPreview} alt={title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[var(--kz-muted)]">
                  <Film className="h-6 w-6" />
                </div>
              )}
            </div>
            <div className="flex-1 space-y-1.5">
              <p className="font-semibold text-[var(--kz-text)]">
                {WEB_TEXTS.admin.form.posterLabel}
              </p>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--kz-surface-2)] px-3 py-2 font-semibold text-[var(--kz-text)]">
                <ImagePlus className="h-4 w-4" />
                {uploadingPoster
                  ? WEB_TEXTS.admin.form.uploadingPoster
                  : WEB_TEXTS.admin.form.uploadPoster}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handlePosterUpload(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <InputField label={WEB_TEXTS.admin.form.title} value={title} onChange={setTitle} required />
          <div className="grid grid-cols-2 gap-2">
            <InputField label={WEB_TEXTS.admin.form.code} value={code} onChange={setCode} type="number" required />
            <InputField label={WEB_TEXTS.admin.form.year} value={year} onChange={setYear} type="number" required />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <InputField label={WEB_TEXTS.admin.form.genre} value={genre} onChange={setGenre} required />
            <InputField label={WEB_TEXTS.admin.form.language} value={language} onChange={setLanguage} required />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <InputField label={WEB_TEXTS.admin.form.quality} value={quality} onChange={setQuality} required />
            <InputField label={WEB_TEXTS.admin.form.duration} value={duration} onChange={setDuration} type="number" />
          </div>
          <InputField label={WEB_TEXTS.admin.form.videoUrl} value={videoUrl} onChange={setVideoUrl} />

          <fieldset className="block font-semibold text-[var(--kz-muted)]">
            <legend>{WEB_TEXTS.admin.form.collection}</legend>
            <div className="mt-1 grid max-h-36 gap-1 overflow-y-auto rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] p-2">
              {collections.length === 0 && (
                <span className="p-2 text-xs font-normal text-[var(--kz-muted)]">
                  {WEB_TEXTS.admin.form.noCollection}
                </span>
              )}
              {collections.map((collection) => (
                <label key={collection.id} className="flex min-h-11 items-center gap-3 px-2 text-[var(--kz-text)]">
                  <input
                    type="checkbox"
                    checked={collectionIds.includes(String(collection.id))}
                    onChange={(event) =>
                      setCollectionIds((current) =>
                        event.target.checked
                          ? [...current, String(collection.id)]
                          : current.filter((id) => id !== String(collection.id))
                      )
                    }
                    className="h-4 w-4 accent-[var(--kz-accent)]"
                  />
                  <span>{collection.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label className="mb-1 block font-semibold text-[var(--kz-muted)]">
              {WEB_TEXTS.admin.form.description}
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] p-2.5 text-xs text-[var(--kz-text)] outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[var(--kz-text)]">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 accent-[var(--kz-accent)]"
            />
            {WEB_TEXTS.admin.form.isPublished}
          </label>

          <label className="flex items-center gap-2 text-xs text-[var(--kz-text)]">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="h-4 w-4 accent-[var(--kz-accent)]"
            />
            {WEB_TEXTS.admin.form.isFeatured}
          </label>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl bg-[var(--kz-surface-2)] py-2.5 font-bold text-[var(--kz-text)]"
            >
              {WEB_TEXTS.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || uploadingPoster}
              className="flex-1 rounded-xl bg-[var(--kz-accent)] py-2.5 font-bold text-white disabled:opacity-50"
            >
              {saving ? WEB_TEXTS.loading : WEB_TEXTS.admin.form.savePublish}
            </button>
            {!movie.isPublished && (
              <button
                type="button"
                onClick={handlePublish}
                disabled={saving || uploadingPoster}
                className="flex-1 rounded-xl bg-emerald-600 py-2.5 font-bold text-white disabled:opacity-50"
              >
                {saving ? WEB_TEXTS.admin.form.publishing : WEB_TEXTS.admin.form.publishBtn}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

function InputField({
  label,
  value,
  onChange,
  type = 'text',
  required,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="mb-1 block font-semibold text-[var(--kz-muted)]">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)] outline-none"
      />
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3.5">
      <p className="text-[11px] text-[var(--kz-muted)]">{label}</p>
      <p className="mt-1 text-xl font-extrabold text-[var(--kz-text)]">{value}</p>
    </div>
  );
}

function DailyActivityChart({
  data,
}: {
  data: Array<{ date: string; newUsers: number; watches: number }>;
}) {
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.newUsers, d.watches]));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-[11px] text-[var(--kz-muted)]">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
          {WEB_TEXTS.admin.stats.legendUsers}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--kz-accent)]" />
          {WEB_TEXTS.admin.stats.legendWatches}
        </span>
      </div>

      <div className="grid grid-cols-7 items-end gap-2 pt-2">
        {data.map((day) => {
          const userH = Math.max(6, Math.round((day.newUsers / maxVal) * 84));
          const watchH = Math.max(6, Math.round((day.watches / maxVal) * 84));
          return (
            <div key={day.date} className="flex flex-col items-center gap-1">
              <div className="flex h-24 items-end gap-1">
                <div
                  title={`${day.newUsers}`}
                  style={{ height: `${userH}px` }}
                  className="w-2.5 rounded-t bg-sky-400"
                />
                <div
                  title={`${day.watches}`}
                  style={{ height: `${watchH}px` }}
                  className="w-2.5 rounded-t bg-[var(--kz-accent)]"
                />
              </div>
              <span className="text-[10px] text-[var(--kz-muted)]">{day.date.slice(5)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
