import { useCallback, useEffect, useState } from 'react';
import { FolderOpen, Plus, Trash2 } from 'lucide-react';
import type { AdminCollection, AdminCollectionContents } from '../types';
import { WEB_TEXTS } from '../texts';
import { api } from '../lib/api';
import { hapticNotification } from '../lib/telegram';

export function CollectionsAdminPanel() {
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [contents, setContents] = useState<AdminCollectionContents | null>(null);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCover, setNewCover] = useState<File | null>(null);
  const [renameName, setRenameName] = useState('');
  const [renameCover, setRenameCover] = useState<File | null>(null);
  const [itemCode, setItemCode] = useState('');
  const [itemKind, setItemKind] = useState<'movie' | 'series'>('movie');
  const [loading, setLoading] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCollections = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.adminListCollections();
      setCollections(result.collections);
      setSelectedId((current) =>
        current && result.collections.some((collection) => collection.id === current)
          ? current
          : (result.collections[0]?.id ?? null)
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to load collections', err);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadContents = useCallback(async () => {
    if (selectedId === null) {
      setContents(null);
      return;
    }
    setLoadingItems(true);
    setError(null);
    try {
      const result = await api.adminGetCollectionItems(selectedId);
      setContents(result);
      setRenameName(result.collection.name);
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to load collection contents', err);
      setError(message);
    } finally {
      setLoadingItems(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections]);

  useEffect(() => {
    void loadContents();
  }, [loadContents]);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = newCollectionName.trim();
    if (!name) return;
    setSaving(true);
    setError(null);
    try {
      const coverFileId = newCover
        ? (await api.adminUploadPoster(newCover)).posterFileId
        : null;
      const result = await api.adminCreateCollection(name, coverFileId);
      setNewCollectionName('');
      setNewCover(null);
      setSelectedId(result.collection.id);
      setRenameName(result.collection.name);
      await loadCollections();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to create collection', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const handleRename = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!contents) return;
    const name = renameName.trim();
    if (!name) return;
    setSaving(true);
    setError(null);
    try {
      const coverFileId = renameCover
        ? (await api.adminUploadPoster(renameCover)).posterFileId
        : contents.collection.coverFileId;
      await api.adminRenameCollection(contents.collection.id, name, coverFileId);
      setRenameCover(null);
      await loadCollections();
      await loadContents();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to rename collection', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!contents) return;
    const code = Number(itemCode);
    if (!Number.isSafeInteger(code) || code <= 0) return;
    setSaving(true);
    setError(null);
    try {
      await api.adminAddCollectionItem(contents.collection.id, itemKind, code);
      setItemCode('');
      await loadContents();
      await loadCollections();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to add collection item', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveItem = async (
    kind: 'movie' | 'series',
    code: number,
    title: string
  ) => {
    if (!contents || !window.confirm(WEB_TEXTS.admin.collections.confirmRemove(title))) return;
    setSaving(true);
    setError(null);
    try {
      await api.adminRemoveCollectionItem(contents.collection.id, kind, code);
      await loadContents();
      await loadCollections();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to remove collection item', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!contents || !window.confirm(WEB_TEXTS.admin.collections.confirmDelete(contents.collection.name))) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.adminDeleteCollection(contents.collection.id);
      setSelectedId(null);
      setContents(null);
      await loadCollections();
      hapticNotification('success');
    } catch (err) {
      const message = err instanceof Error ? err.message : WEB_TEXTS.auth.errorTitle;
      console.error('[KinoZal admin] failed to delete collection', err);
      setError(message);
      hapticNotification('error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 px-4">
      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-xs text-red-300">
          {error}
        </p>
      )}

      <form
        onSubmit={handleCreate}
        className="space-y-2 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3"
      >
        <div className="flex gap-2">
          <input
            value={newCollectionName}
            onChange={(event) => setNewCollectionName(event.target.value)}
            maxLength={255}
            required
            placeholder={WEB_TEXTS.admin.collections.namePlaceholder}
            className="min-w-0 flex-1 rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)] outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-[var(--kz-accent)] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {WEB_TEXTS.admin.collections.create}
          </button>
        </div>
        <label className="block text-[11px] text-[var(--kz-muted)]">
          {WEB_TEXTS.admin.collections.cover}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setNewCover(event.target.files?.[0] ?? null)}
            className="mt-1 block w-full"
          />
        </label>
      </form>

      {loading ? (
        <div className="skeleton h-20 rounded-xl" />
      ) : collections.length === 0 ? (
        <p className="text-xs text-[var(--kz-muted)]">{WEB_TEXTS.admin.collections.noCollections}</p>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {collections.map((collection) => (
            <button
              key={collection.id}
              type="button"
              onClick={() => {
                setSelectedId(collection.id);
                setRenameName(collection.name);
                setRenameCover(null);
              }}
              className={`shrink-0 rounded-xl border px-3 py-2 text-left text-xs ${
                selectedId === collection.id
                  ? 'border-[var(--kz-accent)] bg-[var(--kz-accent)]/15 text-[var(--kz-text)]'
                  : 'border-[var(--kz-border)] bg-[var(--kz-surface)] text-[var(--kz-muted)]'
              }`}
            >
              <span className="block font-bold">📁 {collection.name}</span>
              <span className="mt-1 block text-[10px]">
                {collection._count.movies} 🎬 · {collection._count.series} 📺
              </span>
            </button>
          ))}
        </div>
      )}

      {contents && (
        <section className="space-y-3 rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex min-w-0 items-center gap-2 truncate text-sm font-bold text-[var(--kz-text)]">
              <FolderOpen className="h-4 w-4 shrink-0 text-[var(--kz-accent)]" />
              {contents.collection.name}
            </h2>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDelete()}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1.5 text-[11px] font-bold text-red-400 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {WEB_TEXTS.admin.collections.delete}
            </button>
          </div>

          <form onSubmit={handleRename} className="space-y-2">
            <div className="flex gap-2">
            <input
              value={renameName}
              onChange={(event) => setRenameName(event.target.value)}
              maxLength={255}
              required
              aria-label={WEB_TEXTS.admin.collections.namePlaceholder}
              className="min-w-0 flex-1 rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)] outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[var(--kz-surface-2)] px-3 py-2 text-xs font-bold text-[var(--kz-text)] disabled:opacity-50"
            >
              {WEB_TEXTS.admin.collections.rename}
            </button>
            </div>
            <label className="block text-[11px] text-[var(--kz-muted)]">
              {WEB_TEXTS.admin.collections.cover}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setRenameCover(event.target.files?.[0] ?? null)}
                className="mt-1 block w-full"
              />
            </label>
          </form>

          <form onSubmit={handleAddItem} className="flex flex-wrap gap-2">
            <select
              value={itemKind}
              onChange={(event) => setItemKind(event.target.value as 'movie' | 'series')}
              className="rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)]"
            >
              <option value="movie">{WEB_TEXTS.admin.collections.itemKindMovie}</option>
              <option value="series">{WEB_TEXTS.admin.collections.itemKindSeries}</option>
            </select>
            <input
              type="number"
              min="1"
              step="1"
              required
              value={itemCode}
              onChange={(event) => setItemCode(event.target.value)}
              placeholder={WEB_TEXTS.admin.collections.itemCodePlaceholder}
              className="min-w-0 flex-1 rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-3 py-2 text-xs text-[var(--kz-text)] outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[var(--kz-accent)] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {WEB_TEXTS.admin.collections.addItem}
            </button>
          </form>

          {loadingItems ? (
            <div className="skeleton h-16 rounded-xl" />
          ) : contents.movies.length + contents.series.length === 0 ? (
            <p className="text-xs text-[var(--kz-muted)]">{WEB_TEXTS.admin.collections.empty}</p>
          ) : (
            <div className="space-y-2">
              {([
                ...contents.movies.map((item) => ({ ...item, kind: 'movie' as const })),
                ...contents.series.map((item) => ({ ...item, kind: 'series' as const })),
              ]).map((item) => (
                <div
                  key={`${item.kind}-${item.id}`}
                  className="flex items-center gap-2 rounded-xl bg-[var(--kz-surface-2)] px-3 py-2"
                >
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[var(--kz-text)]">
                    {item.kind === 'movie' ? '🎬' : '📺'} {item.title} (#{item.code})
                    {!item.isPublished && ` · ${WEB_TEXTS.admin.statusDraft}`}
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleRemoveItem(item.kind, item.code, item.title)}
                    className="shrink-0 text-[11px] font-bold text-red-400 disabled:opacity-50"
                  >
                    {WEB_TEXTS.admin.collections.remove}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
