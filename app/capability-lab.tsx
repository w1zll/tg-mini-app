'use client';

import {
  init as initTelegramSdk,
  retrieveAndroidDeviceDataFrom,
  retrieveLaunchParams,
  retrieveRawInitData,
} from '@telegram-apps/sdk-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type UnknownRecord = Record<string, unknown>;
type NativeCallback = (...args: unknown[]) => void;

type BottomButton = {
  show?: () => void;
  hide?: () => void;
  enable?: () => void;
  disable?: () => void;
  showProgress?: (leaveActive?: boolean) => void;
  hideProgress?: () => void;
  setText?: (text: string) => void;
  setParams?: (params: UnknownRecord) => void;
  onClick?: (handler: () => void) => void;
  offClick?: (handler: () => void) => void;
};

type NativeStorage = {
  getItem?: (key: string, callback: NativeCallback) => void;
  setItem?: (key: string, value: string, callback: NativeCallback) => void;
  removeItem?: (key: string, callback: NativeCallback) => void;
  deleteItem?: (key: string, callback: NativeCallback) => void;
  getKeys?: (callback: NativeCallback) => void;
};

type NativeSensor = {
  isStarted?: boolean;
  x?: number;
  y?: number;
  z?: number;
  alpha?: number;
  beta?: number;
  gamma?: number;
  start?: (params?: UnknownRecord, callback?: NativeCallback) => void;
  stop?: (callback?: NativeCallback) => void;
};

type TelegramWebApp = {
  initData?: string;
  initDataUnsafe?: UnknownRecord;
  version?: string;
  platform?: string;
  colorScheme?: string;
  themeParams?: UnknownRecord;
  viewportHeight?: number;
  viewportStableHeight?: number;
  isExpanded?: boolean;
  isFullscreen?: boolean;
  isActive?: boolean;
  safeAreaInset?: UnknownRecord;
  contentSafeAreaInset?: UnknownRecord;
  isClosingConfirmationEnabled?: boolean;
  isVerticalSwipesEnabled?: boolean;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  requestFullscreen?: () => void;
  exitFullscreen?: () => void;
  enableClosingConfirmation?: () => void;
  disableClosingConfirmation?: () => void;
  enableVerticalSwipes?: () => void;
  disableVerticalSwipes?: () => void;
  hideKeyboard?: () => void;
  showAlert?: (message: string, callback?: NativeCallback) => void;
  showConfirm?: (message: string, callback?: NativeCallback) => void;
  showPopup?: (params: UnknownRecord, callback?: NativeCallback) => void;
  requestContact?: (callback?: NativeCallback) => void;
  requestWriteAccess?: (callback?: NativeCallback) => void;
  requestChat?: (params?: UnknownRecord, callback?: NativeCallback) => void;
  readTextFromClipboard?: (callback?: NativeCallback) => void;
  showScanQrPopup?: (params: UnknownRecord, callback?: NativeCallback) => void;
  closeScanQrPopup?: () => void;
  shareToStory?: (mediaUrl: string, params?: UnknownRecord) => void;
  shareMessage?: (messageId: string, callback?: NativeCallback) => void;
  downloadFile?: (params: UnknownRecord, callback?: NativeCallback) => void;
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string, options?: UnknownRecord) => void;
  openInvoice?: (url: string, callback?: NativeCallback) => void;
  addToHomeScreen?: () => void;
  checkHomeScreenStatus?: (callback?: NativeCallback) => void;
  lockOrientation?: () => void;
  unlockOrientation?: () => void;
  onEvent?: (eventType: string, handler: NativeCallback) => void;
  offEvent?: (eventType: string, handler: NativeCallback) => void;
  MainButton?: BottomButton;
  SecondaryButton?: BottomButton;
  BackButton?: {
    show?: () => void;
    hide?: () => void;
    onClick?: (handler: () => void) => void;
    offClick?: (handler: () => void) => void;
  };
  SettingsButton?: {
    show?: () => void;
    hide?: () => void;
    onClick?: (handler: () => void) => void;
    offClick?: (handler: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred?: (style: string) => void;
    notificationOccurred?: (type: string) => void;
    selectionChanged?: () => void;
  };
  CloudStorage?: NativeStorage;
  DeviceStorage?: NativeStorage;
  SecureStorage?: NativeStorage;
  LocationManager?: {
    isInited?: boolean;
    isLocationAvailable?: boolean;
    isAccessGranted?: boolean;
    init?: (callback?: NativeCallback) => void;
    requestLocation?: (callback?: NativeCallback) => void;
    openSettings?: () => void;
  };
  Accelerometer?: NativeSensor;
  Gyroscope?: NativeSensor;
  DeviceOrientation?: NativeSensor;
};

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

type VerificationResponse =
  | {
      ok: true;
      user: unknown;
      chat: unknown;
      authDate: string;
      expiresAt: string;
      startParam: string | null;
    }
  | {
      ok: false;
      code: string;
      message: string;
    };

type ViewportSnapshot = {
  height: number | null;
  stableHeight: number | null;
  expanded: boolean;
  fullscreen: boolean;
  active: boolean;
  safeArea: UnknownRecord | null;
  contentSafeArea: UnknownRecord | null;
};

type SensorSnapshot = {
  accelerometer: string;
  gyroscope: string;
  orientation: string;
};

type ChromeDemoState = {
  header: boolean;
  background: boolean;
  bottomBar: boolean;
};

const fallbackTheme = {
  bg_color: '#f7f7f2',
  text_color: '#17201a',
  hint_color: '#6b7280',
  link_color: '#0f8b8d',
  button_color: '#0f8b8d',
  button_text_color: '#ffffff',
  secondary_bg_color: '#e9ede7',
  section_bg_color: '#ffffff',
  section_separator_color: '#d6ded3',
  accent_text_color: '#bf5b21',
  destructive_text_color: '#c2410c',
};

const emptyViewport: ViewportSnapshot = {
  height: null,
  stableHeight: null,
  expanded: false,
  fullscreen: false,
  active: true,
  safeArea: null,
  contentSafeArea: null,
};

function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function asDisplay(value: unknown) {
  if (value === null || value === undefined || value === '') {
    return 'недоступно';
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }

  if (typeof value === 'boolean') {
    return value ? 'да' : 'нет';
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function getThemeValue(theme: UnknownRecord, key: keyof typeof fallbackTheme) {
  return typeof theme[key] === 'string' ? theme[key] : fallbackTheme[key];
}

function feature(value: unknown) {
  return Boolean(value);
}

function storageReady(storage?: NativeStorage) {
  return (
    typeof storage?.setItem === 'function' &&
    typeof storage?.getItem === 'function'
  );
}

function supportsTelegramVersion(app: TelegramWebApp | null, version: string) {
  return Boolean(app?.isVersionAtLeast?.(version));
}

function getUserAgentProfile() {
  if (typeof navigator === 'undefined') {
    return null;
  }

  try {
    return retrieveAndroidDeviceDataFrom(navigator.userAgent);
  } catch {
    return null;
  }
}

function getPublicAppUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  }

  if (typeof window !== 'undefined') {
    return window.location.origin;
  }

  return '';
}

function loadTelegramWebAppScript() {
  if (window.Telegram?.WebApp) {
    return Promise.resolve();
  }

  const existingScript = document.querySelector<HTMLScriptElement>(
    'script[src="https://telegram.org/js/telegram-web-app.js"]',
  );

  if (existingScript) {
    return new Promise<void>((resolve, reject) => {
      existingScript.addEventListener('load', () => resolve(), { once: true });
      existingScript.addEventListener('error', () => reject(), { once: true });
    });
  }

  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');

    script.src = 'https://telegram.org/js/telegram-web-app.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject();
    document.head.appendChild(script);
  });
}

function snapshotViewport(app: TelegramWebApp | null): ViewportSnapshot {
  if (!app) {
    return emptyViewport;
  }

  return {
    height: typeof app.viewportHeight === 'number' ? app.viewportHeight : null,
    stableHeight:
      typeof app.viewportStableHeight === 'number'
        ? app.viewportStableHeight
        : null,
    expanded: Boolean(app.isExpanded),
    fullscreen: Boolean(app.isFullscreen),
    active: app.isActive !== false,
    safeArea: isRecord(app.safeAreaInset) ? app.safeAreaInset : null,
    contentSafeArea: isRecord(app.contentSafeAreaInset)
      ? app.contentSafeAreaInset
      : null,
  };
}

function extractCallbackPayload(args: unknown[]) {
  if (args.length === 0) {
    return 'done';
  }

  if (args.length === 1) {
    return args[0];
  }

  return args;
}

async function callStorage(
  storage: NativeStorage | undefined,
  method: keyof NativeStorage,
  args: string[],
) {
  const fn = storage?.[method];

  if (typeof fn !== 'function') {
    throw new Error(`${String(method)} недоступен`);
  }

  return new Promise<unknown>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`${String(method)} callback timed out`));
    }, 5000);

    const callback: NativeCallback = (...callbackArgs) => {
      window.clearTimeout(timer);
      const [first, second] = callbackArgs;

      if (typeof first === 'string' && first) {
        reject(new Error(first));
        return;
      }

      resolve(second ?? extractCallbackPayload(callbackArgs));
    };

    try {
      Reflect.apply(fn, storage, [...args, callback]);
    } catch (error) {
      window.clearTimeout(timer);
      reject(error);
    }
  });
}

export default function CapabilityLab() {
  const [webApp, setWebApp] = useState<TelegramWebApp | null>(null);
  const [sdkStatus, setSdkStatus] = useState('не инициализирован');
  const [rawInitData, setRawInitData] = useState('');
  const [launchParams, setLaunchParams] = useState<UnknownRecord>({});
  const [theme, setTheme] = useState<UnknownRecord>(fallbackTheme);
  const [viewport, setViewport] = useState<ViewportSnapshot>(emptyViewport);
  const [verification, setVerification] = useState<VerificationResponse | null>(
    null,
  );
  const [health, setHealth] = useState<UnknownRecord | null>(null);
  const [telegramReady, setTelegramReady] = useState(false);
  const [auditResult, setAuditResult] = useState<UnknownRecord | null>(null);
  const [eventLog, setEventLog] = useState<string[]>([]);
  const [isEventLogOpen, setIsEventLogOpen] = useState(false);
  const [storageKey, setStorageKey] = useState('capability-lab-note');
  const [storageValue, setStorageValue] = useState('Привет из Telegram API');
  const [storageResult, setStorageResult] = useState(
    'Storage API ещё не вызывался.',
  );
  const [permissionResult, setPermissionResult] = useState(
    'Запросов ещё не было.',
  );
  const [chromeDemo, setChromeDemo] = useState<ChromeDemoState>({
    header: false,
    background: false,
    bottomBar: false,
  });
  const [sensorSnapshot, setSensorSnapshot] = useState<SensorSnapshot>({
    accelerometer: 'не запущен',
    gyroscope: 'не запущен',
    orientation: 'не запущен',
  });

  const [activeSensors, setActiveSensors] = useState<
    Record<keyof SensorSnapshot, boolean>
  >({
    accelerometer: false,
    gyroscope: false,
    orientation: false,
  });
  const sensorTimersRef = useRef<
    Partial<Record<keyof SensorSnapshot, number>>
  >({});
  const bottomButtonHandlersRef = useRef<{
    main?: () => void;
    secondary?: () => void;
  }>({});

  const appUrl = useMemo(() => getPublicAppUrl(), []);
  const userAgentProfile = useMemo(() => getUserAgentProfile(), []);
  const isTelegram = Boolean(rawInitData);
  const user = isRecord(webApp?.initDataUnsafe?.user)
    ? webApp?.initDataUnsafe?.user
    : null;
  const chat = isRecord(webApp?.initDataUnsafe?.chat)
    ? webApp?.initDataUnsafe?.chat
    : null;
  const startParam =
    typeof webApp?.initDataUnsafe?.start_param === 'string'
      ? webApp.initDataUnsafe.start_param
      : typeof launchParams.tgWebAppStartParam === 'string'
        ? launchParams.tgWebAppStartParam
        : null;

  const addLog = useCallback((message: string) => {
    const time = new Intl.DateTimeFormat('en', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date());

    setEventLog((current) => [`${time} ${message}`, ...current].slice(0, 10));
  }, []);

  const postAudit = useCallback(
    async (action: string, payload?: unknown) => {
      if (!rawInitData) {
        addLog(`${action}: локальный fallback, initData для проверки нет`);
        setAuditResult({
          ok: false,
          action,
          reason: 'Telegram initData недоступны вне Telegram.',
        });
        return;
      }

      const response = await fetch('/api/tma/audit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ initData: rawInitData, action, payload }),
      });
      const data = (await response.json()) as UnknownRecord;

      setAuditResult(data);
      addLog(
        `${action}: server audit ${response.ok ? 'accepted' : 'rejected'}`,
      );
    },
    [addLog, rawInitData],
  );

  const showNotice = useCallback(
    (title: string, message: string, payload?: unknown) => {
      const body =
        typeof payload === 'undefined'
          ? message
          : `${message}\n\n${asDisplay(payload)}`;

      addLog(`${title}: ${typeof payload === 'undefined' ? message : asDisplay(payload)}`);

      if (webApp?.showPopup && supportsTelegramVersion(webApp, '6.2')) {
        webApp.showPopup({
          title,
          message: body,
          buttons: [{ id: 'ok', type: 'ok' }],
        });
        return;
      }

      if (webApp?.showAlert) {
        webApp.showAlert(body);
        return;
      }

      window.alert(`${title}\n\n${body}`);
    },
    [addLog, webApp],
  );

  useEffect(() => {
    let cleanupSdk: VoidFunction | undefined;
    let disposed = false;
    const cleanupNativeListeners: VoidFunction[] = [];

    async function initializeTelegram() {
      try {
        await loadTelegramWebAppScript();
      } catch {
        addLog(
          'Скрипт Telegram WebApp недоступен; активен браузерный fallback',
        );
      }

      if (disposed) {
        return;
      }

      const app = window.Telegram?.WebApp ?? null;
      let nextSdkStatus = 'SDK инициализирован';

      try {
        cleanupSdk = initTelegramSdk({ acceptCustomStyles: true });
      } catch (error) {
        nextSdkStatus =
          error instanceof Error
            ? `SDK fallback: ${error.message}`
            : 'SDK fallback';
      }

      let nextLaunchParams: UnknownRecord = {};

      try {
        nextLaunchParams = retrieveLaunchParams(
          true,
        ) as unknown as UnknownRecord;
      } catch {
        nextLaunchParams = {};
      }

      let initData = '';
      try {
        initData = retrieveRawInitData() ?? '';
      } catch {
        initData = app?.initData ?? '';
      }

      window.setTimeout(() => {
        setSdkStatus(nextSdkStatus);
        setWebApp(app);
        setTheme({ ...fallbackTheme, ...(app?.themeParams ?? {}) });
        setViewport(snapshotViewport(app));
        setLaunchParams(nextLaunchParams);
        setRawInitData(initData);
        setTelegramReady(true);
      }, 0);

      app?.ready?.();
      app?.expand?.();

      if (supportsTelegramVersion(app, '6.1') && app?.setHeaderColor) {
        app.setHeaderColor(
          getThemeValue(app.themeParams ?? {}, 'section_bg_color'),
        );
      }
      if (supportsTelegramVersion(app, '6.1') && app?.setBackgroundColor) {
        app.setBackgroundColor(
          getThemeValue(app.themeParams ?? {}, 'bg_color'),
        );
      }
      if (supportsTelegramVersion(app, '7.10') && app?.setBottomBarColor) {
        app.setBottomBarColor(
          getThemeValue(app.themeParams ?? {}, 'secondary_bg_color'),
        );
      }

      const updateTheme = () => {
        setTheme({ ...fallbackTheme, ...(app?.themeParams ?? {}) });
        setChromeDemo({ header: false, background: false, bottomBar: false });
        addLog('тема изменилась');
      };
      const updateViewport = () => {
        setViewport(snapshotViewport(app));
      };
      const fullscreenFailed: NativeCallback = (payload) => {
        addLog(`fullscreenFailed: ${asDisplay(payload)}`);
      };
      const backClicked = () => {
        addLog('BackButton нажат');
        if (window.history.length > 1) {
          window.history.back();
          return;
        }

        postAudit('back_button');
      };
      const settingsClicked = () => {
        addLog('SettingsButton нажат');
        postAudit('settings_button');
      };

      app?.onEvent?.('themeChanged', updateTheme);
      app?.onEvent?.('viewportChanged', updateViewport);
      app?.onEvent?.('safeAreaChanged', updateViewport);
      app?.onEvent?.('contentSafeAreaChanged', updateViewport);
      app?.onEvent?.('fullscreenChanged', updateViewport);
      app?.onEvent?.('fullscreenFailed', fullscreenFailed);
      cleanupNativeListeners.push(() => {
        app?.offEvent?.('themeChanged', updateTheme);
        app?.offEvent?.('viewportChanged', updateViewport);
        app?.offEvent?.('safeAreaChanged', updateViewport);
        app?.offEvent?.('contentSafeAreaChanged', updateViewport);
        app?.offEvent?.('fullscreenChanged', updateViewport);
        app?.offEvent?.('fullscreenFailed', fullscreenFailed);
      });

      if (supportsTelegramVersion(app, '6.1')) {
        app?.BackButton?.onClick?.(backClicked);
        app?.BackButton?.show?.();
      }
      if (supportsTelegramVersion(app, '7.0')) {
        app?.SettingsButton?.onClick?.(settingsClicked);
        app?.SettingsButton?.show?.();
      }
      cleanupNativeListeners.push(() => {
        if (supportsTelegramVersion(app, '6.1')) {
          app?.BackButton?.offClick?.(backClicked);
          app?.BackButton?.hide?.();
        }
        if (supportsTelegramVersion(app, '7.0')) {
          app?.SettingsButton?.offClick?.(settingsClicked);
          app?.SettingsButton?.hide?.();
        }
      });

      if (initData) {
        fetch('/api/tma/verify', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ initData }),
        })
          .then((response) => response.json())
          .then((data: VerificationResponse) => setVerification(data))
          .catch(() =>
            setVerification({
              ok: false,
              code: 'network_error',
              message: 'Verification endpoint failed.',
            }),
          );
      } else {
        window.setTimeout(() => {
          setVerification({
            ok: false,
            code: 'init_data_missing',
            message:
              'Откройте внутри Telegram, чтобы получить подписанные initData.',
          });
        }, 0);
      }
    }

    fetch('/api/tma/health')
      .then((response) => response.json())
      .then((data: UnknownRecord) => setHealth(data))
      .catch(() =>
        setHealth({ ok: false, error: 'health endpoint недоступен' }),
      );

    initializeTelegram();

    return () => {
      disposed = true;
      cleanupNativeListeners.forEach((cleanup) => cleanup());
      cleanupSdk?.();
    };
  }, [addLog, postAudit]);

  useEffect(() => {
    const closeLogOnScroll = () => {
      setIsEventLogOpen(false);
    };

    window.addEventListener('scroll', closeLogOnScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', closeLogOnScroll);
    };
  }, []);

  useEffect(() => {
    if (!telegramReady) {
      return;
    }

    const root = document.documentElement;
    const nextTheme = { ...fallbackTheme, ...theme };

    root.style.setProperty('--tg-bg', getThemeValue(nextTheme, 'bg_color'));
    root.style.setProperty('--tg-text', getThemeValue(nextTheme, 'text_color'));
    root.style.setProperty('--tg-hint', getThemeValue(nextTheme, 'hint_color'));
    root.style.setProperty('--tg-link', getThemeValue(nextTheme, 'link_color'));
    root.style.setProperty(
      '--tg-button',
      getThemeValue(nextTheme, 'button_color'),
    );
    root.style.setProperty(
      '--tg-button-text',
      getThemeValue(nextTheme, 'button_text_color'),
    );
    root.style.setProperty(
      '--tg-section',
      getThemeValue(nextTheme, 'section_bg_color'),
    );
    root.style.setProperty(
      '--tg-section-alt',
      getThemeValue(nextTheme, 'secondary_bg_color'),
    );
    root.style.setProperty(
      '--tg-separator',
      getThemeValue(nextTheme, 'section_separator_color'),
    );
    root.style.setProperty(
      '--tg-accent',
      getThemeValue(nextTheme, 'accent_text_color'),
    );
  }, [telegramReady, theme]);

  const capabilityRows = [
    [
      'Telegram WebApp',
      feature(webApp),
      webApp?.version ?? 'браузерный fallback',
    ],
    [
      'Подписанные initData',
      feature(rawInitData),
      rawInitData ? 'есть' : 'нет',
    ],
    [
      'Проверка на сервере',
      verification?.ok === true,
      verification?.ok ? 'доверено' : verification?.message,
    ],
    ['CloudStorage', storageReady(webApp?.CloudStorage), 'Bot API 6.9+'],
    ['DeviceStorage', storageReady(webApp?.DeviceStorage), 'Bot API 9.0+'],
    ['SecureStorage', storageReady(webApp?.SecureStorage), 'Bot API 9.0+'],
    ['Fullscreen', feature(webApp?.requestFullscreen), 'Bot API 8.0+'],
    ['LocationManager', feature(webApp?.LocationManager), 'Bot API 8.0+'],
    ['Датчики движения', feature(webApp?.Accelerometer), 'Bot API 8.0+'],
    ['requestChat', feature(webApp?.requestChat), 'Bot API 9.6+'],
  ] as const;

  function runNativeAction(
    label: string,
    minVersionOrAction: string | ((app: TelegramWebApp) => void),
    maybeAction?: (app: TelegramWebApp) => void,
  ) {
    if (!webApp) {
      showNotice('Недоступно вне Telegram', 'Откройте демо как Telegram Mini App, чтобы вызвать этот native API.');
      addLog(`${label}: недоступно вне Telegram`);
      return;
    }

    const minVersion =
      typeof minVersionOrAction === 'string' ? minVersionOrAction : null;
    const action =
      typeof minVersionOrAction === 'function'
        ? minVersionOrAction
        : maybeAction;

    if (!action) {
      showNotice('Действие не настроено', label);
      addLog(`${label}: действие не настроено`);
      return;
    }

    if (minVersion && !supportsTelegramVersion(webApp, minVersion)) {
      showNotice(
        'Нужна новая версия Telegram',
        `${label} требует Telegram Mini Apps ${minVersion}+.`,
      );
      addLog(`${label}: требуется Telegram Mini Apps ${minVersion}+`);
      return;
    }

    try {
      action(webApp);
      addLog(`${label}: invoked`);
    } catch (error) {
      addLog(`${label}: ${error instanceof Error ? error.message : 'failed'}`);
      showNotice(
        'Ошибка native API',
        label,
        error instanceof Error ? error.message : error,
      );
    }
  }

  async function runStorage(
    storageName: 'CloudStorage' | 'DeviceStorage' | 'SecureStorage',
  ) {
    try {
      const storage = webApp?.[storageName];
      if (!storageReady(storage)) {
        throw new Error('setItem/getItem недоступны в этом Telegram-клиенте');
      }
      await callStorage(storage, 'setItem', [storageKey, storageValue]);
      const value = await callStorage(storage, 'getItem', [storageKey]);
      const result = `${storageName}: ${storageKey} = ${asDisplay(value)}`;
      setStorageResult(result);
      showNotice('Storage', 'Запись и чтение выполнены.', result);
      addLog(`${storageName}: запись и чтение выполнены`);
    } catch (error) {
      const result = `${storageName}: ${
        error instanceof Error ? error.message : 'ошибка'
      }`;
      setStorageResult(result);
      showNotice('Storage', 'Операция не выполнена.', result);
    }
  }

  function showPermissionResult(label: string, args: unknown[]) {
    const value = extractCallbackPayload(args);
    setPermissionResult(`${label}: ${asDisplay(value)}`);
    showNotice('Результат native-запроса', label, value);
  }

  function initLocationManager() {
    runNativeAction('Инициализация location', '8.0', (app) => {
      const manager = app.LocationManager;

      if (!manager?.init) {
        showNotice('LocationManager', 'Location API недоступен в этом Telegram-клиенте.');
        return;
      }

      if (manager.isInited) {
        showNotice('LocationManager', 'LocationManager уже инициализирован.', {
          isLocationAvailable: manager.isLocationAvailable,
          isAccessGranted: manager.isAccessGranted,
        });
        return;
      }

      manager.init?.((...args) => showPermissionResult('location init', args));
    });
  }

  function requestLocation() {
    runNativeAction('Запрос location', '8.0', (app) => {
      const manager = app.LocationManager;

      if (!manager?.requestLocation) {
        showNotice('LocationManager', 'Запрос геолокации недоступен в этом Telegram-клиенте.');
        return;
      }

      if (manager.isAccessGranted) {
        showNotice(
          'LocationManager',
          'Доступ к геолокации уже был выдан. Сейчас запрошу текущие координаты.',
        );
      }

      manager.requestLocation?.((...args) => showPermissionResult('location', args));
    });
  }

  function setupBottomButtons() {
    runNativeAction('Bottom buttons', '6.1', (app) => {
      const mainText = 'Проверить на сервере';
      const mainHandler = async () => {
        app.HapticFeedback?.notificationOccurred?.('success');
        app.MainButton?.showProgress?.(false);
        app.MainButton?.setText?.('Проверяем...');

        try {
          await postAudit('main_button_clicked', {
            source: 'native bottom bar',
          });
          showNotice('Серверная проверка', 'Запрос audit отправлен на сервер.');
        } catch (error) {
          showNotice(
            'Серверная проверка',
            'Запрос audit не выполнен.',
            error instanceof Error ? error.message : error,
          );
        } finally {
          app.MainButton?.hideProgress?.();
          app.MainButton?.setText?.(mainText);
          app.MainButton?.enable?.();
        }
      };
      const secondaryHandler = () => {
        app.HapticFeedback?.impactOccurred?.('light');
        showNotice('Native alert', 'Нажата вторая native-кнопка.');
      };

      if (bottomButtonHandlersRef.current.main) {
        app.MainButton?.offClick?.(bottomButtonHandlersRef.current.main);
      }
      if (bottomButtonHandlersRef.current.secondary) {
        app.SecondaryButton?.offClick?.(
          bottomButtonHandlersRef.current.secondary,
        );
      }
      bottomButtonHandlersRef.current = {
        main: mainHandler,
        secondary: secondaryHandler,
      };

      app.MainButton?.setParams?.({
        text: mainText,
        color: getThemeValue(theme, 'button_color'),
        text_color: getThemeValue(theme, 'button_text_color'),
        is_active: true,
        is_visible: true,
        has_shine_effect: true,
      });
      app.MainButton?.setText?.(mainText);
      app.MainButton?.enable?.();
      app.MainButton?.show?.();
      app.MainButton?.onClick?.(mainHandler);

      if (supportsTelegramVersion(app, '7.10')) {
        app.SecondaryButton?.setParams?.({
          text: 'Показать alert',
          position: 'left',
          is_active: true,
          is_visible: true,
        });
        app.SecondaryButton?.setText?.('Показать alert');
        app.SecondaryButton?.enable?.();
        app.SecondaryButton?.show?.();
        app.SecondaryButton?.onClick?.(secondaryHandler);
      }
    });
  }

  function toggleChromeColor(
    target: keyof ChromeDemoState,
    minVersion: string,
    applyColor: (app: TelegramWebApp, color: string) => void,
    themeKey: keyof typeof fallbackTheme,
    demoColor: string,
  ) {
    const nextEnabled = !chromeDemo[target];
    const nextColor = nextEnabled ? demoColor : getThemeValue(theme, themeKey);

    runNativeAction(`Переключение цвета: ${target}`, minVersion, (app) => {
      applyColor(app, nextColor);
      setChromeDemo((current) => ({ ...current, [target]: nextEnabled }));
      addLog(`${target}: ${nextEnabled ? 'demo-цвет' : 'цвет темы'}`);

      if (target === 'background') {
        document.documentElement.style.setProperty('--tg-bg', nextColor);
      }

      if (target === 'bottomBar') {
        document.documentElement.style.setProperty('--tg-section-alt', nextColor);
      }
    });
  }

  function updateSensor(name: keyof SensorSnapshot, sensor?: NativeSensor) {
    setSensorSnapshot((current) => ({
      ...current,
      [name]: sensor
        ? `x:${asDisplay(sensor.x)} y:${asDisplay(sensor.y)} z:${asDisplay(
            sensor.z,
          )} alpha:${asDisplay(sensor.alpha)} beta:${asDisplay(
            sensor.beta,
          )} gamma:${asDisplay(sensor.gamma)}`
        : 'недоступно',
    }));
  }

  function startSensor(name: keyof SensorSnapshot, sensor?: NativeSensor) {
    if (!sensor?.start) {
      setSensorSnapshot((current) => ({
        ...current,
        [name]: 'не поддерживается этим клиентом',
      }));
      showNotice('Датчик устройства', `${name} не поддерживается этим Telegram-клиентом.`);
      return;
    }

    if (sensorTimersRef.current[name]) {
      showNotice('Датчик устройства', `${name} уже запущен.`);
      return;
    }

    sensor.start({ refresh_rate: 500 }, (...args) => {
      addLog(`${name} started: ${asDisplay(extractCallbackPayload(args))}`);
    });
    setActiveSensors((current) => ({ ...current, [name]: true }));
    updateSensor(name, sensor);
    sensorTimersRef.current[name] = window.setInterval(
      () => updateSensor(name, sensor),
      500,
    );
    showNotice('Датчик устройства', `${name} запущен. Показания обновляются раз в 500 мс.`);
  }

  function stopSensor(name: keyof SensorSnapshot, sensor?: NativeSensor) {
    const timer = sensorTimersRef.current[name];

    if (timer) {
      window.clearInterval(timer);
      delete sensorTimersRef.current[name];
    }

    sensor?.stop?.((...args) => {
      addLog(`${name} stopped: ${asDisplay(extractCallbackPayload(args))}`);
    });
    setActiveSensors((current) => ({ ...current, [name]: false }));
    setSensorSnapshot((current) => ({
      ...current,
      [name]: 'остановлен',
    }));
    showNotice('Датчик устройства', `${name} остановлен.`);
  }

  useEffect(() => {
    const timers = sensorTimersRef.current;

    return () => {
      Object.values(timers).forEach((timer) => {
        if (timer) {
          window.clearInterval(timer);
        }
      });
      webApp?.Accelerometer?.stop?.();
      webApp?.Gyroscope?.stop?.();
      webApp?.DeviceOrientation?.stop?.();
    };
  }, [webApp]);

  const botLink = process.env.NEXT_PUBLIC_TG_BOT_USERNAME
    ? `https://t.me/${process.env.NEXT_PUBLIC_TG_BOT_USERNAME}`
    : 'https://t.me/BotFather';
  const shouldRequireTelegram =
    process.env.NODE_ENV === 'production' && telegramReady && !rawInitData;

  if (shouldRequireTelegram) {
    return <TelegramLaunchGate botLink={botLink} />;
  }

  return (
    <main className="min-h-screen bg-(--tg-bg) text-(--tg-text)">
      <section className="border-b border-(--tg-separator) bg-(--tg-section)">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-(--tg-accent)">
                Лаборатория Telegram Mini App SDK
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-normal sm:text-4xl">
                Native API Telegram внутри приложения на Next
              </h1>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-3 lg:min-w-120">
              <StatusTile
                label="Среда"
                value={isTelegram ? 'Telegram' : 'Браузер'}
                good={isTelegram}
              />
              <StatusTile
                label="SDK"
                value={sdkStatus}
                good={sdkStatus === 'SDK инициализирован'}
              />
              <StatusTile
                label="Сервер"
                value={verification?.ok ? 'Верифицирован' : 'Не верифицирован'}
                good={verification?.ok === true}
              />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 sm:px-6 lg:grid-cols-[18rem_1fr] lg:px-8">
        <aside className="h-fit border border-(--tg-separator) bg-(--tg-section) p-3">
          <nav className="grid gap-1 text-sm">
            {[
              ['Идентификация', 'identity'],
              ['Тема и viewport', 'theme-and-viewport'],
              ['Нативные элементы', 'native-controls'],
              ['Разрешения', 'permissions'],
              ['Хранилища', 'storage'],
              ['Device API', 'device-apis'],
              ['Шеринг', 'sharing'],
              ['Mock-платежи', 'mock-payments'],
              ['Деплой', 'deploy'],
            ].map(([item, href]) => (
              <a
                className="rounded-md px-3 py-2 text-(--tg-text) hover:bg-(--tg-section-alt)"
                href={`#${href}`}
                key={item}
              >
                {item}
              </a>
            ))}
          </nav>
          <div className="mt-4 border-t border-(--tg-separator) pt-4">
            <button
              className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-xs font-semibold uppercase tracking-[0.14em] text-(--tg-hint) hover:bg-(--tg-section-alt)"
              onClick={() => setIsEventLogOpen((current) => !current)}
              type="button"
            >
              <span>Журнал событий</span>
              <span aria-hidden="true">{isEventLogOpen ? '-' : '+'}</span>
            </button>
            {isEventLogOpen ? (
              <div className="mt-2 grid max-h-64 gap-2 overflow-auto px-3 text-xs text-(--tg-hint)">
                {eventLog.length ? (
                  eventLog.map((entry) => (
                    <p className="wrap-break-word" key={entry}>
                      {entry}
                    </p>
                  ))
                ) : (
                  <p>Нативных событий пока не было.</p>
                )}
              </div>
            ) : null}
          </div>
        </aside>

        <div className="grid gap-4">
          <Section
            id="identity"
            title="Идентификация"
            eyebrow="Доверенный контекст запуска"
          >
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="Данные с клиента">
                <KeyValue label="Пользователь" value={user} />
                <KeyValue label="Чат" value={chat} />
                <KeyValue label="Параметр запуска" value={startParam} />
                <KeyValue
                  label="Платформа"
                  value={webApp?.platform ?? launchParams.tgWebAppPlatform}
                />
                <KeyValue
                  label="Версия"
                  value={webApp?.version ?? launchParams.tgWebAppVersion}
                />
                <KeyValue label="Premium-статус" value={user?.is_premium} />
                <KeyValue
                  label="Разрешены личные сообщения"
                  value={user?.allows_write_to_pm}
                />
              </Card>
              <Card title="Проверка на сервере">
                <StatusPill good={verification?.ok === true}>
                  {verification?.ok ? 'initData проверены' : 'не проверено'}
                </StatusPill>
                <KeyValue
                  label="Дата авторизации"
                  value={verification?.ok ? verification.authDate : null}
                />
                <KeyValue
                  label="Истекает"
                  value={verification?.ok ? verification.expiresAt : null}
                />
                <KeyValue
                  label="Ошибка"
                  value={!verification?.ok ? verification?.message : null}
                />
                <ActionButton
                  onClick={() =>
                    postAudit('identity_panel_opened', { startParam })
                  }
                >
                  Проверить
                </ActionButton>
              </Card>
              <Card title="Матрица возможностей">
                <div className="grid gap-2">
                  {capabilityRows.map(([label, ok, detail]) => (
                    <div
                      className="flex items-center justify-between gap-3 text-sm"
                      key={label}
                    >
                      <span>{label}</span>
                      <span
                        className={ok ? 'text-emerald-700' : 'text-(--tg-hint)'}
                      >
                        {ok ? 'доступно' : asDisplay(detail)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </Section>

          <Section
            id="theme-and-viewport"
            title="Тема и viewport"
            eyebrow="Рендеринг с учётом Telegram"
          >
            <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
              <Card title="Актуальные theme params">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {Object.entries({ ...fallbackTheme, ...theme }).map(
                    ([key, value]) => (
                      <div
                        className="border border-(--tg-separator) p-2"
                        key={key}
                      >
                        <div
                          className="mb-2 h-8 border border-(--tg-separator)"
                          style={{
                            background:
                              typeof value === 'string' && value.startsWith('#')
                                ? value
                                : 'transparent',
                          }}
                        />
                        <p className="wrap-break-word text-xs text-(--tg-hint)">
                          {key}
                        </p>
                        <p className="wrap-break-word text-xs">
                          {asDisplay(value)}
                        </p>
                      </div>
                    ),
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <ActionButton
                    onClick={() =>
                      toggleChromeColor(
                        'header',
                        '6.1',
                        (app, color) => app.setHeaderColor?.(color),
                        'section_bg_color',
                        '#0f8b8d',
                      )
                    }
                  >
                    {chromeDemo.header ? 'Вернуть header' : 'Цвет header'}
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      toggleChromeColor(
                        'background',
                        '6.1',
                        (app, color) => app.setBackgroundColor?.(color),
                        'bg_color',
                        '#23395b',
                      )
                    }
                  >
                    {chromeDemo.background ? 'Вернуть фон' : 'Цвет фона'}
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      toggleChromeColor(
                        'bottomBar',
                        '7.10',
                        (app, color) => app.setBottomBarColor?.(color),
                        'secondary_bg_color',
                        '#bf5b21',
                      )
                    }
                  >
                    {chromeDemo.bottomBar
                      ? 'Вернуть bottom bar'
                      : 'Цвет bottom bar'}
                  </ActionButton>
                </div>
                <p className="mt-3 text-sm text-(--tg-hint)">
                  Эти кнопки меняют цвета native chrome Telegram: верхнюю
                  панель, фон Mini App и нижнюю панель. На Telegram Desktop
                  часть изменений может быть почти незаметна, поэтому фон и
                  нижняя зона дополнительно отражаются в UI демо.
                </p>
              </Card>
              <Card title="Viewport и безопасные зоны">
                <KeyValue label="Высота" value={viewport.height} />
                <KeyValue label="Stable height" value={viewport.stableHeight} />
                <KeyValue label="Развернуто" value={viewport.expanded} />
                <KeyValue label="Полный экран" value={viewport.fullscreen} />
                <KeyValue label="Активно" value={viewport.active} />
                <KeyValue label="Safe area" value={viewport.safeArea} />
                <KeyValue
                  label="Content safe area"
                  value={viewport.contentSafeArea}
                />
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Запрос fullscreen', '8.0', (app) =>
                        app.requestFullscreen?.(),
                      )
                    }
                  >
                    Полный экран
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Выход из fullscreen', '8.0', (app) =>
                        app.exitFullscreen?.(),
                      )
                    }
                  >
                    Выйти из fullscreen
                  </ActionButton>
                </div>
              </Card>
            </div>
          </Section>

          <Section
            id="native-controls"
            title="Нативные элементы"
            eyebrow="Оболочка Telegram и обратная связь"
          >
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="Нижние кнопки">
                <p className="mb-4 text-sm text-(--tg-hint)">
                  Подключает native main и secondary buttons. Главная кнопка
                  отправляет событие, проверяемое сервером.
                </p>
                <ActionButton onClick={setupBottomButtons}>
                  Подключить нативные кнопки
                </ActionButton>
              </Card>
              <Card title="Попапы и виброотклик">
                <div className="grid gap-2">
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Alert', '6.2', (app) =>
                        app.showAlert?.(
                          'Native Telegram alert из лаборатории.',
                        ),
                      )
                    }
                  >
                    Показать alert
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Confirm', '6.2', (app) =>
                        app.showConfirm?.('Подтвердить native-диалог?', (ok) =>
                          addLog(`confirm: ${asDisplay(ok)}`),
                        ),
                      )
                    }
                  >
                    Показать confirm
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Popup', '6.2', (app) =>
                        app.showPopup?.(
                          {
                            title: 'Лаборатория',
                            message: 'Native popup с кастомными кнопками.',
                            buttons: [{ id: 'ok', type: 'ok' }],
                          },
                          (id) => addLog(`popup закрыт: ${asDisplay(id)}`),
                        ),
                      )
                    }
                  >
                    Показать popup
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Haptic', '6.1', (app) =>
                        app.HapticFeedback?.impactOccurred?.('medium'),
                      )
                    }
                  >
                    Виброотклик
                  </ActionButton>
                </div>
              </Card>
              <Card title="Поведение сессии">
                <div className="grid gap-2">
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Подтверждение закрытия', '6.2', (app) =>
                        {
                          app.enableClosingConfirmation?.();
                          showNotice(
                            'Подтверждение закрытия',
                            'Telegram покажет системное подтверждение при попытке закрыть Mini App.',
                          );
                        },
                      )
                    }
                  >
                    Включить подтверждение закрытия
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction(
                        'Выключить vertical swipes',
                        '7.7',
                        (app) => {
                          app.disableVerticalSwipes?.();
                          showNotice(
                            'Vertical swipes',
                            'Вертикальные свайпы Telegram отключены для этой сессии.',
                          );
                        },
                      )
                    }
                  >
                    Отключить swipes
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction(
                        'Включить vertical swipes',
                        '7.7',
                        (app) => {
                          app.enableVerticalSwipes?.();
                          showNotice(
                            'Vertical swipes',
                            'Вертикальные свайпы Telegram снова включены.',
                          );
                        },
                      )
                    }
                  >
                    Включить swipes
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Скрыть клавиатуру', '9.1', (app) =>
                        app.hideKeyboard?.(),
                      )
                    }
                  >
                    Скрыть клавиатуру
                  </ActionButton>
                </div>
              </Card>
            </div>
          </Section>

          <Section
            id="permissions"
            title="Разрешения"
            eyebrow="Нативные согласия пользователя"
          >
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="Контакт и право писать">
                <div className="grid gap-2">
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Запрос контакта', '6.9', (app) =>
                        app.requestContact?.((...args) =>
                          showPermissionResult('контакт', args),
                        ),
                      )
                    }
                  >
                    Запросить контакт
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Запрос write access', '6.9', (app) =>
                        app.requestWriteAccess?.((...args) =>
                          showPermissionResult('write access', args),
                        ),
                      )
                    }
                  >
                    Запросить write access
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Запрос чата', '9.6', (app) =>
                        {
                          if (!app.requestChat) {
                            showNotice('Запрос чата', 'requestChat недоступен в этом Telegram-клиенте.');
                            return;
                          }

                          app.requestChat(
                            {
                              request_id: 'capability-lab-chat',
                              chat_types: ['users', 'bots', 'groups', 'channels'],
                            },
                            (...args) => showPermissionResult('чат', args),
                          );
                        },
                      )
                    }
                  >
                    Запросить чат
                  </ActionButton>
                </div>
                <p className="mt-3 wrap-break-word text-sm text-(--tg-hint)">
                  {permissionResult}
                </p>
              </Card>
              <Card title="Геолокация и QR">
                <div className="grid gap-2">
                  <ActionButton
                    onClick={initLocationManager}
                  >
                    Инициализировать location
                  </ActionButton>
                  <ActionButton
                    onClick={requestLocation}
                  >
                    Запросить location
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('QR scanner', '6.4', (app) =>
                        app.showScanQrPopup?.(
                          { text: 'Отсканируйте любой QR-код' },
                          (...args) =>
                            showPermissionResult('qr', args),
                        ),
                      )
                    }
                  >
                    Сканировать QR
                  </ActionButton>
                </div>
              </Card>
              <Card title="Буфер обмена и домашний экран">
                <div className="grid gap-2">
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Clipboard', '6.4', (app) =>
                        {
                          if (!app.readTextFromClipboard) {
                            showNotice(
                              'Clipboard',
                              'readTextFromClipboard недоступен: Telegram не выдаёт разрешение, если клиент не поддерживает этот WebApp API.',
                            );
                            return;
                          }

                          app.readTextFromClipboard((...args) =>
                            showPermissionResult('clipboard', args),
                          );
                        },
                      )
                    }
                  >
                    Прочитать clipboard
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Статус home screen', '8.0', (app) =>
                        app.checkHomeScreenStatus?.((...args) =>
                          showPermissionResult('home screen', args),
                        ),
                      )
                    }
                  >
                    Проверить home status
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction(
                        'Добавление на home screen',
                        '8.0',
                        (app) => {
                          app.addToHomeScreen?.();
                          showNotice(
                            'Home screen',
                            'Если клиент поддерживает установку, Telegram покажет системный диалог добавления.',
                          );
                        },
                      )
                    }
                  >
                    Добавить на home screen
                  </ActionButton>
                </div>
              </Card>
            </div>
          </Section>

          <Section
            id="storage"
            title="Хранилища"
            eyebrow="Облако, устройство, защищённое хранилище"
          >
            <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
              <Card title="Редактор storage">
                <label className="grid gap-1 text-sm">
                  Ключ
                  <input
                    className="input"
                    value={storageKey}
                    onChange={(event) => setStorageKey(event.target.value)}
                  />
                </label>
                <label className="mt-3 grid gap-1 text-sm">
                  Значение
                  <input
                    className="input"
                    value={storageValue}
                    onChange={(event) => setStorageValue(event.target.value)}
                  />
                </label>
                <p className="mt-3 wrap-break-word text-sm text-(--tg-hint)">
                  {storageResult}
                </p>
              </Card>
              <div className="grid gap-4 md:grid-cols-3">
                {(
                  ['CloudStorage', 'DeviceStorage', 'SecureStorage'] as const
                ).map((name) => (
                  <Card title={name} key={name}>
                    <StatusPill good={storageReady(webApp?.[name])}>
                      {storageReady(webApp?.[name])
                        ? 'доступно'
                        : 'не поддерживается'}
                    </StatusPill>
                    <p className="my-3 text-sm text-(--tg-hint)">
                      {name === 'CloudStorage'
                        ? 'Синхронизированное Telegram cloud key-value storage.'
                        : name === 'DeviceStorage'
                          ? 'Постоянное локальное хранилище на устройстве.'
                          : 'Защищённое локальное хранилище для чувствительных значений.'}
                    </p>
                    <ActionButton onClick={() => runStorage(name)}>
                      Записать и прочитать
                    </ActionButton>
                  </Card>
                ))}
              </div>
            </div>
          </Section>

          <Section
            id="device-apis"
            title="API устройства"
            eyebrow="Датчики и подсказки о железе"
          >
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="Датчики движения">
                <div className="grid gap-2">
                  <ActionButton
                    onClick={() =>
                      startSensor('accelerometer', webApp?.Accelerometer)
                    }
                  >
                    Запустить accelerometer
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      stopSensor('accelerometer', webApp?.Accelerometer)
                    }
                    disabled={!activeSensors.accelerometer}
                  >
                    Остановить accelerometer
                  </ActionButton>
                  <ActionButton
                    onClick={() => startSensor('gyroscope', webApp?.Gyroscope)}
                  >
                    Запустить gyroscope
                  </ActionButton>
                  <ActionButton
                    onClick={() => stopSensor('gyroscope', webApp?.Gyroscope)}
                    disabled={!activeSensors.gyroscope}
                  >
                    Остановить gyroscope
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      startSensor('orientation', webApp?.DeviceOrientation)
                    }
                  >
                    Запустить orientation
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      stopSensor('orientation', webApp?.DeviceOrientation)
                    }
                    disabled={!activeSensors.orientation}
                  >
                    Остановить orientation
                  </ActionButton>
                </div>
              </Card>
              <Card title="Показания">
                <KeyValue
                  label="Акселерометр"
                  value={sensorSnapshot.accelerometer}
                />
                <KeyValue label="Гироскоп" value={sensorSnapshot.gyroscope} />
                <KeyValue
                  label="Ориентация"
                  value={sensorSnapshot.orientation}
                />
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Блокировка ориентации', '8.0', (app) =>
                        {
                          app.lockOrientation?.();
                          showNotice(
                            'Ориентация',
                            'Запрошена блокировка текущей ориентации экрана.',
                          );
                        },
                      )
                    }
                  >
                    Заблокировать
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction(
                        'Разблокировка ориентации',
                        '8.0',
                        (app) => {
                          app.unlockOrientation?.();
                          showNotice(
                            'Ориентация',
                            'Блокировка ориентации снята.',
                          );
                        },
                      )
                    }
                  >
                    Разблокировать
                  </ActionButton>
                </div>
              </Card>
              <Card title="Профиль Android-устройства">
                <KeyValue label="Профиль" value={userAgentProfile} />
                <p className="mt-3 text-sm text-(--tg-hint)">
                  Telegram Android может добавить в User-Agent версию
                  приложения, модель устройства, версию SDK и performance class.
                </p>
              </Card>
            </div>
          </Section>

          <Section
            id="sharing"
            title="Шаринг"
            eyebrow="Дистрибьюционные поверхности"
          >
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="История и скачивание">
                <div className="grid gap-2">
                  <ActionButton
                    onClick={() =>
                      runNativeAction('shareToStory', '7.8', (app) =>
                        app.shareToStory?.(
                          `${appUrl}/telegram-mini-app-demo-card.svg`,
                          {
                            text: 'Лаборатория Telegram Mini App',
                            widget_link: { url: appUrl, name: 'Открыть демо' },
                          },
                        ),
                      )
                    }
                  >
                    Поделиться в story
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('downloadFile', '8.0', (app) =>
                        app.downloadFile?.(
                          {
                            url: `${appUrl}/telegram-mini-app-demo-report.txt`,
                            file_name:
                              'telegram-mini-app-capability-report.txt',
                          },
                          (...args) =>
                            addLog(
                              `download: ${asDisplay(extractCallbackPayload(args))}`,
                            ),
                        ),
                      )
                    }
                  >
                    Скачать файл
                  </ActionButton>
                </div>
              </Card>
              <Card title="Telegram-ссылки">
                <div className="grid gap-2">
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Открытие ссылки на бота', '6.1', (app) =>
                        app.openTelegramLink?.(botLink),
                      )
                    }
                  >
                    Открыть ссылку на бота
                  </ActionButton>
                  <ActionButton
                    onClick={() =>
                      runNativeAction('Открытие документации', '6.1', (app) =>
                        app.openLink?.(
                          'https://core.telegram.org/bots/webapps',
                          { try_instant_view: true },
                        ),
                      )
                    }
                  >
                    Открыть документацию
                  </ActionButton>
                </div>
              </Card>
            </div>
          </Section>

          <Section
            id="mock-payments"
            title="Mock-платежи"
            eyebrow="Архитектура Stars"
          >
            <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
              <Card title="Mock-пропуск Stars">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-semibold">125</span>
                  <span className="text-sm text-(--tg-hint)">
                    Telegram Stars
                  </span>
                </div>
                <p className="my-4 text-sm text-(--tg-hint)">
                  UI показывает точку передачи в invoice flow. Реальное списание
                  требует Bot API invoice link и настройки BotFather/payment.
                </p>
                <ActionButton
                  onClick={() =>
                    postAudit('mock_stars_checkout', {
                      amount: 125,
                      currency: 'XTR',
                    })
                  }
                >
                  Mock-оплата
                </ActionButton>
              </Card>
              <Card title="Последний server audit">
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap wrap-break-word text-xs leading-5">
                  {asDisplay(auditResult)}
                </pre>
              </Card>
            </div>
          </Section>

          <Section
            id="deploy"
            title="Деплой"
            eyebrow="Готовность Vercel и BotFather"
          >
            <div className="grid gap-4 xl:grid-cols-2">
              <Card title="Vercel">
                <KeyValue label="Health endpoint" value={health} />
              </Card>
              <Card title="Переменные окружения">
                <KeyValue
                  label="BOT_TOKEN"
                  value={health?.botTokenConfigured}
                />
                <KeyValue
                  label="NEXT_PUBLIC_APP_URL"
                  value={health?.appUrlConfigured}
                />
                <KeyValue
                  label="NEXT_PUBLIC_TG_BOT_USERNAME"
                  value={health?.botUsernameConfigured}
                />
              </Card>
            </div>
          </Section>
        </div>
      </div>
    </main>
  );
}

function Section({
  id,
  title,
  eyebrow,
  children,
}: {
  id: string;
  title: string;
  eyebrow: string;
  children: React.ReactNode;
}) {
  return (
    <section className="scroll-mt-4" id={id}>
      <div className="mb-2 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-(--tg-accent)">
            {eyebrow}
          </p>
          <h2 className="text-xl font-semibold tracking-normal">{title}</h2>
        </div>
      </div>
      {children}
    </section>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <article className="border border-(--tg-separator) bg-(--tg-section) p-4">
      <h3 className="mb-3 text-base font-semibold">{title}</h3>
      {children}
    </article>
  );
}

function KeyValue({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="border-t border-(--tg-separator) py-2 first:border-t-0 first:pt-0">
      <dt className="text-xs font-semibold uppercase tracking-widest text-(--tg-hint)">
        {label}
      </dt>
      <dd className="mt-1 wrap-break-word text-sm">
        <pre className="whitespace-pre-wrap font-sans">{asDisplay(value)}</pre>
      </dd>
    </div>
  );
}

function StatusPill({
  good,
  children,
}: {
  good: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
        good
          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
          : 'border-orange-200 bg-orange-50 text-orange-800'
      }`}
    >
      {children}
    </span>
  );
}

function StatusTile({
  label,
  value,
  good,
}: {
  label: string;
  value: string;
  good: boolean;
}) {
  return (
    <div className="border border-(--tg-separator) bg-(--tg-section-alt) px-3 py-2">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-(--tg-hint)">
        {label}
      </p>
      <p
        className={
          good ? 'mt-1 text-sm font-semibold' : 'mt-1 text-sm text-(--tg-hint)'
        }
      >
        {value}
      </p>
    </div>
  );
}

function ActionButton({
  onClick,
  children,
  disabled = false,
}: {
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      className="min-h-10 border border-(--tg-button) bg-(--tg-button) px-3 py-2 text-sm font-semibold text-(--tg-button-text) transition hover:brightness-95 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100 disabled:active:translate-y-0"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

function TelegramLaunchGate({ botLink }: { botLink: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-(--tg-bg) px-4 text-(--tg-text)">
      <section className="w-full max-w-md border border-(--tg-separator) bg-(--tg-section) p-5">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-(--tg-accent)">
          Telegram Mini App
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-normal">
          Откройте приложение внутри Telegram
        </h1>
        <p className="mt-3 text-sm leading-6 text-(--tg-hint)">
          В production это демо требует подписанные Telegram launch data. Так
          сервер может проверить пользователя через BotFather token, а UI
          получает доступ к native Mini Apps API.
        </p>
        <a
          className="mt-5 flex min-h-11 items-center justify-center border border-(--tg-button) bg-(--tg-button) px-4 py-2 text-sm font-semibold text-(--tg-button-text)"
          href={botLink}
        >
          Открыть Telegram-бота
        </a>
      </section>
    </main>
  );
}
