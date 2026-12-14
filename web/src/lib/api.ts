import { getTelegramInitData } from './telegram';
import type {
  AdminStatsResponse,
  AdminSeries,
  AdminSeriesDetails,
  AdminCollection,
  AdminCollectionContents,
  AdminUserItem,
  BroadcastReport,
  ChannelItem,
  HomeFeed,
  MeResponse,
  MovieItem,
  CatalogCollection,
  CatalogEntry,
  CatalogProgress,
  CatalogSearchResult,
  CatalogSeries,
  PublicSeriesDetails,
} from '../types';

export class ApiError extends Error {
  public readonly status: number;
  public readonly requiresSubscription?: boolean;
  public readonly missingChannels?: ChannelItem[];
  public readonly banned?: boolean;

  constructor(
    message: string,
    status: number,
    extra?: {
      requiresSubscription?: boolean;
      missingChannels?: ChannelItem[];
      banned?: boolean;
    }
  ) {
    super(message);
    this.status = status;
    this.requiresSubscription = extra?.requiresSubscription;
    this.missingChannels = extra?.missingChannels;
    this.banned = extra?.banned;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('X-Telegram-Init-Data', getTelegramInitData());
  if (!(init?.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api${path}`, {
    ...init,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : `Xatolik (${res.status})`,
      res.status,
      {
        requiresSubscription: Boolean(data.requiresSubscription),
        missingChannels: Array.isArray(data.missingChannels)
          ? (data.missingChannels as ChannelItem[])
          : undefined,
        banned: Boolean(data.banned),
      }
    );
  }

  return data as T;
}

export const api = {
  getMe: () => request<MeResponse>('/me'),
  checkSubscription: () =>
    request<{ isSubscribed: boolean; missingChannels: ChannelItem[] }>('/subscription'),
  getHomeFeed: () => request<HomeFeed>('/movies/home'),
  listCatalogCollections: () =>
    request<{ items: CatalogCollection[] }>('/catalog/collections?pageSize=40'),
  getCatalogCollection: (id: number) =>
    request<{
      collection: { id: number; name: string; coverFileId: string | null; coverUrl: string | null };
      items: CatalogEntry[];
    }>(
      `/catalog/collections/${id}?pageSize=40`
    ),
  searchCatalog: (query: string) =>
    request<{ items: CatalogSearchResult[] }>(
      `/catalog/search?q=${encodeURIComponent(query)}`
    ),
  getCatalogProgress: () => request<CatalogProgress>('/library/progress'),
  listCatalogSeries: (sort: 'newest' | 'top' = 'newest') =>
    request<{ items: CatalogSeries[] }>(`/catalog/series?pageSize=40&sort=${sort}`),
  getCatalogSeries: (id: number) =>
    request<{ series: PublicSeriesDetails }>(`/catalog/series/${id}`),
  listSeasonEpisodes: (id: number) =>
    request<{
      season: { id: number; number: number; series: { id: number; title: string } };
      items: Array<{ id: number; number: number; title: string; duration: number | null }>;
    }>(`/catalog/seasons/${id}/episodes?pageSize=40`),
  watchEpisode: (id: number) =>
    request<{ ok: boolean; message: string }>(`/catalog/episodes/${id}/watch`, {
      method: 'POST',
    }),
  searchMovies: (params: {
    q?: string;
    genre?: string;
    year?: number;
    language?: string;
    sort?: 'newest' | 'top';
    page?: number;
    pageSize?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.genre) sp.set('genre', params.genre);
    if (params.year) sp.set('year', String(params.year));
    if (params.language) sp.set('language', params.language);
    if (params.sort) sp.set('sort', params.sort);
    if (params.page) sp.set('page', String(params.page));
    if (params.pageSize) sp.set('pageSize', String(params.pageSize));
    return request<{
      items: MovieItem[];
      meta: { page: number; totalPages: number; totalItems: number; hasNext: boolean; hasPrev: boolean };
    }>(`/movies?${sp.toString()}`);
  },
  getMovie: (id: number) => request<{ movie: MovieItem }>(`/movies/${id}`),
  watchMovie: (id: number) =>
    request<{ ok: boolean; views: number; message: string }>(`/movies/${id}/watch`, {
      method: 'POST',
    }),
  toggleFavorite: (id: number) =>
    request<{ isFavorite: boolean }>(`/movies/${id}/favorite`, { method: 'POST' }),
  getFavorites: () => request<{ items: MovieItem[] }>('/favorites'),
  getHistory: () => request<{ items: MovieItem[] }>('/history'),

  // Admin endpoints
  adminListMovies: (status: 'all' | 'draft' | 'published' = 'all') =>
    request<{ items: MovieItem[] }>(`/admin/movies?status=${status}`),
  adminListSeries: () => request<{ items: AdminSeries[] }>('/admin/series'),
  adminGetSeries: (id: number) =>
    request<{ series: AdminSeriesDetails }>(`/admin/series/${id}`),
  adminCreateSeries: (
    title: string,
    description: string,
    aliases: string[],
    posterFileId?: string | null
  ) =>
    request<{
      series: {
        id: number;
        code: number;
        title: string;
        description: string;
        aliases: string[];
        posterFileId: string | null;
        isPublished: boolean;
      };
    }>('/admin/series', {
      method: 'POST',
      body: JSON.stringify({ title, description, aliases, posterFileId }),
    }),
  adminUpdateSeries: (
    id: number,
    payload: { title: string; description: string; aliases: string[]; posterFileId?: string | null }
  ) =>
    request<{ series: AdminSeries }>(`/admin/series/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminCreateSeason: (seriesId: number, number: number) =>
    request<{ season: { id: number; number: number } }>(`/admin/series/${seriesId}/seasons`, {
      method: 'POST',
      body: JSON.stringify({ number }),
    }),
  adminUpdateSeason: (id: number, number: number) =>
    request<{ season: { id: number; number: number } }>(`/admin/seasons/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ number }),
    }),
  adminUpdateEpisode: (id: number, number: number, title: string) =>
    request<{ episode: { id: number; seasonId: number; number: number; title: string } }>(
      `/admin/episodes/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ number, title }),
      }
    ),
  adminCreateEpisode: (
    seasonId: number,
    number: number,
    sourceMovieId: number,
    title: string
  ) =>
    request<{ episode: { id: number; seasonId: number; number: number } }>(
      `/admin/seasons/${seasonId}/episodes`,
      {
        method: 'POST',
        body: JSON.stringify({ number, sourceMovieId, title }),
      }
    ),
  adminDeleteSeries: (id: number) =>
    request<{ ok: boolean }>(`/admin/series/${id}`, { method: 'DELETE' }),
  adminDeleteSeason: (id: number) =>
    request<{ ok: boolean }>(`/admin/seasons/${id}`, { method: 'DELETE' }),
  adminDeleteEpisode: (id: number) =>
    request<{ ok: boolean }>(`/admin/episodes/${id}`, { method: 'DELETE' }),
  adminListCollections: () => request<{ collections: AdminCollection[] }>('/admin/collections'),
  adminGetCollectionItems: (id: number) =>
    request<AdminCollectionContents>(`/admin/collections/${id}/items`),
  adminCreateCollection: (name: string, coverFileId?: string | null) =>
    request<{ collection: AdminCollection }>('/admin/collections', {
      method: 'POST',
      body: JSON.stringify({ name, coverFileId }),
    }),
  adminRenameCollection: (id: number, name: string, coverFileId?: string | null) =>
    request<{ collection: AdminCollection }>(`/admin/collections/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name, coverFileId }),
    }),
  adminDeleteCollection: (id: number) =>
    request<{ ok: boolean }>(`/admin/collections/${id}`, { method: 'DELETE' }),
  adminAddCollectionItem: (id: number, kind: 'movie' | 'series', code: number) =>
    request<{ ok: boolean }>(`/admin/collections/${id}/items`, {
      method: 'POST',
      body: JSON.stringify({ kind, code }),
    }),
  adminRemoveCollectionItem: (id: number, kind: 'movie' | 'series', code: number) =>
    request<{ ok: boolean }>(`/admin/collections/${id}/items/${kind}/${code}`, {
      method: 'DELETE',
    }),
  adminUploadPoster: (file: File) => {
    const fd = new FormData();
    fd.append('poster', file);
    return request<{ posterFileId: string; posterUrl: string }>('/admin/posters', {
      method: 'POST',
      body: fd,
    });
  },
  adminUploadVideo: (file: File) => {
    const fd = new FormData();
    fd.append('video', file);
    return request<{ movie: MovieItem }>('/admin/movies/upload', {
      method: 'POST',
      body: fd,
    });
  },
  adminUpdateMovie: (id: number, payload: Record<string, unknown>) =>
    request<{ movie: MovieItem }>(`/admin/movies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  adminDeleteMovie: (id: number) =>
    request<{ ok: boolean }>(`/admin/movies/${id}`, { method: 'DELETE' }),
  adminGetStats: () => request<AdminStatsResponse>('/admin/stats'),
  adminBroadcast: (text: string, image?: File) => {
    const fd = new FormData();
    fd.append('text', text);
    if (image) fd.append('image', image);
    return request<{ report: BroadcastReport }>('/admin/broadcast', {
      method: 'POST',
      body: fd,
    });
  },
  adminGetUsers: () => request<{ users: AdminUserItem[] }>('/admin/users'),
  adminBanUser: (userId: string, reason?: string) =>
    request<{ ok: boolean }>(`/admin/users/${userId}/ban`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  adminUnbanUser: (userId: string) =>
    request<{ ok: boolean }>(`/admin/users/${userId}/ban`, {
      method: 'DELETE',
    }),
  adminGetChannels: () => request<{ channels: ChannelItem[] }>('/admin/channels'),
  adminAddChannel: (identifier: string, inviteLink?: string) =>
    request<{ channel: ChannelItem }>('/admin/channels', {
      method: 'POST',
      body: JSON.stringify({ identifier, inviteLink: inviteLink || '' }),
    }),
  adminDeleteChannel: (id: number) =>
    request<{ ok: boolean }>(`/admin/channels/${id}`, { method: 'DELETE' }),
};
