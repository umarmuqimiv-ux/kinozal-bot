import { Flame, Info, Play } from 'lucide-react';
import type { HomeFeed, MovieItem } from '../types';
import { WEB_TEXTS } from '../texts';
import { MovieCard } from '../components/MovieCard';
import { HomeSkeleton } from '../components/Skeletons';
import { hapticImpact } from '../lib/telegram';

interface HomePageProps {
  feed: HomeFeed | null;
  loading: boolean;
  onSelectMovie: (movie: MovieItem) => void;
  onQuickWatch: (movie: MovieItem) => void;
}

export function HomePage({ feed, loading, onSelectMovie, onQuickWatch }: HomePageProps) {
  if (loading) {
    return <HomeSkeleton />;
  }

  if (!feed || (!feed.featured && feed.newest.length === 0)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-6 text-center text-sm text-[var(--kz-muted)]">
        {WEB_TEXTS.home.emptyCatalog}
      </div>
    );
  }

  const featured = feed.featured;

  return (
    <div className="space-y-6 pb-24">
      {featured && (
        <section className="px-4 pt-3">
          <div className="relative h-[370px] w-full overflow-hidden rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] shadow-xl">
            {featured.posterUrl ? (
              <img
                src={featured.posterUrl}
                alt={featured.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-red-950/60 via-zinc-900 to-black" />
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--kz-accent)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                <Flame className="h-3 w-3" />
                {WEB_TEXTS.home.featuredBadge}
              </div>

              <h1 className="line-clamp-2 text-2xl font-extrabold text-white">
                {featured.title}
              </h1>

              <p className="mt-1 line-clamp-1 text-xs text-zinc-300">
                {featured.year} • {featured.genre} • {featured.quality} • {featured.language}
              </p>

              <div className="mt-4 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    hapticImpact('medium');
                    onQuickWatch(featured);
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white py-2.5 text-sm font-bold text-black transition active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-black" />
                  {WEB_TEXTS.home.watchNow.replace('▶ ', '')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hapticImpact('light');
                    onSelectMovie(featured);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition active:scale-[0.98]"
                >
                  <Info className="h-4 w-4" />
                  {WEB_TEXTS.home.details}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {feed.newest.length > 0 && (
        <MovieRow
          title={WEB_TEXTS.home.newestTitle}
          movies={feed.newest}
          onSelect={onSelectMovie}
        />
      )}

      {feed.top.length > 0 && (
        <MovieRow
          title={WEB_TEXTS.home.topTitle}
          movies={feed.top}
          onSelect={onSelectMovie}
        />
      )}

      {feed.genreRows.map((row) => (
        <MovieRow
          key={row.genre}
          title={`🎭 ${row.genre}`}
          movies={row.movies}
          onSelect={onSelectMovie}
        />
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
      <h2 className="px-4 text-base font-bold tracking-tight text-[var(--kz-text)]">
        {title}
      </h2>
      <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-1">
        {movies.map((movie) => (
          <MovieCard key={movie.id} movie={movie} onSelect={onSelect} compact />
        ))}
      </div>
    </section>
  );
}
