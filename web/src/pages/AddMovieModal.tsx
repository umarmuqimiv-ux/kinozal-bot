import { useEffect, useState } from 'react';
import { ImagePlus, Upload, X } from 'lucide-react';
import type { AdminCollection, AdminSeries, MovieItem } from '../types';
import { WEB_TEXTS } from '../texts';
import { api } from '../lib/api';
import { hapticNotification } from '../lib/telegram';

interface AddMovieModalProps {
  drafts: MovieItem[];
  onDraftUploaded: (movie: MovieItem) => void;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

type ContentType = 'movie' | 'episode';

function megabytes(bytes: number | null): string {
  return bytes === null ? '' : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AddMovieModal({
  drafts,
  onDraftUploaded,
  onClose,
  onSaved,
}: AddMovieModalProps) {
  const [selectedDraftId, setSelectedDraftId] = useState('');
  const [contentType, setContentType] = useState<ContentType>('movie');
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [genre, setGenre] = useState('Boshqa');
  const [description, setDescription] = useState('');
  const [posterFileId, setPosterFileId] = useState<string | null>(null);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [collectionIds, setCollectionIds] = useState<string[]>([]);
  const [seriesList, setSeriesList] = useState<AdminSeries[]>([]);
  const [seriesId, setSeriesId] = useState('');
  const [seasonId, setSeasonId] = useState('');
  const [episodeNumber, setEpisodeNumber] = useState('1');
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedDraft = drafts.find((draft) => String(draft.id) === selectedDraftId) ?? null;
  const selectedSeries = seriesList.find((series) => String(series.id) === seriesId) ?? null;
  const textInputClass =
    'w-full rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2.5 text-sm text-[var(--kz-text)] outline-none';

  useEffect(() => {
    let active = true;
    Promise.all([api.adminListCollections(), api.adminListSeries()])
      .then(([collectionResult, seriesResult]) => {
        if (!active) return;
        setCollections(collectionResult.collections);
        setSeriesList(seriesResult.items);
      })
      .catch((err) => {
        if (!active) return;
        const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
        console.error('[KinoZal admin] failed to load movie form options', err);
        setError(message);
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedDraftId && drafts[0]) {
      selectDraft(drafts[0]);
    }
  }, [drafts, selectedDraftId]);

  const selectDraft = (draft: MovieItem) => {
    setSelectedDraftId(String(draft.id));
    setTitle(draft.title);
    setCode(String(draft.code));
    setYear(String(draft.year));
    setGenre(draft.genre);
    setDescription(draft.description);
    setPosterFileId(draft.posterFileId);
    setPosterUrl(draft.posterUrl);
    setCollectionIds((draft.collectionIds ?? []).map(String));
  };

  const handleDirectUpload = async (file?: File) => {
    if (!file) return;
    setUploadingVideo(true);
    setError(null);
    try {
      const { movie } = await api.adminUploadVideo(file);
      onDraftUploaded(movie);
      selectDraft(movie);
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] direct video upload failed', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handlePosterUpload = async (file?: File) => {
    if (!file) return;
    setUploadingPoster(true);
    setError(null);
    try {
      const result = await api.adminUploadPoster(file);
      setPosterFileId(result.posterFileId);
      setPosterUrl(result.posterUrl);
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] movie poster upload failed', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setUploadingPoster(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedDraft) {
      setError(WEB_TEXTS.admin.addMovie.noVideo);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (contentType === 'movie') {
        await api.adminUpdateMovie(selectedDraft.id, {
          title: title.trim(),
          code: Number(code),
          year: Number(year),
          genre: genre.trim(),
          description: description.trim(),
          posterFileId,
          collectionIds: collectionIds.map(Number),
          isPublished: true,
        });
      } else {
        const number = Number(episodeNumber);
        if (!seasonId || !Number.isSafeInteger(number) || number < 1) {
          setError(WEB_TEXTS.admin.addMovie.selectSeason);
          setSaving(false);
          return;
        }
        await api.adminCreateEpisode(
          Number(seasonId),
          number,
          selectedDraft.id,
          title.trim()
        );
      }
      hapticNotification('success');
      await onSaved();
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to save new catalog item', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 backdrop-blur-sm sm:items-center">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-4 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--kz-text)]">
            {WEB_TEXTS.admin.addMovie.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={WEB_TEXTS.close}
            className="flex h-11 w-11 items-center justify-center text-[var(--kz-muted)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3">
          <label className="block text-xs font-semibold text-[var(--kz-muted)]">
            {WEB_TEXTS.admin.addMovie.video}
            <select
              value={selectedDraftId}
              onChange={(event) => {
                const draft = drafts.find((item) => String(item.id) === event.target.value);
                if (draft) selectDraft(draft);
              }}
              className={`mt-1 ${textInputClass}`}
            >
              <option value="">{WEB_TEXTS.admin.addMovie.chooseVideo}</option>
              {drafts.map((draft) => (
                <option key={draft.id} value={draft.id}>
                  {draft.title} · #{draft.code}
                  {draft.fileSize !== null ? ` · ${megabytes(draft.fileSize)}` : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--kz-border)] px-3 py-2 text-xs font-semibold text-[var(--kz-text)]">
            <Upload className="h-4 w-4" />
            {uploadingVideo
              ? WEB_TEXTS.loading
              : WEB_TEXTS.admin.addMovie.directUpload}
            <input
              type="file"
              accept="video/*,.mkv,.avi,.mov,.webm"
              className="hidden"
              disabled={uploadingVideo}
              onChange={(event) => {
                void handleDirectUpload(event.target.files?.[0]);
                event.currentTarget.value = '';
              }}
            />
          </label>
          <p className="text-[10px] text-[var(--kz-muted)]">
            {WEB_TEXTS.admin.addMovie.directUploadLimit}
          </p>

          <label className="block text-xs font-semibold text-[var(--kz-muted)]">
            {WEB_TEXTS.admin.addMovie.contentType}
            <select
              value={contentType}
              onChange={(event) => setContentType(event.target.value === 'episode' ? 'episode' : 'movie')}
              className={`mt-1 ${textInputClass}`}
            >
              <option value="movie">{WEB_TEXTS.admin.addMovie.movieType}</option>
              <option value="episode">{WEB_TEXTS.admin.addMovie.episodeType}</option>
            </select>
          </label>

          <label className="block text-xs font-semibold text-[var(--kz-muted)]">
            {contentType === 'movie'
              ? WEB_TEXTS.admin.form.title
              : WEB_TEXTS.admin.series.episodeTitle}
            <input
              required
              maxLength={500}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={`mt-1 ${textInputClass}`}
            />
          </label>

          {contentType === 'movie' ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-semibold text-[var(--kz-muted)]">
                  {WEB_TEXTS.admin.form.code}
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    className={`mt-1 ${textInputClass}`}
                  />
                </label>
                <label className="text-xs font-semibold text-[var(--kz-muted)]">
                  {WEB_TEXTS.admin.form.year}
                  <input
                    type="number"
                    min="1888"
                    max="2100"
                    required
                    value={year}
                    onChange={(event) => setYear(event.target.value)}
                    className={`mt-1 ${textInputClass}`}
                  />
                </label>
              </div>
              <label className="block text-xs font-semibold text-[var(--kz-muted)]">
                {WEB_TEXTS.admin.form.genre}
                <input
                  required
                  maxLength={255}
                  value={genre}
                  onChange={(event) => setGenre(event.target.value)}
                  className={`mt-1 ${textInputClass}`}
                />
              </label>
              <label className="block text-xs font-semibold text-[var(--kz-muted)]">
                {WEB_TEXTS.admin.form.description}
                <textarea
                  rows={3}
                  maxLength={4000}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className={`mt-1 ${textInputClass}`}
                />
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs font-semibold text-[var(--kz-text)]">
                <ImagePlus className="h-4 w-4" />
                {uploadingPoster
                  ? WEB_TEXTS.admin.form.uploadingPoster
                  : WEB_TEXTS.admin.form.uploadPoster}
                {posterUrl && <img src={posterUrl} alt="" className="ml-auto h-10 w-7 rounded object-cover" />}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    void handlePosterUpload(event.target.files?.[0]);
                    event.currentTarget.value = '';
                  }}
                />
              </label>
              <label className="block text-xs font-semibold text-[var(--kz-muted)]">
                {WEB_TEXTS.admin.form.collection}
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
              </label>
            </>
          ) : (
            <>
              <label className="block text-xs font-semibold text-[var(--kz-muted)]">
                {WEB_TEXTS.admin.series.title}
                <select
                  required
                  value={seriesId}
                  onChange={(event) => {
                    setSeriesId(event.target.value);
                    setSeasonId('');
                  }}
                  className={`mt-1 ${textInputClass}`}
                >
                  <option value="">{WEB_TEXTS.admin.addMovie.chooseSeries}</option>
                  {seriesList.map((series) => (
                    <option key={series.id} value={series.id}>
                      {series.title} · #{series.code}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-semibold text-[var(--kz-muted)]">
                  {WEB_TEXTS.admin.series.seasonNumber}
                  <select
                    required
                    value={seasonId}
                    onChange={(event) => setSeasonId(event.target.value)}
                    className={`mt-1 ${textInputClass}`}
                  >
                    <option value="">{WEB_TEXTS.admin.addMovie.chooseSeason}</option>
                    {selectedSeries?.seasons.map((season) => (
                      <option key={season.id} value={season.id}>
                        {WEB_TEXTS.catalog.episodesTitle(season.number)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-[var(--kz-muted)]">
                  {WEB_TEXTS.admin.series.episodeNumber}
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={episodeNumber}
                    onChange={(event) => setEpisodeNumber(event.target.value)}
                    className={`mt-1 ${textInputClass}`}
                  />
                </label>
              </div>
            </>
          )}

          {loadingOptions && <p className="text-xs text-[var(--kz-muted)]">{WEB_TEXTS.loading}</p>}
          {error && <p role="alert" className="text-xs text-red-400">{error}</p>}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 flex-1 rounded-xl bg-[var(--kz-surface-2)] font-bold text-[var(--kz-text)]"
            >
              {WEB_TEXTS.cancel}
            </button>
            <button
              type="submit"
              disabled={
                saving ||
                uploadingVideo ||
                uploadingPoster ||
                !selectedDraft ||
                (contentType === 'episode' && (!seriesId || !seasonId))
              }
              className="min-h-11 flex-1 rounded-xl bg-[var(--kz-accent)] font-bold text-white disabled:opacity-50"
            >
              {saving ? WEB_TEXTS.loading : WEB_TEXTS.admin.addMovie.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
