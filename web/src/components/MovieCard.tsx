import { Check, Film, Eye } from 'lucide-react';
import type { MovieItem } from '../types';
import { hapticImpact } from '../lib/telegram';

interface MovieCardProps {
  movie: MovieItem;
  onSelect: (movie: MovieItem) => void;
  compact?: boolean;
}

export function MovieCard({ movie, onSelect, compact = false }: MovieCardProps) {
  return (
    <button
      type="button"
      onClick={() => {
        hapticImpact('light');
        onSelect(movie);
      }}
      className={`group text-left transition-transform active:scale-[0.97] ${
        compact ? 'w-34 shrink-0 sm:w-40' : 'w-full'
      }`}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface)] shadow-md">
        {movie.posterUrl ? (
          <img
            src={movie.posterUrl}
            alt={movie.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-800 via-zinc-900 to-black p-3 text-center">
            <Film className="mb-2 h-8 w-8 text-[var(--kz-accent)] opacity-80" />
            <span className="line-clamp-3 text-xs font-semibold text-zinc-300">
              {movie.title}
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

        <div className="absolute left-2 top-2 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white backdrop-blur-sm">
          {movie.quality}
        </div>
        {movie.isWatched && (
          <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
            <Check className="h-4 w-4" />
          </span>
        )}

        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[11px] font-medium text-zinc-200">
          <span>{movie.year}</span>
          <span className="flex items-center gap-1">
            <Eye className="h-3 w-3" />
            {movie.views}
          </span>
        </div>
      </div>

      <h3 className="mt-2 line-clamp-1 text-sm font-semibold text-[var(--kz-text)]">
        {movie.title}
      </h3>
      <p className="line-clamp-1 text-xs text-[var(--kz-muted)]">{movie.genre}</p>
    </button>
  );
}
