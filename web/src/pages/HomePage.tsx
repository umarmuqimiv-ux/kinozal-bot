import { useEffect, useState } from 'react';
import { Flame, FolderOpen, Info, Play, Search, Tv } from 'lucide-react';
import type {
  CatalogCollection,
  CatalogProgress,
  CatalogSeries,
  HomeFeed,
  MovieItem,
} from '../types';
import { WEB_TEXTS } from '../texts';
import { api } from '../lib/api';
import { MovieCard } from '../components/MovieCard';
import { HomeSkeleton } from '../components/Skeletons';
import { hapticImpact } from '../lib/telegram';

interface HomePageProps {
  feed: HomeFeed | null;
  loading: boolean;
  onSelectMovie: (movieId: number) => void;
  onSelectSeries: (id: number) => void;
  onSelectCollection: (id: number) => void;
  onOpenSearch: () => void;
}

type HeroItem =
  | { kind: 'movie'; item: MovieItem }
  | { kind: 'series'; item: CatalogSeries };

export function HomePage({
  feed,
  loading,
  onSelectMovie,
  onSelectSeries,
  onSelectCollection,
  onOpenSearch,
}: HomePageProps) {
  const [collections, setCollections] = useState<CatalogCollection[]>([]);
  const [seriesList, setSeriesList] = useState<CatalogSeries[]>([]);
  const [progress, setProgress] = useState<CatalogProgress>({ movies: [], episodes: [] });
  const [slide, setSlide] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.listCatalogCollections(),
      api.listCatalogSeries('top'),
      api.getCatalogProgress(),
    ])
      .then(([collectionResult, seriesResult, watchProgress]) => {
        if (!active) return;
        setCollections(collectionResult.items);
        setSeriesList(seriesResult.items);
        setProgress(watchProgress);
      })
      .catch((err: unknown) => {
        console.error('[KinoZal home] failed to load catalog rows', err);
      });
    return () => {
      active = false;
    };
  }, []);

  const watchedMovieIds = new Set(progress.movies.filter((item) => item.watched).map((item) => item.movie.id));
  const markWatched = (movie: MovieItem) => ({
    ...movie,
    isWatched: watchedMovieIds.has(movie.id),
  });
  const movieSlides = feed
    ? [feed.featured, ...feed.top].filter(
        (movie, index, movies): movie is MovieItem =>
          movie !== null && movies.findIndex((entry) => entry?.id === movie.id) === index
      ).map(markWatched)
    : [];
  const slides: HeroItem[] = [
    ...movieSlides.slice(0, 3).map((item) => ({ kind: 'movie' as const, item })),
    ...seriesList.slice(0, 3).map((item) => ({ kind: 'series' as const, item })),
  ];

  useEffect(() => {
    if (slides.length < 2) {
      setSlide(0);
      return;
    }
    const timer = window.setInterval(() => {
      setSlide((current) => (current + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (loading) return <HomeSkeleton />;

  if (!feed || (!feed.featured && feed.newest.length === 0 && seriesList.length === 0)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex w-full max-w-sm items-center rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] px-3">
          <Search className="h-4 w-4 text-[var(--kz-muted)]" />
          <button type="button" onClick={onOpenSearch} className="min-h-12 flex-1 px-3 text-left text-sm text-[var(--kz-muted)]">
            {WEB_TEXTS.search.placeholder}
          </button>
        </div>
        <p className="text-sm text-[var(--kz-muted)]">{WEB_TEXTS.home.emptyCatalog}</p>
      </div>
    );
  }

  const activeSlide = slides[slide];
  const seriesById = new Map(seriesList.map((item) => [item.id, item]));
  const continueSeries = Array.from(
    progress.episodes.reduce((map, item) => {
      const current = map.get(item.seriesId);
      if (!current || item.lastOpenedAt > current.lastOpenedAt) map.set(item.seriesId, item);
      return map;
    }, new Map<number, CatalogProgress['episodes'][number]>()).values()
  )
    .filter((item) => {
      const series = seriesById.get(item.seriesId);
      if (!series) return false;
      const total = series.seasons.reduce((sum, season) => sum + season._count.episodes, 0);
      const watched = progress.episodes.filter((episode) => episode.seriesId === item.seriesId && episode.watched).length;
      return total > watched;
    })
    .sort((a, b) => b.lastOpenedAt.localeCompare(a.lastOpenedAt));

  return (
    <div className="space-y-6 pb-24">
      <div className="px-4 pt-3">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] px-4 text-left text-sm text-[var(--kz-muted)]"
        >
          <Search className="h-4 w-4" />
          {WEB_TEXTS.search.placeholder}
        </button>
      </div>

      {activeSlide && (
        <section className="px-4">
          <div
            className="relative h-[370px] w-full overflow-hidden rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] shadow-xl"
            onTouchStart={(event) => setTouchStartX(event.touches[0]?.clientX ?? null)}
            onTouchEnd={(event) => {
              const endX = event.changedTouches[0]?.clientX;
              if (touchStartX !== null && endX !== undefined && Math.abs(endX - touchStartX) > 50) {
                setSlide((current) =>
                  (current + (endX < touchStartX ? 1 : slides.length - 1)) % slides.length
                );
              }
              setTouchStartX(null);
            }}
          >
            {activeSlide.item.posterUrl ? (
              <img src={activeSlide.item.posterUrl} alt={activeSlide.item.title} className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-red-950/60 via-zinc-900 to-black" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--kz-accent)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                <Flame className="h-3 w-3" />
                {WEB_TEXTS.home.featuredBadge}
              </div>
              <h1 className="line-clamp-2 text-2xl font-extrabold text-white">{activeSlide.item.title}</h1>
              <p className="mt-1 line-clamp-1 text-xs text-zinc-300">
                {activeSlide.kind === 'movie'
                  ? `${activeSlide.item.year} • ${activeSlide.item.genre} • ${activeSlide.item.quality}`
                  : WEB_TEXTS.catalog.seriesTitle}
              </p>
              <div className="mt-4 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    hapticImpact('medium');
                    if (activeSlide.kind === 'movie') onSelectMovie(activeSlide.item.id);
                    else onSelectSeries(activeSlide.item.id);
                  }}
                  className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-sm font-bold text-black transition active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-black" />
                  {WEB_TEXTS.home.watchNow.replace('▶ ', '')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hapticImpact('light');
                    if (activeSlide.kind === 'movie') onSelectMovie(activeSlide.item.id);
                    else onSelectSeries(activeSlide.item.id);
                  }}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition active:scale-[0.98]"
                >
                  <Info className="h-4 w-4" />
                  {WEB_TEXTS.home.details}
                </button>
              </div>
            </div>
          </div>
          {slides.length > 1 && (
            <div className="mt-3 flex justify-center gap-2">
              {slides.map((item, index) => (
                <button
                  key={`${item.kind}-${item.item.id}`}
                  type="button"
                  aria-label={`${index + 1}`}
                  onClick={() => setSlide(index)}
                  className={`h-2 rounded-full transition-all ${slide === index ? 'w-6 bg-[var(--kz-accent)]' : 'w-2 bg-[var(--kz-muted)]/50'}`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {(progress.movies.length > 0 || continueSeries.length > 0) && (
        <section className="space-y-2.5">
          <h2 className="px-4 text-base font-bold text-[var(--kz-text)]">{WEB_TEXTS.catalog.continueTitle}</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">
            {progress.movies.slice(0, 8).map(({ movie }) => (
              <button
                key={`movie-${movie.id}`}
                type="button"
                onClick={() => onSelectMovie(movie.id)}
                className="w-28 shrink-0 overflow-hidden rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] text-left"
              >
                {movie.posterUrl ? <img src={movie.posterUrl} alt={movie.title} loading="lazy" className="aspect-[2/3] w-full object-cover" /> : <div className="aspect-[2/3] bg-[var(--kz-surface-2)]" />}
                <span className="line-clamp-2 block p-2 text-xs font-bold text-[var(--kz-text)]">{movie.title}</span>
              </button>
            ))}
            {continueSeries.slice(0, 8).map((item) => {
              const series = seriesById.get(item.seriesId);
              if (!series) return null;
              return (
                <button
                  key={`series-${series.id}`}
                  type="button"
                  onClick={() => onSelectSeries(series.id)}
                  className="w-28 shrink-0 overflow-hidden rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] text-left"
                >
                  {series.posterUrl ? <img src={series.posterUrl} alt={series.title} loading="lazy" className="aspect-[2/3] w-full object-cover" /> : <div className="flex aspect-[2/3] items-center justify-center bg-[var(--kz-surface-2)]"><Tv className="h-7 w-7 text-[var(--kz-accent)]" /></div>}
                  <span className="line-clamp-2 block p-2 text-xs font-bold text-[var(--kz-text)]">{series.title}</span>
                  <span className="block px-2 pb-2 text-[10px] text-[var(--kz-muted)]">{item.seasonNumber}-fasl · {item.number}-qism</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {collections.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="px-4 text-base font-bold text-[var(--kz-text)]">{WEB_TEXTS.catalog.collectionsTitle}</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">
            {collections.map((collection) => (
              <button key={collection.id} type="button" onClick={() => onSelectCollection(collection.id)} className="w-36 shrink-0 text-left">
                <div className="relative aspect-[2/3] overflow-hidden rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)]">
                  {collection.coverUrl ? <img src={collection.coverUrl} alt={collection.name} loading="lazy" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><FolderOpen className="h-8 w-8 text-[var(--kz-accent)]" /></div>}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black to-transparent p-3 pt-8 text-sm font-bold text-white">{collection.name}</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {seriesList.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="px-4 text-base font-bold text-[var(--kz-text)]">{WEB_TEXTS.catalog.seriesTitle}</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">
            {seriesList.map((series) => (
              <button key={series.id} type="button" onClick={() => onSelectSeries(series.id)} className="w-32 shrink-0 overflow-hidden rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] text-left">
                {series.posterUrl ? <img src={series.posterUrl} alt={series.title} loading="lazy" className="aspect-[2/3] w-full object-cover" /> : <div className="flex aspect-[2/3] items-center justify-center bg-[var(--kz-surface-2)]"><Tv className="h-7 w-7 text-[var(--kz-accent)]" /></div>}
                <span className="line-clamp-2 block p-2 text-xs font-bold text-[var(--kz-text)]">{series.title}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {feed.newest.length > 0 && <MovieRow title={WEB_TEXTS.home.newestTitle} movies={feed.newest.map(markWatched)} onSelect={(movie) => onSelectMovie(movie.id)} />}
      {feed.top.length > 0 && <MovieRow title={WEB_TEXTS.home.topTitle} movies={feed.top.map(markWatched)} onSelect={(movie) => onSelectMovie(movie.id)} />}
      {feed.genreRows.map((row) => (
        <MovieRow key={row.genre} title={`🎭 ${row.genre}`} movies={row.movies.map(markWatched)} onSelect={(movie) => onSelectMovie(movie.id)} />
      ))}
    </div>
  );
}

function MovieRow({
  title,
  movies,
  onSelect,
}: {
  title: string;
  movies: MovieItem[];
  onSelect: (movie: MovieItem) => void;
}) {
  return (
    <section className="space-y-2.5">
      <h2 className="px-4 text-base font-bold tracking-tight text-[var(--kz-text)]">{title}</h2>
      <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">
        {movies.map((movie) => <MovieCard key={movie.id} movie={movie} onSelect={onSelect} compact />)}
      </div>
    </section>
  );
}
