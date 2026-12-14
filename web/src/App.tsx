import { useCallback, useEffect, useState } from 'react';
import { Bookmark, BookOpen, Film, Home, Search, ShieldCheck } from 'lucide-react';
import type { HomeFeed, MeResponse, MovieItem } from './types';
import { WEB_TEXTS } from './texts';
import { ApiError, api } from './lib/api';
import {
  getStartParam,
  getTelegramInitData,
  hapticSelection,
  initTelegramApp,
} from './lib/telegram';
import { HomePage } from './pages/HomePage';
import { SearchPage } from './pages/SearchPage';
import { LibraryPage } from './pages/LibraryPage';
import { MovieDetailPage } from './pages/MovieDetailPage';
import { AdminPage } from './pages/AdminPage';
import { CatalogPage } from './pages/CatalogPage';
import { HomeSkeleton } from './components/Skeletons';
import { SubscriptionGate } from './components/SubscriptionGate';

type Tab = 'home' | 'catalog' | 'search' | 'library' | 'admin';

export function App() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [outsideTelegram, setOutsideTelegram] = useState(false);
  const [subscriptionChannels, setSubscriptionChannels] = useState<
    MeResponse['subscription']['missingChannels'] | null
  >(null);

  const [tab, setTab] = useState<Tab>('home');
  const [selectedMovieId, setSelectedMovieId] = useState<number | null>(null);
  const [adminDraftId, setAdminDraftId] = useState<number | null>(null);
  const [catalogStart, setCatalogStart] = useState<{ seriesId?: number; collectionId?: number }>({});

  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const loadFeed = useCallback(async () => {
    setLoadingFeed(true);
    try {
      const data = await api.getHomeFeed();
      setFeed(data);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle);
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    initTelegramApp();

    const initData = getTelegramInitData();
    if (!initData) {
      setOutsideTelegram(true);
      setLoadingFeed(false);
      return;
    }

    api
      .getMe()
      .then((profile) => {
        setMe(profile);

        // Deep link handling: startapp=movie_<id> or startapp=admin_draft_<id>
        const startParam = getStartParam();
        if (startParam) {
          const movieMatch = startParam.match(/^movie_(\d+)$/);
          if (movieMatch) {
            setSelectedMovieId(Number(movieMatch[1]));
          } else if (profile.user.isAdmin) {
            const draftMatch = startParam.match(/^admin_draft_(\d+)$/);
            if (draftMatch) {
              setTab('admin');
              setAdminDraftId(Number(draftMatch[1]));
            }
          }
        }

        if (!profile.subscription.isSubscribed) {
          setSubscriptionChannels(profile.subscription.missingChannels);
          setLoadingFeed(false);
          return;
        }

        return loadFeed();
      })
      .catch((err) => {
        setLoadingFeed(false);
        if (err instanceof ApiError && err.banned) {
          setAuthError(err.message);
        } else {
          setAuthError(err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle);
        }
      });
  }, [loadFeed]);

  if (outsideTelegram) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <Film className="mb-4 h-12 w-12 text-[var(--kz-accent)]" />
        <h1 className="text-xl font-extrabold text-[var(--kz-text)]">
          {WEB_TEXTS.auth.outsideTelegramTitle}
        </h1>
        <p className="mt-2 max-w-sm text-sm text-[var(--kz-muted)]">
          {WEB_TEXTS.auth.outsideTelegramDesc}
        </p>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <h1 className="text-lg font-bold text-red-400">{WEB_TEXTS.auth.errorTitle}</h1>
        <p className="mt-2 text-sm text-[var(--kz-muted)]">{authError}</p>
      </div>
    );
  }

  if (!me) {
    return <HomeSkeleton />;
  }

  if (subscriptionChannels !== null) {
    return (
      <div className="min-h-screen bg-[var(--kz-bg)] text-[var(--kz-text)]">
        <SubscriptionGate
          channels={subscriptionChannels}
          onVerified={() => {
            setSubscriptionChannels(null);
            setMe((current) =>
              current
                ? { ...current, subscription: { isSubscribed: true, missingChannels: [] } }
                : current
            );
            void loadFeed();
          }}
        />
      </div>
    );
  }

  const handleSelectMovie = (movie: MovieItem) => {
    setSelectedMovieId(movie.id);
  };

  return (
    <div className="min-h-screen bg-[var(--kz-bg)] text-[var(--kz-text)]">
      {selectedMovieId !== null ? (
        <MovieDetailPage
          movieId={selectedMovieId}
          botUsername={me.botUsername}
          onBack={() => setSelectedMovieId(null)}
        />
      ) : (
        <>
          <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--kz-border)] bg-[var(--kz-bg)]/85 px-4 py-3 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--kz-accent)] text-white">
                <Film className="h-4 w-4" />
              </span>
              <span className="text-base font-black tracking-tight">{WEB_TEXTS.appName}</span>
            </div>
            <span className="text-xs font-medium text-[var(--kz-muted)]">
              {me.user.firstName}
            </span>
          </header>

          {tab === 'home' && (
            <HomePage
              feed={feed}
              loading={loadingFeed}
              onSelectMovie={(movieId) => setSelectedMovieId(movieId)}
              onSelectSeries={(seriesId) => {
                setCatalogStart({ seriesId });
                setTab('catalog');
              }}
              onSelectCollection={(collectionId) => {
                setCatalogStart({ collectionId });
                setTab('catalog');
              }}
              onOpenSearch={() => setTab('search')}
            />
          )}

          {tab === 'search' && (
            <SearchPage
              filtersMeta={feed?.filters ?? null}
              onSelectMovie={(movieId) => setSelectedMovieId(movieId)}
              onSelectSeries={(seriesId) => {
                setCatalogStart({ seriesId });
                setTab('catalog');
              }}
              onSelectCollection={(collectionId) => {
                setCatalogStart({ collectionId });
                setTab('catalog');
              }}
            />
          )}

          {tab === 'catalog' && (
            <CatalogPage
              initialSeriesId={catalogStart.seriesId}
              initialCollectionId={catalogStart.collectionId}
              onSelectMovie={(movieId) => setSelectedMovieId(movieId)}
            />
          )}

          {tab === 'library' && <LibraryPage onSelectMovie={handleSelectMovie} />}

          {/* Extra Admin tab shown strictly when server-verified user.isAdmin is true */}
          {tab === 'admin' && me.user.isAdmin && (
            <AdminPage initialDraftId={adminDraftId} onCatalogChanged={() => void loadFeed()} />
          )}

          <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--kz-border)] bg-[var(--kz-bg)]/95 pb-safe backdrop-blur-lg">
            <div
              className={`mx-auto grid max-w-lg ${
                me.user.isAdmin ? 'grid-cols-5' : 'grid-cols-4'
              }`}
            >
              <NavButton
                active={tab === 'home'}
                icon={Home}
                label={WEB_TEXTS.nav.home}
                onClick={() => {
                  hapticSelection();
                  setTab('home');
                }}
              />
              <NavButton
                active={tab === 'catalog'}
                icon={BookOpen}
                label={WEB_TEXTS.nav.catalog}
                onClick={() => {
                  hapticSelection();
                  setTab('catalog');
                }}
              />
              <NavButton
                active={tab === 'search'}
                icon={Search}
                label={WEB_TEXTS.nav.search}
                onClick={() => {
                  hapticSelection();
                  setTab('search');
                }}
              />
              <NavButton
                active={tab === 'library'}
                icon={Bookmark}
                label={WEB_TEXTS.nav.library}
                onClick={() => {
                  hapticSelection();
                  setTab('library');
                }}
              />
              {me.user.isAdmin && (
                <NavButton
                  active={tab === 'admin'}
                  icon={ShieldCheck}
                  label={WEB_TEXTS.nav.admin}
                  onClick={() => {
                    hapticSelection();
                    setTab('admin');
                  }}
                />
              )}
            </div>
          </nav>
        </>
      )}
    </div>
  );
}

function NavButton({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: typeof Home;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${
        active ? 'text-[var(--kz-accent)]' : 'text-[var(--kz-muted)]'
      }`}
    >
      <Icon className="h-5 w-5" />
      <span>{label}</span>
    </button>
  );
}
