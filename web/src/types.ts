export interface UserProfile {
  id: string;
  firstName: string;
  lastName: string | null;
  username: string | null;
  photoUrl: string | null;
  isAdmin: boolean;
}

export interface ChannelItem {
  id: number;
  chatId?: string;
  title: string;
  inviteLink: string;
}

export interface MeResponse {
  user: UserProfile;
  botUsername: string | null;
  subscription: {
    isSubscribed: boolean;
    missingChannels: ChannelItem[];
  };
}

export interface MovieItem {
  id: number;
  code: number;
  title: string;
  description: string;
  genre: string;
  year: number;
  language: string;
  quality: string;
  duration: number | null;
  fileSize: number | null;
  collectionId: number | null;
  collectionIds?: number[];
  posterUrl: string | null;
  posterFileId: string | null;
  videoUrl: string | null;
  hasTelegramFile: boolean;
  isPublished: boolean;
  isFeatured: boolean;
  views: number;
  addedAt: string;
  isFavorite?: boolean;
  isWatched?: boolean;
  watchedAt?: string;
}

export interface HomeFeed {
  featured: MovieItem | null;
  newest: MovieItem[];
  top: MovieItem[];
  genreRows: Array<{
    genre: string;
    movies: MovieItem[];
  }>;
  filters: {
    genres: string[];
    years: number[];
    languages: string[];
  };
}

export interface AdminStatsResponse {
  userStats: {
    totalUsers: number;
    todayUsers: number;
    weekUsers: number;
    bannedCount: number;
  };
  movieStats: {
    totalMovies: number;
    publishedMovies: number;
    draftMovies: number;
    topMovies: Array<{ id: number; code: number; title: string; views: number }>;
  };
  dailyActivity: Array<{
    date: string;
    newUsers: number;
    watches: number;
  }>;
}

export interface AdminUserItem {
  id: string;
  username: string | null;
  firstName: string;
  joinedAt: string;
  isBanned: boolean;
  banReason: string | null;
}

export interface AdminCollection {
  id: number;
  name: string;
  coverFileId: string | null;
  coverUrl?: string | null;
  _count: {
    movies: number;
    series: number;
  };
}

export interface AdminCollectionItem {
  id: number;
  code: number;
  title: string;
  isPublished: boolean;
  posterFileId: string | null;
}

export interface AdminCollectionContents {
  collection: { id: number; name: string; coverFileId: string | null };
  movies: AdminCollectionItem[];
  series: AdminCollectionItem[];
}

export interface CatalogCollection {
  id: number;
  name: string;
  coverFileId: string | null;
  coverUrl: string | null;
  _count: { movies: number; series: number };
}

export interface CatalogEntry {
  id: number;
  kind: 'movie' | 'series';
  code: number;
  title: string;
  createdAt: string;
  posterFileId: string | null;
  posterUrl: string | null;
}

export interface CatalogSearchResult {
  id: number;
  kind: 'movie' | 'series' | 'collection';
  code: number | null;
  title: string;
  posterFileId: string | null;
  posterUrl: string | null;
  createdAt: string;
  isWatched?: boolean;
}

export interface CatalogProgress {
  movies: Array<{
    movie: { id: number; title: string; posterUrl: string | null; views: number; code: number };
    watched: boolean;
    lastOpenedAt: string;
  }>;
  episodes: Array<{
    id: number;
    number: number;
    seasonId: number;
    seasonNumber: number;
    seriesId: number;
    watched: boolean;
    lastOpenedAt: string;
  }>;
}

export interface CatalogSeries {
  id: number;
  code: number;
  title: string;
  description: string;
  aliases: string[];
  posterFileId: string | null;
  posterUrl: string | null;
  isPublished: boolean;
  views?: number;
  seasons: Array<{
    id: number;
    number: number;
    _count: { episodes: number };
  }>;
}

export interface AdminSeries {
  id: number;
  code: number;
  title: string;
  description: string;
  aliases: string[];
  posterFileId: string | null;
  isPublished: boolean;
  seasons: Array<{
    id: number;
    number: number;
    _count: { episodes: number };
  }>;
}

export interface AdminSeriesDetails extends Omit<AdminSeries, 'seasons'> {
  seasons: Array<{
    id: number;
    number: number;
    episodes: Array<{ id: number; number: number; title: string; duration: number | null }>;
  }>;
}

export interface PublicSeriesDetails extends CatalogSeries {
  seasons: Array<{
    id: number;
    number: number;
    _count: { episodes: number };
    episodes: Array<{ id: number; number: number; title: string; duration: number | null }>;
  }>;
}

export interface BroadcastReport {
  total: number;
  sent: number;
  blocked: number;
  failed: number;
  durationSec: number;
}
