import { useState } from 'react';
import { ExternalLink, ShieldAlert, X } from 'lucide-react';
import type { ChannelItem } from '../types';
import { WEB_TEXTS } from '../texts';
import { api } from '../lib/api';
import { hapticNotification, openTelegramUrl } from '../lib/telegram';

interface SubscriptionGateProps {
  channels: ChannelItem[];
  onVerified: () => void;
  onClose?: () => void;
}

export function SubscriptionGate({ channels, onVerified, onClose }: SubscriptionGateProps) {
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCheck = async () => {
    setChecking(true);
    setErrorMsg(null);
    try {
      const res = await api.checkSubscription();
      if (res.isSubscribed) {
        hapticNotification('success');
        onVerified();
      } else {
        hapticNotification('warning');
        setErrorMsg(WEB_TEXTS.subscription.stillMissing);
      }
    } catch (err) {
      hapticNotification('error');
      setErrorMsg(err instanceof Error ? err.message : WEB_TEXTS.subscription.stillMissing);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-[var(--kz-border)] bg-[var(--kz-surface)] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[var(--kz-accent)]">
            <ShieldAlert className="h-5 w-5" />
            <h2 className="text-base font-bold text-[var(--kz-text)]">
              {WEB_TEXTS.subscription.title}
            </h2>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1 text-[var(--kz-muted)] hover:bg-[var(--kz-surface-2)]"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <p className="mb-4 text-sm text-[var(--kz-muted)]">{WEB_TEXTS.subscription.subtitle}</p>

        <div className="space-y-2">
          {channels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => openTelegramUrl(ch.inviteLink)}
              className="flex w-full items-center justify-between rounded-xl border border-[var(--kz-border)] bg-[var(--kz-surface-2)] px-4 py-3 text-left transition active:scale-[0.99]"
            >
              <span className="font-medium text-[var(--kz-text)]">{ch.title}</span>
              <span className="flex items-center gap-1 text-xs font-semibold text-[var(--kz-accent)]">
                {WEB_TEXTS.subscription.joinBtn}
                <ExternalLink className="h-3.5 w-3.5" />
              </span>
            </button>
          ))}
        </div>

        {errorMsg && (
          <p className="mt-3 rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-400">
            {errorMsg}
          </p>
        )}

        <button
          type="button"
          disabled={checking}
          onClick={handleCheck}
          className="mt-4 w-full rounded-xl bg-[var(--kz-accent)] py-3 text-sm font-bold text-[var(--kz-accent-text)] transition disabled:opacity-60"
        >
          {checking ? WEB_TEXTS.loading : WEB_TEXTS.subscription.verifyBtn}
        </button>
      </div>
    </div>
  );
}
