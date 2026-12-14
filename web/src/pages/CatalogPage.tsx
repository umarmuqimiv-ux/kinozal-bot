import { useEffect, useState } from 'react';
import { ArrowLeft, FolderOpen, Play, Tv } from 'lucide-react';
import type {
  CatalogCollection,
  CatalogEntry,
  CatalogSeries,
  PublicSeriesDetails,
} from '../types';
import { WEB_TEXTS } from '../texts';
import { api } from '../lib/api';
import { hapticImpact, hapticNotification } from '../lib/telegram';

interface CatalogPageProps {
  onSelectMovie: (movieId: number) => void;
}

interface SeasonEpisodes {
  season: { id: number; number: number; series: { id: number; title: string } };
  items: Array<{ id: number; number: number; duration: number | null }>;
}

export function CatalogPage({ onSelectMovie }: CatalogPageProps) {
  const [collections, setCollections] = useState<CatalogCollection[]>([]);
  const [seriesList, setSeriesList] = useState<CatalogSeries[]>([]);
  const [collectionId, setCollectionId] = useState<number | null>(null);
  const [collectionName, setCollectionName] = useState('');
  const [collectionItems, setCollectionItems] = useState<CatalogEntry[]>([]);
  const [seriesId, setSeriesId] = useState<number | null>(null);
  const [series, setSeries] = useState<PublicSeriesDetails | null>(null);
  const [seasonId, setSeasonId] = useState<number | null>(null);
  const [seasonEpisodes, setSeasonEpisodes] = useState<SeasonEpisodes | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingEpisodeId, setSendingEpisodeId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
          if (active) setSeries(result.series);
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
    if (seasonId !== null) {
      setSeasonId(null);
      setSeasonEpisodes(null);
    } else if (seriesId !== null) {
      setSeriesId(null);
      setSeries(null);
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
  };

  const handleWatchEpisode = async (id: number) => {
    setSendingEpisodeId(id);
    setError(null);
    setNotice(null);
    try {
      await api.watchEpisode(id);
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
  const heading =
    seasonId !== null
      ? seasonEpisodes
        ? WEB_TEXTS.catalog.episodesTitle(seasonEpisodes.season.number)
        : WEB_TEXTS.catalog.title
      : seriesId !== null
        ? series?.title ?? WEB_TEXTS.catalog.title
        : collectionId !== null
          ? collectionName || WEB_TEXTS.catalog.title
          : WEB_TEXTS.catalog.title;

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
                      <Play className="h-4 w-4 fill-current" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[var(--kz-text)]">
                        {WEB_TEXTS.catalog.episode(episode.number)}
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

          {seriesId !== null && series && seasonId === null && (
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
                </div>
              </div>
              <div className="space-y-2">
                <h2 className="text-sm font-bold text-[var(--kz-text)]">
                  {WEB_TEXTS.catalog.seasonsTitle}
                </h2>
                {series.seasons.length === 0 ? (
                  <p className="text-sm text-[var(--kz-muted)]">{WEB_TEXTS.catalog.noItems}</p>
                ) : (
                  series.seasons.map((season) => (
                    <button
                      key={season.id}
                      type="button"
                      onClick={() => setSeasonId(season.id)}
                      className="flex w-full items-center justify-between rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3 text-left text-sm font-semibold text-[var(--kz-text)]"
                    >
                      <span>{WEB_TEXTS.catalog.episodesTitle(season.number)}</span>
                      <span className="text-xs text-[var(--kz-muted)]">
                        {season._count.episodes}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </section>
          )}

          {collectionId !== null && seasonId === null && seriesId === null && (
            <div className="space-y-2">
              {collectionItems.length === 0 ? (
                <p className="text-sm text-[var(--kz-muted)]">{WEB_TEXTS.catalog.noItems}</p>
              ) : (
                collectionItems.map((item) => (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    onClick={() => {
                      if (item.kind === 'movie') onSelectMovie(item.id);
                      else openSeries(item.id);
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3 text-left"
                  >
                    <span className="text-lg">{item.kind === 'movie' ? '🎬' : '📺'}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--kz-text)]">
                      {item.title}
                    </span>
                    <span className="text-xs text-[var(--kz-muted)]">#{item.code}</span>
                  </button>
                ))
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
                        <FolderOpen className="mb-3 h-6 w-6 text-[var(--kz-accent)]" />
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
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openSeries(item.id)}
                        className="overflow-hidden rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] text-left"
                      >
                        {item.posterUrl ? (
                          <img src={item.posterUrl} alt={item.title} className="h-40 w-full object-cover" />
                        ) : (
                          <div className="flex h-40 items-center justify-center bg-[var(--kz-surface-2)] text-[var(--kz-accent)]">
                            <Tv className="h-8 w-8" />
                          </div>
                        )}
                        <span className="block truncate p-3 text-xs font-bold text-[var(--kz-text)]">
                          {item.title}
                        </span>
                      </button>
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
