import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Tv } from 'lucide-react';
import type { AdminSeries, AdminSeriesDetails, MovieItem } from '../types';
import { WEB_TEXTS } from '../texts';
import { api } from '../lib/api';
import { hapticNotification } from '../lib/telegram';

export function SeriesAdminPanel() {
  const [seriesList, setSeriesList] = useState<AdminSeries[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [details, setDetails] = useState<AdminSeriesDetails | null>(null);
  const [drafts, setDrafts] = useState<MovieItem[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [aliases, setAliases] = useState('');
  const [poster, setPoster] = useState<File | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editAliases, setEditAliases] = useState('');
  const [editPoster, setEditPoster] = useState<File | null>(null);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [seasonNumber, setSeasonNumber] = useState('1');
  const [episodeNumber, setEpisodeNumber] = useState('1');
  const [episodeTitle, setEpisodeTitle] = useState('');
  const [seasonId, setSeasonId] = useState<number | null>(null);
  const [sourceMovieId, setSourceMovieId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [seriesResult, draftResult] = await Promise.all([
        api.adminListSeries(),
        api.adminListMovies('draft'),
      ]);
      setSeriesList(seriesResult.items);
      setDrafts(draftResult.items);
      setSelectedId((current) =>
        current && seriesResult.items.some((series) => series.id === current)
          ? current
          : (seriesResult.items[0]?.id ?? null)
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to load series catalog', err);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetails = useCallback(async () => {
    if (selectedId === null) {
      setDetails(null);
      setSeasonId(null);
      return;
    }
    setLoadingDetails(true);
    setError(null);
    try {
      const result = await api.adminGetSeries(selectedId);
      setDetails(result.series);
      setEditTitle(result.series.title);
      setEditDescription(result.series.description);
      setEditAliases(result.series.aliases.join(', '));
      setSeasonId((current) =>
        current && result.series.seasons.some((season) => season.id === current)
          ? current
          : (result.series.seasons[0]?.id ?? null)
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to load series details', err);
      setError(message);
    } finally {
      setLoadingDetails(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const handleCreateSeries = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    setSaving(true);
    setError(null);
    try {
      let posterFileId: string | null = null;
      if (poster) {
        setUploadingPoster(true);
        const uploaded = await api.adminUploadPoster(poster);
        posterFileId = uploaded.posterFileId;
      }
      const result = await api.adminCreateSeries(
        trimmedTitle,
        description.trim(),
        aliases.split(',').map((item) => item.trim()).filter(Boolean),
        posterFileId
      );
      setTitle('');
      setDescription('');
      setAliases('');
      setPoster(null);
      setSelectedId(result.series.id);
      await loadCatalog();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to create series', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setUploadingPoster(false);
      setSaving(false);
    }
  };

  const handleUpdateSeries = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!details) return;
    setSaving(true);
    setError(null);
    try {
      let posterFileId = details.posterFileId;
      if (editPoster) {
        setUploadingPoster(true);
        const uploaded = await api.adminUploadPoster(editPoster);
        posterFileId = uploaded.posterFileId;
      }
      await api.adminUpdateSeries(details.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        aliases: editAliases.split(',').map((item) => item.trim()).filter(Boolean),
        posterFileId,
      });
      setEditPoster(null);
      await loadCatalog();
      await loadDetails();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to update series', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setUploadingPoster(false);
      setSaving(false);
    }
  };

  const handleAddSeason = async (event: React.FormEvent) => {
    event.preventDefault();
    const number = Number(seasonNumber);
    if (!selectedId || !Number.isSafeInteger(number) || number < 1) return;
    setSaving(true);
    setError(null);
    try {
      await api.adminCreateSeason(selectedId, number);
      await loadCatalog();
      await loadDetails();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to create season', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddEpisode = async (event: React.FormEvent) => {
    event.preventDefault();
    const number = Number(episodeNumber);
    const movieId = Number(sourceMovieId);
    if (!seasonId || !Number.isSafeInteger(number) || number < 1 || !Number.isSafeInteger(movieId)) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.adminCreateEpisode(seasonId, number, movieId, episodeTitle.trim());
      setSourceMovieId('');
      setEpisodeTitle('');
      await loadCatalog();
      await loadDetails();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to create episode', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSeries = async () => {
    if (
      !details ||
      !window.confirm(WEB_TEXTS.admin.series.confirmDeleteSeries(details.title))
    ) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.adminDeleteSeries(details.id);
      setSelectedId(null);
      setDetails(null);
      await loadCatalog();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to delete series', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSeason = async (id: number, number: number) => {
    if (!window.confirm(WEB_TEXTS.admin.series.confirmDeleteSeason(number))) return;
    setSaving(true);
    setError(null);
    try {
      await api.adminDeleteSeason(id);
      setSeasonId(null);
      await loadCatalog();
      await loadDetails();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to delete season', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const handleEditSeason = async (id: number, currentNumber: number) => {
    const raw = window.prompt(WEB_TEXTS.admin.series.editSeasonPrompt, String(currentNumber));
    if (raw === null) return;
    const number = Number(raw);
    if (!Number.isSafeInteger(number) || number < 1) return;
    setSaving(true);
    setError(null);
    try {
      await api.adminUpdateSeason(id, number);
      await loadCatalog();
      await loadDetails();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to edit season', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const handleEditEpisode = async (
    id: number,
    currentNumber: number,
    currentTitle: string
  ) => {
    const titleValue = window.prompt(
      WEB_TEXTS.admin.series.editEpisodeTitlePrompt,
      currentTitle
    );
    if (titleValue === null || !titleValue.trim()) return;
    const numberValue = window.prompt(
      WEB_TEXTS.admin.series.editEpisodeNumberPrompt,
      String(currentNumber)
    );
    if (numberValue === null) return;
    const number = Number(numberValue);
    if (!Number.isSafeInteger(number) || number < 1) return;
    setSaving(true);
    setError(null);
    try {
      await api.adminUpdateEpisode(id, number, titleValue.trim());
      await loadCatalog();
      await loadDetails();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to edit episode', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEpisode = async (id: number, number: number) => {
    if (!window.confirm(WEB_TEXTS.admin.series.confirmDeleteEpisode(number))) return;
    setSaving(true);
    setError(null);
    try {
      await api.adminDeleteEpisode(id);
      await loadCatalog();
      await loadDetails();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to delete episode', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const activeSeason = details?.seasons.find((season) => season.id === seasonId) ?? null;
  const textInputClass =
    'min-w-0 rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)] outline-none';

  return (
    <div className="space-y-4 px-4">
      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-300">
          {error}
        </p>
      )}

      <form
        onSubmit={handleCreateSeries}
        className="space-y-2 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3"
      >
        <h2 className="text-sm font-bold text-[var(--kz-text)]">{WEB_TEXTS.admin.series.title}</h2>
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={500}
          placeholder={WEB_TEXTS.admin.series.newTitle}
          className={`w-full ${textInputClass}`}
        />
        <textarea
          rows={2}
          maxLength={4000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder={WEB_TEXTS.admin.series.description}
          className={`w-full ${textInputClass}`}
        />
        <input
          value={aliases}
          maxLength={2000}
          onChange={(event) => setAliases(event.target.value)}
          placeholder={WEB_TEXTS.admin.series.aliases}
          className={`w-full ${textInputClass}`}
        />
        <label className="block text-xs text-[var(--kz-muted)]">
          {WEB_TEXTS.admin.series.poster}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setPoster(event.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-xs"
          />
        </label>
        <button
          type="submit"
          disabled={saving || uploadingPoster}
          className="flex items-center gap-1 rounded-xl bg-[var(--kz-accent)] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {WEB_TEXTS.admin.series.create}
        </button>
      </form>

      {loading ? (
        <div className="skeleton h-20 rounded-xl" />
      ) : seriesList.length === 0 ? (
        <p className="text-xs text-[var(--kz-muted)]">{WEB_TEXTS.admin.series.noSeries}</p>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {seriesList.map((series) => (
            <button
              key={series.id}
              type="button"
              onClick={() => setSelectedId(series.id)}
              className={`shrink-0 rounded-xl border px-3 py-2 text-left text-xs ${
                selectedId === series.id
                  ? 'border-[var(--kz-accent)] bg-[var(--kz-accent)]/15 text-[var(--kz-text)]'
                  : 'border-[var(--kz-border)] bg-[var(--kz-surface)] text-[var(--kz-muted)]'
              }`}
            >
              <span className="block font-bold">📺 {series.title}</span>
              <span className="mt-1 block text-[10px]">
                {WEB_TEXTS.admin.series.code}: {series.code} · {series.seasons.length}{' '}
                {WEB_TEXTS.admin.series.seasons.toLowerCase()}
              </span>
            </button>
          ))}
        </div>
      )}

      {details && (
        <section className="space-y-3 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex min-w-0 items-center gap-2 truncate text-sm font-bold text-[var(--kz-text)]">
              <Tv className="h-4 w-4 shrink-0 text-[var(--kz-accent)]" />
              {details.title} (#{details.code})
            </h3>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDeleteSeries()}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1.5 text-[11px] font-bold text-red-400 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {WEB_TEXTS.admin.series.deleteSeries}
            </button>
          </div>

          <form onSubmit={handleUpdateSeries} className="space-y-2">
            <input
              value={editTitle}
              onChange={(event) => setEditTitle(event.target.value)}
              required
              maxLength={500}
              aria-label={WEB_TEXTS.admin.series.newTitle}
              className={`w-full ${textInputClass}`}
            />
            <textarea
              value={editDescription}
              onChange={(event) => setEditDescription(event.target.value)}
              maxLength={4000}
              rows={2}
              aria-label={WEB_TEXTS.admin.series.description}
              className={`w-full ${textInputClass}`}
            />
            <input
              value={editAliases}
              onChange={(event) => setEditAliases(event.target.value)}
              maxLength={2000}
              aria-label={WEB_TEXTS.admin.series.aliases}
              className={`w-full ${textInputClass}`}
            />
            <label className="block text-xs text-[var(--kz-muted)]">
              {WEB_TEXTS.admin.series.poster}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setEditPoster(event.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-xs"
              />
            </label>
            <button
              type="submit"
              disabled={saving || uploadingPoster}
              className="rounded-xl bg-[var(--kz-surface-2)] px-3 py-2 text-xs font-bold text-[var(--kz-text)] disabled:opacity-50"
            >
              {WEB_TEXTS.admin.series.saveDetails}
            </button>
          </form>

          <form onSubmit={handleAddSeason} className="flex gap-2">
            <input
              type="number"
              min="1"
              step="1"
              required
              value={seasonNumber}
              onChange={(event) => setSeasonNumber(event.target.value)}
              aria-label={WEB_TEXTS.admin.series.seasonNumber}
              className={`w-28 ${textInputClass}`}
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[var(--kz-surface-2)] px-3 py-2 text-xs font-bold text-[var(--kz-text)] disabled:opacity-50"
            >
              {WEB_TEXTS.admin.series.addSeason}
            </button>
          </form>

          {loadingDetails ? (
            <div className="skeleton h-16 rounded-xl" />
          ) : (
            <>
              {details.seasons.length === 0 ? (
                <p className="text-xs text-[var(--kz-muted)]">{WEB_TEXTS.admin.series.noSeasons}</p>
              ) : (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {details.seasons.map((season) => (
                    <div
                      key={season.id}
                      className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                        seasonId === season.id
                          ? 'border-[var(--kz-accent)] text-[var(--kz-text)]'
                          : 'border-[var(--kz-border)] text-[var(--kz-muted)]'
                      }`}
                    >
                      <button type="button" onClick={() => setSeasonId(season.id)}>
                        {WEB_TEXTS.catalog.episodesTitle(season.number)} · {season.episodes.length}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        aria-label={WEB_TEXTS.edit}
                        onClick={() => void handleEditSeason(season.id, season.number)}
                        className="text-[var(--kz-accent)] disabled:opacity-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        aria-label={WEB_TEXTS.admin.series.deleteSeason}
                        onClick={() => void handleDeleteSeason(season.id, season.number)}
                        className="text-red-400 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {activeSeason && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[var(--kz-text)]">
                    {WEB_TEXTS.catalog.episodesTitle(activeSeason.number)}
                  </p>
                  <form onSubmit={handleAddEpisode} className="space-y-2">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={episodeNumber}
                      onChange={(event) => setEpisodeNumber(event.target.value)}
                      aria-label={WEB_TEXTS.admin.series.episodeNumber}
                      className={`w-full ${textInputClass}`}
                    />
                    <input
                      value={episodeTitle}
                      maxLength={500}
                      required
                      onChange={(event) => setEpisodeTitle(event.target.value)}
                      placeholder={WEB_TEXTS.admin.series.episodeTitle}
                      className={`w-full ${textInputClass}`}
                    />
                    <select
                      required
                      value={sourceMovieId}
                      onChange={(event) => setSourceMovieId(event.target.value)}
                      className={`w-full ${textInputClass}`}
                    >
                      <option value="">{WEB_TEXTS.admin.series.videoDraft}</option>
                      {drafts.map((draft) => (
                        <option key={draft.id} value={draft.id}>
                          {draft.title} (#{draft.code})
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-[var(--kz-muted)]">
                      {WEB_TEXTS.admin.series.draftUploadHint}
                    </p>
                    <button
                      type="submit"
                      disabled={saving || drafts.length === 0}
                      className="rounded-xl bg-[var(--kz-accent)] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {WEB_TEXTS.admin.series.addEpisode}
                    </button>
                  </form>
                  {drafts.length === 0 && (
                    <p className="text-[10px] text-amber-300">{WEB_TEXTS.admin.series.noDrafts}</p>
                  )}
                  {activeSeason.episodes.map((episode) => (
                    <div
                      key={episode.id}
                      className="flex items-center justify-between rounded-lg bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-muted)]"
                    >
                      <span>
                        {episode.title || WEB_TEXTS.catalog.episode(episode.number)}
                        {' · '}
                        {WEB_TEXTS.catalog.episode(episode.number)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          aria-label={WEB_TEXTS.edit}
                          onClick={() =>
                            void handleEditEpisode(episode.id, episode.number, episode.title)
                          }
                          className="text-[var(--kz-accent)] disabled:opacity-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      <button
                        type="button"
                        disabled={saving}
                        aria-label={WEB_TEXTS.admin.series.deleteEpisode}
                        onClick={() => void handleDeleteEpisode(episode.id, episode.number)}
                        className="text-red-400 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
