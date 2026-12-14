import { useEffect } from 'react';

interface TelegramThemeParams {
  bg_color?: string;
  secondary_bg_color?: string;
  text_color?: string;
  hint_color?: string;
  button_color?: string;
  button_text_color?: string;
}

interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: {
    start_param?: string;
    user?: {
      id: number;
      first_name: string;
      username?: string;
    };
  };
  colorScheme?: 'light' | 'dark';
  themeParams?: TelegramThemeParams;
  ready: () => void;
  expand: () => void;
  onEvent?: (eventType: string, callback: () => void) => void;
  offEvent?: (eventType: string, callback: () => void) => void;
  openTelegramLink?: (url: string) => void;
  showAlert?: (message: string) => void;
  showConfirm?: (message: string, cb: (ok: boolean) => void) => void;
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  MainButton?: {
    text: string;
    color?: string;
    textColor?: string;
    isVisible: boolean;
    show: () => void;
    hide: () => void;
    enable: () => void;
    disable: () => void;
    showProgress: (leaveActive?: boolean) => void;
    hideProgress: () => void;
    setText: (text: string) => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramWebApp(): TelegramWebApp | undefined {
  return window.Telegram?.WebApp;
}

export function applyTelegramTheme(): void {
  const tg = getTelegramWebApp();
  const root = document.documentElement;
  const isLight = tg?.colorScheme === 'light';
  const tp = tg?.themeParams;

  if (isLight) {
    root.style.setProperty('--kz-bg', tp?.bg_color || '#f4f4f6');
    root.style.setProperty('--kz-surface', tp?.secondary_bg_color || '#ffffff');
    root.style.setProperty('--kz-surface-2', '#e5e7eb');
    root.style.setProperty('--kz-text', tp?.text_color || '#111827');
    root.style.setProperty('--kz-muted', tp?.hint_color || '#6b7280');
    root.style.setProperty('--kz-accent', tp?.button_color || '#e50914');
    root.style.setProperty('--kz-accent-text', tp?.button_text_color || '#ffffff');
    root.style.setProperty('--kz-border', 'rgba(0, 0, 0, 0.08)');
  } else {
    root.style.setProperty('--kz-bg', tp?.bg_color && tp.bg_color !== '#ffffff' ? tp.bg_color : '#0b0b10');
    root.style.setProperty(
      '--kz-surface',
      tp?.secondary_bg_color && tp.secondary_bg_color !== '#f4f4f5'
        ? tp.secondary_bg_color
        : '#15151e'
    );
    root.style.setProperty('--kz-surface-2', '#1f1f2c');
    root.style.setProperty('--kz-text', tp?.text_color && tp.text_color !== '#000000' ? tp.text_color : '#f5f5f7');
    root.style.setProperty('--kz-muted', tp?.hint_color || '#9ca3af');
    root.style.setProperty('--kz-accent', '#e50914');
    root.style.setProperty('--kz-accent-text', '#ffffff');
    root.style.setProperty('--kz-border', 'rgba(255, 255, 255, 0.08)');
  }
}

export function initTelegramApp(): void {
  const tg = getTelegramWebApp();
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
  } catch {
    // Ignore outside Telegram
  }
  applyTelegramTheme();
  tg.onEvent?.('themeChanged', applyTelegramTheme);
}

export function getTelegramInitData(): string {
  return getTelegramWebApp()?.initData || '';
}

export function getStartParam(): string | undefined {
  const tg = getTelegramWebApp();
  if (tg?.initDataUnsafe?.start_param) {
    return tg.initDataUnsafe.start_param;
  }
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('tgWebAppStartParam') || urlParams.get('startapp') || undefined;
}

export function hapticImpact(style: 'light' | 'medium' | 'heavy' = 'light'): void {
  getTelegramWebApp()?.HapticFeedback?.impactOccurred(style);
}

export function hapticNotification(type: 'success' | 'error' | 'warning'): void {
  getTelegramWebApp()?.HapticFeedback?.notificationOccurred(type);
}

export function hapticSelection(): void {
  getTelegramWebApp()?.HapticFeedback?.selectionChanged();
}

export function openTelegramUrl(url: string): void {
  const tg = getTelegramWebApp();
  if (tg?.openTelegramLink) {
    tg.openTelegramLink(url);
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function useTelegramBackButton(visible: boolean, onBack: () => void): void {
  useEffect(() => {
    const bb = getTelegramWebApp()?.BackButton;
    if (!bb) return;

    if (visible) {
      bb.show();
      bb.onClick(onBack);
    } else {
      bb.hide();
    }

    return () => {
      bb.offClick(onBack);
      if (visible) bb.hide();
    };
  }, [visible, onBack]);
}

export function useTelegramMainButton(options: {
  visible: boolean;
  text: string;
  loading?: boolean;
  onClick: () => void;
}): void {
  const { visible, text, loading, onClick } = options;
  useEffect(() => {
    const mb = getTelegramWebApp()?.MainButton;
    if (!mb) return;

    if (!visible) {
      mb.hide();
      return;
    }

    mb.setText(text);
    mb.show();
    if (loading) {
      mb.disable();
      mb.showProgress(false);
    } else {
      mb.hideProgress();
      mb.enable();
    }
    mb.onClick(onClick);

    return () => {
      mb.offClick(onClick);
      mb.hideProgress();
      mb.hide();
    };
  }, [visible, text, loading, onClick]);
}
