import { getTelegramInitData } from './telegram';
import type {
  AdminStatsResponse,
  AdminUserItem,
  BroadcastReport,
  ChannelItem,
  HomeFeed,
  MeResponse,
  MovieItem,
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
  adminUploadPoster: (file: File) => {
    const fd = new FormData();
    fd.append('poster', file);
    return request<{ posterFileId: string; posterUrl: string }>('/admin/posters', {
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
