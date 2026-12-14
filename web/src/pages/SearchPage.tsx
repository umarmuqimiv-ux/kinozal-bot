import { useEffect, useState } from 'react';
import { Film, FolderOpen, Search, SlidersHorizontal, Tv, X } from 'lucide-react';
import type { CatalogSearchResult, HomeFeed } from '../types';
import { WEB_TEXTS } from '../texts';
import { api } from '../lib/api';
import { GridSkeleton } from '../components/Skeletons';
import { hapticSelection } from '../lib/telegram';

interface SearchPageProps {
  filtersMeta: HomeFeed['filters'] | null;
  onSelectMovie: (movieId: number) => void;
  onSelectSeries: (seriesId: number) => void;
  onSelectCollection: (collectionId: number) => void;
}

export function SearchPage({
  filtersMeta,
  onSelectMovie,
  onSelectSeries,
  onSelectCollection,
}: SearchPageProps) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [genre, setGenre] = useState('');
  const [year, setYear] = useState('');
  const [language, setLanguage] = useState('');
  const [sort, setSort] = useState<'newest' | 'top'>('newest');
  const [showFilters, setShowFilters] = useState(false);

  const [results, setResults] = useState<CatalogSearchResult[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [watchedMovieIds, setWatchedMovieIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    api.getCatalogProgress()
      .then((progress) =>
        setWatchedMovieIds(new Set(progress.movies.filter((item) => item.watched).map((item) => item.movie.id)))
      )
      .catch((err: unknown) => console.error('[KinoZal search] failed to load watch progress', err));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSearchError(null);

    const request = debouncedQuery && !genre && !year && !language
      ? api.searchCatalog(debouncedQuery).then((res) => ({
          items: res.items,
          total: res.items.length,
        }))
      : api.searchMovies({
          q: debouncedQuery || undefined,
          genre: genre || undefined,
          year: year ? Number(year) : undefined,
          language: language || undefined,
          sort,
          page: 1,
          pageSize: 32,
        }).then((res) => ({
          items: res.items.map((movie): CatalogSearchResult => ({
            id: movie.id,
            kind: 'movie',
            code: movie.code,
            title: movie.title,
            posterFileId: movie.posterFileId,
            posterUrl: movie.posterUrl,
            createdAt: movie.addedAt,
          })),
          total: res.meta.totalItems,
        }));

    request
      .then((res) => {
        if (!active) return;
        setResults(res.items.map((item) => ({
          ...item,
          isWatched: item.kind === 'movie' && watchedMovieIds.has(item.id),
        })));
        setTotalItems(res.total);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setResults([]);
        setTotalItems(0);
        setSearchError(err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, genre, year, language, sort, watchedMovieIds]);

  const hasActiveFilters = Boolean(genre || year || language);

  return (
    <div className="space-y-4 pb-24 pt-3">
      <div className="flex items-center gap-2 px-4">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--kz-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={WEB_TEXTS.search.placeholder}
            className="w-full rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface)] py-2.5 pl-10 pr-9 text-sm text-[var(--kz-text)] outline-none focus:border-[var(--kz-accent)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--kz-muted)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            hapticSelection();
            setShowFilters((prev) => !prev);
          }}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
            showFilters || hasActiveFilters
              ? 'border-[var(--kz-accent)] bg-[var(--kz-accent)]/15 text-[var(--kz-accent)]'
              : 'border-[var(--kz-border)] bg-[var(--kz-surface)] text-[var(--kz-text)]'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {WEB_TEXTS.search.filtersTitle}
        </button>
      </div>

      {showFilters && (
        <div className="mx-4 space-y-3 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3.5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)] outline-none"
            >
              <option value="">{WEB_TEXTS.search.genre}: {WEB_TEXTS.all}</option>
              {filtersMeta?.genres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)] outline-none"
            >
              <option value="">{WEB_TEXTS.search.year}: {WEB_TEXTS.all}</option>
              {filtersMeta?.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)] outline-none"
            >
              <option value="">{WEB_TEXTS.search.language}: {WEB_TEXTS.all}</option>
              {filtersMeta?.languages.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSort('newest')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  sort === 'newest'
                    ? 'bg-[var(--kz-accent)] text-white'
                    : 'bg-[var(--kz-surface-2)] text-[var(--kz-muted)]'
                }`}
              >
                {WEB_TEXTS.search.sortNewest}
              </button>
              <button
                type="button"
                onClick={() => setSort('top')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  sort === 'top'
                    ? 'bg-[var(--kz-accent)] text-white'
                    : 'bg-[var(--kz-surface-2)] text-[var(--kz-muted)]'
                }`}
              >
                {WEB_TEXTS.search.sortTop}
              </button>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setGenre('');
                  setYear('');
                  setLanguage('');
                }}
                className="text-xs font-semibold text-[var(--kz-accent)]"
              >
                {WEB_TEXTS.search.resetFilters}
              </button>
            )}
          </div>
        </div>
      )}

      {!loading && (
        <p className="px-4 text-xs text-[var(--kz-muted)]">
          {WEB_TEXTS.search.resultsCount(totalItems)}
        </p>
      )}

      {searchError && (
        <p role="alert" className="mx-4 rounded-xl bg-red-500/10 p-3 text-xs text-red-300">
          {searchError}
        </p>
      )}

      {loading ? (
        <GridSkeleton />
      ) : results.length === 0 ? (
        <div className="px-6 py-16 text-center text-sm text-[var(--kz-muted)]">
          {WEB_TEXTS.search.noResults}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-3">
          {results.map((item) => {
            const Icon = item.kind === 'movie' ? Film : item.kind === 'series' ? Tv : FolderOpen;
            const select = () => {
              if (item.kind === 'movie') onSelectMovie(item.id);
              else if (item.kind === 'series') onSelectSeries(item.id);
              else onSelectCollection(item.id);
            };
            return (
              <button
                key={`${item.kind}-${item.id}`}
                type="button"
                onClick={select}
                className="group min-w-0 overflow-hidden rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] text-left transition-transform active:scale-[0.98]"
              >
                <div className="relative aspect-[2/3] overflow-hidden bg-[var(--kz-surface-2)]">
                  {item.posterUrl ? (
                    <img
                      src={item.posterUrl}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[var(--kz-accent)]">
                      <Icon className="h-8 w-8" />
                    </div>
                  )}
                  <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-1 text-[10px] font-bold text-white">
                    {item.kind === 'movie'
                      ? WEB_TEXTS.catalog.movieKind
                      : item.kind === 'series'
                        ? WEB_TEXTS.catalog.seriesKind
                        : WEB_TEXTS.catalog.collectionKind}
                  </span>
                  {item.isWatched && (
                    <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                      ✓
                    </span>
                  )}
                </div>
                <p className="line-clamp-2 p-2.5 text-xs font-bold text-[var(--kz-text)]">
                  {item.title}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
