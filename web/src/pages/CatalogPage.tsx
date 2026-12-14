import { useEffect, useState } from 'react';
import { ArrowLeft, Check, FolderOpen, Play, Tv } from 'lucide-react';
import type {
  CatalogCollection,
  CatalogEntry,
  CatalogSeries,
  PublicSeriesDetails,
  CatalogProgress,
} from '../types';
import { WEB_TEXTS } from '../texts';
import { api } from '../lib/api';
import { hapticImpact, hapticNotification, useTelegramBackButton } from '../lib/telegram';

interface CatalogPageProps {
  onSelectMovie: (movieId: number) => void;
  initialSeriesId?: number;
  initialCollectionId?: number;
}

interface SeasonEpisodes {
  season: { id: number; number: number; series: { id: number; title: string } };
  items: Array<{ id: number; number: number; title: string; duration: number | null }>;
}

export function CatalogPage({
  onSelectMovie,
  initialSeriesId,
  initialCollectionId,
}: CatalogPageProps) {
  const [collections, setCollections] = useState<CatalogCollection[]>([]);
  const [seriesList, setSeriesList] = useState<CatalogSeries[]>([]);
  const [collectionId, setCollectionId] = useState<number | null>(initialCollectionId ?? null);
  const [collectionName, setCollectionName] = useState('');
  const [collectionItems, setCollectionItems] = useState<CatalogEntry[]>([]);
  const [seriesId, setSeriesId] = useState<number | null>(initialSeriesId ?? null);
  const [series, setSeries] = useState<PublicSeriesDetails | null>(null);
  const [seasonId, setSeasonId] = useState<number | null>(null);
  const [seasonEpisodes, setSeasonEpisodes] = useState<SeasonEpisodes | null>(null);
  const [progress, setProgress] = useState<CatalogProgress>({ movies: [], episodes: [] });
  const [loading, setLoading] = useState(true);
  const [sendingEpisodeId, setSendingEpisodeId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showContinue, setShowContinue] = useState(false);

  useEffect(() => {
    api.getCatalogProgress()
      .then(setProgress)
      .catch((err: unknown) => {
        console.error('[KinoZal catalog] failed to load watch progress', err);
      });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setNotice(null);

    const load = async () => {
      try {
        if (seasonId !== null) {
          const result = await api.listSeasonEpisodes(seasonId);
          if (active) setSeasonEpisodes(result);
        } else if (seriesId !== null) {
          const result = await api.getCatalogSeries(seriesId);
          if (active) {
            setSeries(result.series);
            setSeasonId((current) => current ?? result.series.seasons[0]?.id ?? null);
          }
        } else if (collectionId !== null) {
          const result = await api.getCatalogCollection(collectionId);
          if (active) {
            setCollectionName(result.collection.name);
            setCollectionItems(result.items);
          }
        } else {
          const [collectionResult, seriesResult] = await Promise.all([
            api.listCatalogCollections(),
            api.listCatalogSeries(),
          ]);
          if (active) {
            setCollections(collectionResult.items);
            setSeriesList(seriesResult.items);
          }
        }
      } catch (err) {
        if (active) {
          const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
          console.error('[KinoZal catalog] failed to load catalog view', err);
          setError(message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [collectionId, seasonId, seriesId]);

  const goBack = () => {
    hapticImpact('light');
    if (seriesId !== null) {
      setSeriesId(null);
      setSeries(null);
      setSeasonId(null);
      setSeasonEpisodes(null);
    } else if (collectionId !== null) {
      setCollectionId(null);
      setCollectionName('');
      setCollectionItems([]);
    }
  };

  const openSeries = (id: number) => {
    hapticImpact('light');
    setSeriesId(id);
    setSeries(null);
    setSeasonId(null);
    setSeasonEpisodes(null);
    setShowContinue(false);
  };

  const handleWatchEpisode = async (id: number) => {
    setSendingEpisodeId(id);
    setError(null);
    setNotice(null);
    try {
      await api.watchEpisode(id);
      const episode = seriesEpisodes.find((item) => item.id === id);
      const season = series?.seasons.find((item) => item.id === episode?.seasonId);
      if (episode && season && seriesId !== null) {
        setProgress((current) => ({
          ...current,
          episodes: [
            {
              id,
              number: episode.number,
              seasonId: season.id,
              seasonNumber: season.number,
              seriesId,
              watched: true,
              lastOpenedAt: new Date().toISOString(),
            },
            ...current.episodes.filter((item) => item.id !== id),
          ],
        }));
      }
      setNotice(WEB_TEXTS.catalog.episodeSent);
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal catalog] failed to send episode', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSendingEpisodeId(null);
    }
  };

  const hasDetail = collectionId !== null || seriesId !== null || seasonId !== null;
  const heading = seriesId !== null
    ? series?.title ?? WEB_TEXTS.catalog.title
    : collectionId !== null
      ? collectionName || WEB_TEXTS.catalog.title
      : WEB_TEXTS.catalog.title;
  const watchedEpisodeIds = new Set(
    progress.episodes.filter((item) => item.watched).map((item) => item.id)
  );
  const seriesProgress = (id: number) => {
    const watched = progress.episodes.filter((item) => item.seriesId === id && item.watched).length;
    const total = seriesList
      .find((item) => item.id === id)
      ?.seasons.reduce((sum, season) => sum + season._count.episodes, 0) ?? 0;
    return { watched, total };
  };
  const seriesEpisodes = series?.seasons.flatMap((season) =>
    season.episodes.map((episode) => ({ ...episode, seasonId: season.id, seasonNumber: season.number }))
  ) ?? [];
  const latestSeriesProgress = seriesId === null
    ? undefined
    : progress.episodes
        .filter((item) => item.seriesId === seriesId && item.watched)
        .sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt))[0];
  const continueEpisode = latestSeriesProgress
    ? seriesEpisodes.find((episode) => !watchedEpisodeIds.has(episode.id)) ?? seriesEpisodes.find(
        (episode) => episode.id === latestSeriesProgress.id
      )
    : undefined;

  useEffect(() => {
    if (series && latestSeriesProgress) setShowContinue(true);
  }, [series, latestSeriesProgress?.id]);

  const startEpisode = (episodeId: number, targetSeasonId?: number) => {
    if (targetSeasonId) setSeasonId(targetSeasonId);
    setShowContinue(false);
    void handleWatchEpisode(episodeId);
  };

  useTelegramBackButton(hasDetail, goBack);

  return (
    <div className="space-y-5 px-4 pb-24 pt-4">
      <div className="flex items-center gap-3">
        {hasDetail && (
          <button
            type="button"
            onClick={goBack}
            aria-label={WEB_TEXTS.catalog.back}
            className="rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-2 text-[var(--kz-text)]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <h1 className="text-lg font-extrabold text-[var(--kz-text)]">{heading}</h1>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-300">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-300">
          {notice}
        </p>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="skeleton h-32 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          {seasonId !== null && seasonEpisodes && (
            <div className="space-y-2">
              {seasonEpisodes.items.length === 0 ? (
                <p className="text-sm text-[var(--kz-muted)]">{WEB_TEXTS.catalog.noItems}</p>
              ) : (
                seasonEpisodes.items.map((episode) => (
                  <div
                    key={episode.id}
                    className="flex items-center gap-3 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--kz-accent)]/15 text-[var(--kz-accent)]">
                      {watchedEpisodeIds.has(episode.id) ? (
                        <Check className="h-5 w-5 text-emerald-400" />
                      ) : (
                        <Play className="h-4 w-4 fill-current" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[var(--kz-text)]">
                        {episode.title || WEB_TEXTS.catalog.episode(episode.number)}
                      </p>
                      {episode.duration && (
                        <p className="text-xs text-[var(--kz-muted)]">
                          {WEB_TEXTS.catalog.episodeDuration(episode.duration)}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={sendingEpisodeId !== null}
                      onClick={() => void handleWatchEpisode(episode.id)}
                      className="rounded-xl bg-[var(--kz-accent)] px-3 py-2 text-[11px] font-bold text-white disabled:opacity-50"
                    >
                      {sendingEpisodeId === episode.id
                        ? WEB_TEXTS.loading
                        : WEB_TEXTS.catalog.watchEpisode}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {seriesId !== null && series && (
            <section className="space-y-4">
              <div className="flex gap-4 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3">
                {series.posterUrl ? (
                  <img
                    src={series.posterUrl}
                    alt={series.title}
                    className="h-36 w-24 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-36 w-24 shrink-0 items-center justify-center rounded-xl bg-[var(--kz-surface-2)] text-[var(--kz-accent)]">
                    <Tv className="h-8 w-8" />
                  </div>
                )}
                <div>
                  <p className="text-sm font-bold text-[var(--kz-text)]">{series.title}</p>
                  <p className="mt-1 text-xs text-[var(--kz-muted)]">
                    {WEB_TEXTS.movie.codeLabel}: {series.code}
                  </p>
                  {series.description && (
                    <p className="mt-2 line-clamp-5 text-xs leading-relaxed text-[var(--kz-muted)]">
                      {series.description}
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <h2 className="text-sm font-bold text-[var(--kz-text)]">
                  {WEB_TEXTS.catalog.seasonsTitle}
                </h2>
                {series.seasons.length === 0 ? (
                  <p className="text-sm text-[var(--kz-muted)]">{WEB_TEXTS.catalog.noItems}</p>
                ) : (
                  <div className="no-scrollbar flex gap-2 overflow-x-auto">
                    {series.seasons.map((season) => (
                      <button
                        key={season.id}
                        type="button"
                        onClick={() => setSeasonId(season.id)}
                        className={`min-h-11 shrink-0 rounded-xl border px-4 py-2 text-sm font-semibold ${
                          seasonId === season.id
                            ? 'border-[var(--kz-accent)] bg-[var(--kz-accent)]/15 text-[var(--kz-accent)]'
                            : 'border-[var(--kz-border)] bg-[var(--kz-surface)] text-[var(--kz-text)]'
                        }`}
                      >
                        {WEB_TEXTS.catalog.seasonLabel(season.number)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {showContinue && continueEpisode && (
            <div className="fixed inset-x-4 bottom-20 z-50 mx-auto max-w-lg rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-4 shadow-2xl">
              <p className="text-sm font-bold text-[var(--kz-text)]">
                {WEB_TEXTS.catalog.continueTitle}: {continueEpisode.seasonNumber}-fasl, {continueEpisode.number}-qism
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => startEpisode(continueEpisode.id, continueEpisode.seasonId)}
                  className="min-h-11 rounded-xl bg-[var(--kz-accent)] px-3 text-xs font-bold text-white"
                >
                  {WEB_TEXTS.catalog.continueTitle}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const firstEpisode = seriesEpisodes[0];
                    if (firstEpisode) startEpisode(firstEpisode.id, firstEpisode.seasonId);
                  }}
                  className="min-h-11 rounded-xl border border-[var(--kz-border)] px-3 text-xs font-bold text-[var(--kz-text)]"
                >
                  {WEB_TEXTS.catalog.startOver}
                </button>
              </div>
            </div>
          )}

          {collectionId !== null && seasonId === null && seriesId === null && (
            <div className="space-y-2">
              {collectionItems.length === 0 ? (
                <p className="text-sm text-[var(--kz-muted)]">{WEB_TEXTS.catalog.noItems}</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {collectionItems.map((item) => (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    onClick={() => {
                      if (item.kind === 'movie') onSelectMovie(item.id);
                      else openSeries(item.id);
                    }}
                    className="group overflow-hidden rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] text-left transition-transform active:scale-[0.98]"
                  >
                    <div className="relative aspect-[2/3] overflow-hidden bg-[var(--kz-surface-2)]">
                      {item.posterUrl ? (
                        <img
                          src={item.posterUrl}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center text-[var(--kz-accent)]">
                          {item.kind === 'movie' ? '🎬' : <Tv className="h-8 w-8" />}
                          <span className="line-clamp-3 text-xs font-semibold text-[var(--kz-text)]">
                            {item.title}
                          </span>
                        </div>
                      )}
                      {item.kind === 'movie' &&
                        progress.movies.some((entry) => entry.movie.id === item.id && entry.watched) && (
                          <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                            <Check className="h-4 w-4" />
                          </span>
                        )}
                    </div>
                    <span className="block truncate px-3 pt-2 text-sm font-semibold text-[var(--kz-text)]">
                      {item.kind === 'movie' ? '🎬' : '📺'} {item.title}
                    </span>
                    <span className="block px-3 pb-3 pt-1 text-[10px] text-[var(--kz-muted)]">#{item.code}</span>
                  </button>
                ))}
                </div>
              )}
            </div>
          )}

          {!hasDetail && (
            <div className="space-y-6">
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-[var(--kz-text)]">
                  {WEB_TEXTS.catalog.collectionsTitle}
                </h2>
                {collections.length === 0 ? (
                  <p className="text-xs text-[var(--kz-muted)]">{WEB_TEXTS.catalog.noCollections}</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {collections.map((collection) => (
                      <button
                        key={collection.id}
                        type="button"
                        onClick={() => {
                          hapticImpact('light');
                          setCollectionId(collection.id);
                        }}
                        className="rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-4 text-left"
                      >
                        {collection.coverUrl ? (
                          <img
                            src={collection.coverUrl}
                            alt={collection.name}
                            loading="lazy"
                            className="mb-3 aspect-[2/3] w-full rounded-xl object-cover"
                          />
                        ) : (
                          <FolderOpen className="mb-3 h-6 w-6 text-[var(--kz-accent)]" />
                        )}
                        <span className="block truncate text-sm font-bold text-[var(--kz-text)]">
                          {collection.name}
                        </span>
                        <span className="mt-1 block text-[10px] text-[var(--kz-muted)]">
                          {collection._count.movies} 🎬 · {collection._count.series} 📺
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-bold text-[var(--kz-text)]">
                  {WEB_TEXTS.catalog.seriesTitle}
                </h2>
                {seriesList.length === 0 ? (
                  <p className="text-xs text-[var(--kz-muted)]">{WEB_TEXTS.catalog.noSeries}</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {seriesList.map((item) => (
                      (() => {
                        const { watched, total } = seriesProgress(item.id);
                        return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openSeries(item.id)}
                        className="group overflow-hidden rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] text-left"
                      >
                        {item.posterUrl ? (
                          <img src={item.posterUrl} alt={item.title} loading="lazy" className="aspect-[2/3] w-full object-cover" />
                        ) : (
                          <div className="flex aspect-[2/3] items-center justify-center bg-[var(--kz-surface-2)] text-[var(--kz-accent)]">
                            <Tv className="h-8 w-8" />
                          </div>
                        )}
                        <div className="space-y-2 p-3">
                          <span className="block truncate text-xs font-bold text-[var(--kz-text)]">{item.title}</span>
                          {total > 0 && (
                            <>
                              <div className="h-1 overflow-hidden rounded-full bg-[var(--kz-surface-2)]">
                                <div
                                  className="h-full bg-emerald-500"
                                  style={{ width: `${Math.min(100, (watched / total) * 100)}%` }}
                                />
                              </div>
                              <span className="block text-[10px] text-[var(--kz-muted)]">
                                {WEB_TEXTS.catalog.seriesProgress(watched, total)}
                              </span>
                            </>
                          )}
                        </div>
                      </button>
                        );
                      })()
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
