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
  posterUrl: string | null;
  posterFileId: string | null;
  videoUrl: string | null;
  hasTelegramFile: boolean;
  isPublished: boolean;
  isFeatured: boolean;
  views: number;
  addedAt: string;
  isFavorite?: boolean;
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

export interface BroadcastReport {
  total: number;
  sent: number;
  blocked: number;
  failed: number;
  durationSec: number;
}
