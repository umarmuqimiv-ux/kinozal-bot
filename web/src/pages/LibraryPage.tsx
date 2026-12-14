import { useEffect, useState } from 'react';
import type { MovieItem } from '../types';
import { WEB_TEXTS } from '../texts';
import { api } from '../lib/api';
import { MovieCard } from '../components/MovieCard';
import { GridSkeleton } from '../components/Skeletons';
import { hapticSelection } from '../lib/telegram';

interface LibraryPageProps {
  onSelectMovie: (movie: MovieItem) => void;
}

export function LibraryPage({ onSelectMovie }: LibraryPageProps) {
  const [subTab, setSubTab] = useState<'favorites' | 'history'>('favorites');
  const [items, setItems] = useState<MovieItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const fetcher = subTab === 'favorites' ? api.getFavorites : api.getHistory;

    fetcher()
      .then((res) => {
        if (active) setItems(res.items);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [subTab]);

  return (
    <div className="space-y-4 pb-24 pt-3">
      <div className="mx-4 grid grid-cols-2 gap-2 rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-1">
        <button
          type="button"
          onClick={() => {
            hapticSelection();
            setSubTab('favorites');
          }}
          className={`rounded-lg py-2 text-xs font-bold transition ${
            subTab === 'favorites'
              ? 'bg-[var(--kz-accent)] text-white'
              : 'text-[var(--kz-muted)]'
          }`}
        >
          {WEB_TEXTS.library.favoritesTab}
        </button>
        <button
          type="button"
          onClick={() => {
            hapticSelection();
            setSubTab('history');
          }}
          className={`rounded-lg py-2 text-xs font-bold transition ${
            subTab === 'history'
              ? 'bg-[var(--kz-accent)] text-white'
              : 'text-[var(--kz-muted)]'
          }`}
        >
          {WEB_TEXTS.library.historyTab}
        </button>
      </div>

      {loading ? (
        <GridSkeleton />
      ) : items.length === 0 ? (
        <div className="px-6 py-16 text-center text-sm text-[var(--kz-muted)]">
          {subTab === 'favorites'
            ? WEB_TEXTS.library.emptyFavorites
            : WEB_TEXTS.library.emptyHistory}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-3">
          {items.map((movie) => (
            <MovieCard key={movie.id} movie={movie} onSelect={onSelectMovie} />
          ))}
        </div>
      )}
    </div>
  );
}
