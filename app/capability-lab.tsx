"use client";

import {
  init as initTelegramSdk,
  retrieveAndroidDeviceDataFrom,
  retrieveLaunchParams,
  retrieveRawInitData,
} from "@telegram-apps/sdk-react";
import { useCallback, useEffect, useMemo, useState } from "react";

type UnknownRecord = Record<string, unknown>;
type NativeCallback = (...args: unknown[]) => void;

type BottomButton = {
  show?: () => void;
  hide?: () => void;
  enable?: () => void;
  disable?: () => void;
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

const fallbackTheme = {
  bg_color: "#f7f7f2",
  text_color: "#17201a",
  hint_color: "#6b7280",
  link_color: "#0f8b8d",
  button_color: "#0f8b8d",
  button_text_color: "#ffffff",
  secondary_bg_color: "#e9ede7",
  section_bg_color: "#ffffff",
  section_separator_color: "#d6ded3",
  accent_text_color: "#bf5b21",
  destructive_text_color: "#c2410c",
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
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asDisplay(value: unknown) {
  if (value === null || value === undefined || value === "") {
    return "not available";
  }

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (typeof value === "boolean") {
    return value ? "yes" : "no";
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function getThemeValue(theme: UnknownRecord, key: keyof typeof fallbackTheme) {
  return typeof theme[key] === "string"
    ? theme[key]
    : fallbackTheme[key];
}

function feature(value: unknown) {
  return Boolean(value);
}

function supportsTelegramVersion(app: TelegramWebApp | null, version: string) {
  return Boolean(app?.isVersionAtLeast?.(version));
}

function getUserAgentProfile() {
  if (typeof navigator === "undefined") {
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
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }

  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  return "";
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
      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener("error", () => reject(), { once: true });
    });
  }

  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");

    script.src = "https://telegram.org/js/telegram-web-app.js";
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
    height: typeof app.viewportHeight === "number" ? app.viewportHeight : null,
    stableHeight:
      typeof app.viewportStableHeight === "number"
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
    return "done";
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

  if (typeof fn !== "function") {
    throw new Error(`${String(method)} is not available`);
  }

  return new Promise<unknown>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`${String(method)} callback timed out`));
    }, 5000);

    const callback: NativeCallback = (...callbackArgs) => {
      window.clearTimeout(timer);
      const [first, second] = callbackArgs;

      if (typeof first === "string" && first) {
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
  const [sdkStatus, setSdkStatus] = useState("not initialized");
  const [rawInitData, setRawInitData] = useState("");
  const [launchParams, setLaunchParams] = useState<UnknownRecord>({});
  const [theme, setTheme] = useState<UnknownRecord>(fallbackTheme);
  const [viewport, setViewport] = useState<ViewportSnapshot>(emptyViewport);
  const [verification, setVerification] =
    useState<VerificationResponse | null>(null);
  const [health, setHealth] = useState<UnknownRecord | null>(null);
  const [telegramReady, setTelegramReady] = useState(false);
  const [auditResult, setAuditResult] = useState<UnknownRecord | null>(null);
  const [eventLog, setEventLog] = useState<string[]>([]);
  const [storageKey, setStorageKey] = useState("capability-lab-note");
  const [storageValue, setStorageValue] = useState("Hello from Telegram API");
  const [storageResult, setStorageResult] = useState("No storage call yet.");
  const [permissionResult, setPermissionResult] = useState("No request yet.");
  const [sensorSnapshot, setSensorSnapshot] = useState<SensorSnapshot>({
    accelerometer: "not started",
    gyroscope: "not started",
    orientation: "not started",
  });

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
    typeof webApp?.initDataUnsafe?.start_param === "string"
      ? webApp.initDataUnsafe.start_param
      : typeof launchParams.tgWebAppStartParam === "string"
        ? launchParams.tgWebAppStartParam
        : null;

  const addLog = useCallback((message: string) => {
    const time = new Intl.DateTimeFormat("en", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date());

    setEventLog((current) => [`${time} ${message}`, ...current].slice(0, 10));
  }, []);

  const postAudit = useCallback(
    async (action: string, payload?: unknown) => {
      if (!rawInitData) {
        addLog(`${action}: local fallback, no initData to verify`);
        setAuditResult({
          ok: false,
          action,
          reason: "No Telegram initData is available outside Telegram.",
        });
        return;
      }

      const response = await fetch("/api/tma/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData: rawInitData, action, payload }),
      });
      const data = (await response.json()) as UnknownRecord;

      setAuditResult(data);
      addLog(`${action}: server audit ${response.ok ? "accepted" : "rejected"}`);
    },
    [addLog, rawInitData],
  );

  useEffect(() => {
    let cleanupSdk: VoidFunction | undefined;
    let disposed = false;
    const cleanupNativeListeners: VoidFunction[] = [];

    async function initializeTelegram() {
      try {
        await loadTelegramWebAppScript();
      } catch {
        addLog("Telegram WebApp script unavailable; browser fallback is active");
      }

      if (disposed) {
        return;
      }

      const app = window.Telegram?.WebApp ?? null;
      let nextSdkStatus = "SDK initialized";

      try {
        cleanupSdk = initTelegramSdk({ acceptCustomStyles: true });
      } catch (error) {
        nextSdkStatus =
          error instanceof Error ? `SDK fallback: ${error.message}` : "SDK fallback";
      }

      let nextLaunchParams: UnknownRecord = {};

      try {
        nextLaunchParams = retrieveLaunchParams(true) as unknown as UnknownRecord;
      } catch {
        nextLaunchParams = {};
      }

      let initData = "";
      try {
        initData = retrieveRawInitData() ?? "";
      } catch {
        initData = app?.initData ?? "";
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

      if (supportsTelegramVersion(app, "6.1") && app?.setHeaderColor) {
        app.setHeaderColor(getThemeValue(app.themeParams ?? {}, "section_bg_color"));
      }
      if (supportsTelegramVersion(app, "6.1") && app?.setBackgroundColor) {
        app.setBackgroundColor(getThemeValue(app.themeParams ?? {}, "bg_color"));
      }
      if (supportsTelegramVersion(app, "7.10") && app?.setBottomBarColor) {
        app.setBottomBarColor(
          getThemeValue(app.themeParams ?? {}, "secondary_bg_color"),
        );
      }

      const updateTheme = () => {
        setTheme({ ...fallbackTheme, ...(app?.themeParams ?? {}) });
        addLog("themeChanged");
      };
      const updateViewport = () => {
        setViewport(snapshotViewport(app));
        addLog("viewport/safe-area changed");
      };
      const fullscreenFailed: NativeCallback = (payload) => {
        addLog(`fullscreenFailed: ${asDisplay(payload)}`);
      };
      const backClicked = () => {
        addLog("BackButton clicked");
        if (window.history.length > 1) {
          window.history.back();
          return;
        }

        postAudit("back_button");
      };
      const settingsClicked = () => {
        addLog("SettingsButton clicked");
        postAudit("settings_button");
      };

      app?.onEvent?.("themeChanged", updateTheme);
      app?.onEvent?.("viewportChanged", updateViewport);
      app?.onEvent?.("safeAreaChanged", updateViewport);
      app?.onEvent?.("contentSafeAreaChanged", updateViewport);
      app?.onEvent?.("fullscreenChanged", updateViewport);
      app?.onEvent?.("fullscreenFailed", fullscreenFailed);
      cleanupNativeListeners.push(() => {
        app?.offEvent?.("themeChanged", updateTheme);
        app?.offEvent?.("viewportChanged", updateViewport);
        app?.offEvent?.("safeAreaChanged", updateViewport);
        app?.offEvent?.("contentSafeAreaChanged", updateViewport);
        app?.offEvent?.("fullscreenChanged", updateViewport);
        app?.offEvent?.("fullscreenFailed", fullscreenFailed);
      });

      if (supportsTelegramVersion(app, "6.1")) {
        app?.BackButton?.onClick?.(backClicked);
        app?.BackButton?.show?.();
      }
      if (supportsTelegramVersion(app, "7.0")) {
        app?.SettingsButton?.onClick?.(settingsClicked);
        app?.SettingsButton?.show?.();
      }
      cleanupNativeListeners.push(() => {
        if (supportsTelegramVersion(app, "6.1")) {
          app?.BackButton?.offClick?.(backClicked);
          app?.BackButton?.hide?.();
        }
        if (supportsTelegramVersion(app, "7.0")) {
          app?.SettingsButton?.offClick?.(settingsClicked);
          app?.SettingsButton?.hide?.();
        }
      });

      if (initData) {
        fetch("/api/tma/verify", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ initData }),
        })
          .then((response) => response.json())
          .then((data: VerificationResponse) => setVerification(data))
          .catch(() =>
            setVerification({
              ok: false,
              code: "network_error",
              message: "Verification endpoint failed.",
            }),
          );
      } else {
        window.setTimeout(() => {
          setVerification({
            ok: false,
            code: "init_data_missing",
            message: "Open inside Telegram to receive signed initData.",
          });
        }, 0);
      }

    }

    fetch("/api/tma/health")
      .then((response) => response.json())
      .then((data: UnknownRecord) => setHealth(data))
      .catch(() => setHealth({ ok: false, error: "health endpoint failed" }));

    initializeTelegram();

    return () => {
      disposed = true;
      cleanupNativeListeners.forEach((cleanup) => cleanup());
      cleanupSdk?.();
    };
  }, [addLog, postAudit]);

  useEffect(() => {
    const root = document.documentElement;
    const nextTheme = { ...fallbackTheme, ...theme };

    root.style.setProperty("--tg-bg", getThemeValue(nextTheme, "bg_color"));
    root.style.setProperty("--tg-text", getThemeValue(nextTheme, "text_color"));
    root.style.setProperty("--tg-hint", getThemeValue(nextTheme, "hint_color"));
    root.style.setProperty("--tg-link", getThemeValue(nextTheme, "link_color"));
    root.style.setProperty(
      "--tg-button",
      getThemeValue(nextTheme, "button_color"),
    );
    root.style.setProperty(
      "--tg-button-text",
      getThemeValue(nextTheme, "button_text_color"),
    );
    root.style.setProperty(
      "--tg-section",
      getThemeValue(nextTheme, "section_bg_color"),
    );
    root.style.setProperty(
      "--tg-section-alt",
      getThemeValue(nextTheme, "secondary_bg_color"),
    );
    root.style.setProperty(
      "--tg-separator",
      getThemeValue(nextTheme, "section_separator_color"),
    );
    root.style.setProperty(
      "--tg-accent",
      getThemeValue(nextTheme, "accent_text_color"),
    );
  }, [theme]);

  const capabilityRows = [
    ["Telegram WebApp", feature(webApp), webApp?.version ?? "browser fallback"],
    ["Signed initData", feature(rawInitData), rawInitData ? "present" : "missing"],
    [
      "Server validation",
      verification?.ok === true,
      verification?.ok ? "trusted" : verification?.message,
    ],
    ["CloudStorage", feature(webApp?.CloudStorage), "Bot API 6.9+"],
    ["DeviceStorage", feature(webApp?.DeviceStorage), "Bot API 9.0+"],
    ["SecureStorage", feature(webApp?.SecureStorage), "Bot API 9.0+"],
    ["Fullscreen", feature(webApp?.requestFullscreen), "Bot API 8.0+"],
    ["LocationManager", feature(webApp?.LocationManager), "Bot API 8.0+"],
    ["Motion sensors", feature(webApp?.Accelerometer), "Bot API 8.0+"],
    ["requestChat", feature(webApp?.requestChat), "Bot API 9.6+"],
  ] as const;

  function runNativeAction(
    label: string,
    minVersionOrAction: string | ((app: TelegramWebApp) => void),
    maybeAction?: (app: TelegramWebApp) => void,
  ) {
    if (!webApp) {
      addLog(`${label}: unavailable outside Telegram`);
      return;
    }

    const minVersion =
      typeof minVersionOrAction === "string" ? minVersionOrAction : null;
    const action =
      typeof minVersionOrAction === "function"
        ? minVersionOrAction
        : maybeAction;

    if (!action) {
      addLog(`${label}: action is not configured`);
      return;
    }

    if (minVersion && !supportsTelegramVersion(webApp, minVersion)) {
      addLog(`${label}: requires Telegram Mini Apps ${minVersion}+`);
      return;
    }

    try {
      action(webApp);
      addLog(`${label}: invoked`);
    } catch (error) {
      addLog(`${label}: ${error instanceof Error ? error.message : "failed"}`);
    }
  }

  async function runStorage(storageName: "CloudStorage" | "DeviceStorage" | "SecureStorage") {
    try {
      const storage = webApp?.[storageName];
      await callStorage(storage, "setItem", [storageKey, storageValue]);
      const value = await callStorage(storage, "getItem", [storageKey]);
      setStorageResult(`${storageName}: ${storageKey} = ${asDisplay(value)}`);
      addLog(`${storageName} set/get completed`);
    } catch (error) {
      setStorageResult(
        `${storageName}: ${error instanceof Error ? error.message : "failed"}`,
      );
    }
  }

  function setupBottomButtons() {
    runNativeAction("Bottom buttons", "6.1", (app) => {
      const mainHandler = () => {
        app.HapticFeedback?.notificationOccurred?.("success");
        postAudit("main_button_clicked", { source: "native bottom bar" });
      };
      const secondaryHandler = () => {
        app.HapticFeedback?.impactOccurred?.("light");
        app.showAlert?.("Secondary native button clicked.");
      };

      app.MainButton?.setParams?.({
        text: "Verify on server",
        color: getThemeValue(theme, "button_color"),
        text_color: getThemeValue(theme, "button_text_color"),
        is_active: true,
        is_visible: true,
        has_shine_effect: true,
      });
      app.MainButton?.setText?.("Verify on server");
      app.MainButton?.enable?.();
      app.MainButton?.show?.();
      app.MainButton?.onClick?.(mainHandler);

      if (supportsTelegramVersion(app, "7.10")) {
        app.SecondaryButton?.setParams?.({
          text: "Native alert",
          position: "left",
          is_active: true,
          is_visible: true,
        });
        app.SecondaryButton?.setText?.("Native alert");
        app.SecondaryButton?.enable?.();
        app.SecondaryButton?.show?.();
        app.SecondaryButton?.onClick?.(secondaryHandler);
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
        : "not available",
    }));
  }

  function startSensor(name: keyof SensorSnapshot, sensor?: NativeSensor) {
    if (!sensor?.start) {
      setSensorSnapshot((current) => ({
        ...current,
        [name]: "not supported by this client",
      }));
      return;
    }

    sensor.start({ refresh_rate: 500 }, (...args) => {
      addLog(`${name} started: ${asDisplay(extractCallbackPayload(args))}`);
    });
    window.setTimeout(() => updateSensor(name, sensor), 700);
  }

  const botLink = process.env.NEXT_PUBLIC_TG_BOT_USERNAME
    ? `https://t.me/${process.env.NEXT_PUBLIC_TG_BOT_USERNAME}`
    : "https://t.me/BotFather";
  const shouldRequireTelegram =
    process.env.NODE_ENV === "production" && telegramReady && !rawInitData;

  if (shouldRequireTelegram) {
    return <TelegramLaunchGate botLink={botLink} />;
  }

  return (
    <main className="min-h-screen bg-[var(--tg-bg)] text-[var(--tg-text)]">
      <section className="border-b border-[var(--tg-separator)] bg-[var(--tg-section)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--tg-accent)]">
                Telegram Mini App SDK Capability Lab
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-normal sm:text-4xl">
                Native Telegram APIs, wired into a Next 16 app
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--tg-hint)] sm:text-base">
                A compact technical demo for identity, trusted server validation,
                viewport/theme adaptation, native controls, permissions, storage,
                sensors, sharing, and a mock Stars payment boundary.
              </p>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-3 lg:min-w-[30rem]">
              <StatusTile label="Environment" value={isTelegram ? "Telegram" : "Browser"} good={isTelegram} />
              <StatusTile label="SDK" value={sdkStatus} good={sdkStatus === "SDK initialized"} />
              <StatusTile label="Server" value={verification?.ok ? "trusted" : "untrusted"} good={verification?.ok === true} />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 sm:px-6 lg:grid-cols-[18rem_1fr] lg:px-8">
        <aside className="h-fit border border-[var(--tg-separator)] bg-[var(--tg-section)] p-3">
          <nav className="grid gap-1 text-sm">
            {[
              "Identity",
              "Theme & Viewport",
              "Native Controls",
              "Permissions",
              "Storage",
              "Device APIs",
              "Sharing",
              "Mock Payments",
              "Deploy",
            ].map((item) => (
              <a
                className="rounded-md px-3 py-2 text-[var(--tg-text)] hover:bg-[var(--tg-section-alt)]"
                href={`#${item.toLowerCase().replaceAll(" ", "-").replace("&", "and")}`}
                key={item}
              >
                {item}
              </a>
            ))}
          </nav>
          <div className="mt-4 border-t border-[var(--tg-separator)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--tg-hint)]">
              Event log
            </p>
            <div className="mt-2 grid gap-2 text-xs text-[var(--tg-hint)]">
              {eventLog.length ? (
                eventLog.map((entry) => (
                  <p className="break-words" key={entry}>
                    {entry}
                  </p>
                ))
              ) : (
                <p>No native events yet.</p>
              )}
            </div>
          </div>
        </aside>

        <div className="grid gap-4">
          <Section id="identity" title="Identity" eyebrow="Trusted launch context">
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="Client claims">
                <KeyValue label="User" value={user} />
                <KeyValue label="Chat" value={chat} />
                <KeyValue label="Start param" value={startParam} />
                <KeyValue label="Platform" value={webApp?.platform ?? launchParams.tgWebAppPlatform} />
                <KeyValue label="Version" value={webApp?.version ?? launchParams.tgWebAppVersion} />
                <KeyValue label="Premium" value={user?.is_premium} />
                <KeyValue label="Allows PM" value={user?.allows_write_to_pm} />
              </Card>
              <Card title="Server verification">
                <StatusPill good={verification?.ok === true}>
                  {verification?.ok ? "initData verified" : "not verified"}
                </StatusPill>
                <KeyValue label="Auth date" value={verification?.ok ? verification.authDate : null} />
                <KeyValue label="Expires at" value={verification?.ok ? verification.expiresAt : null} />
                <KeyValue label="Failure" value={!verification?.ok ? verification?.message : null} />
                <ActionButton onClick={() => postAudit("identity_panel_opened", { startParam })}>
                  Audit this panel
                </ActionButton>
              </Card>
              <Card title="Feature matrix">
                <div className="grid gap-2">
                  {capabilityRows.map(([label, ok, detail]) => (
                    <div className="flex items-center justify-between gap-3 text-sm" key={label}>
                      <span>{label}</span>
                      <span className={ok ? "text-emerald-700" : "text-[var(--tg-hint)]"}>
                        {ok ? "available" : asDisplay(detail)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </Section>

          <Section id="theme-and-viewport" title="Theme & Viewport" eyebrow="Telegram-aware rendering">
            <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
              <Card title="Live theme params">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {Object.entries({ ...fallbackTheme, ...theme }).map(([key, value]) => (
                    <div className="border border-[var(--tg-separator)] p-2" key={key}>
                      <div
                        className="mb-2 h-8 border border-[var(--tg-separator)]"
                        style={{
                          background:
                            typeof value === "string" && value.startsWith("#")
                              ? value
                              : "transparent",
                        }}
                      />
                      <p className="break-words text-xs text-[var(--tg-hint)]">{key}</p>
                      <p className="break-words text-xs">{asDisplay(value)}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <ActionButton onClick={() => runNativeAction("Header color", "6.1", (app) => app.setHeaderColor?.(getThemeValue(theme, "section_bg_color")))}>
                    Header color
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Background color", "6.1", (app) => app.setBackgroundColor?.(getThemeValue(theme, "bg_color")))}>
                    Background color
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Bottom bar color", "7.10", (app) => app.setBottomBarColor?.(getThemeValue(theme, "secondary_bg_color")))}>
                    Bottom bar color
                  </ActionButton>
                </div>
              </Card>
              <Card title="Viewport and safe areas">
                <KeyValue label="Height" value={viewport.height} />
                <KeyValue label="Stable height" value={viewport.stableHeight} />
                <KeyValue label="Expanded" value={viewport.expanded} />
                <KeyValue label="Fullscreen" value={viewport.fullscreen} />
                <KeyValue label="Active" value={viewport.active} />
                <KeyValue label="Safe area" value={viewport.safeArea} />
                <KeyValue label="Content safe area" value={viewport.contentSafeArea} />
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <ActionButton onClick={() => runNativeAction("Request fullscreen", "8.0", (app) => app.requestFullscreen?.())}>
                    Fullscreen
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Exit fullscreen", "8.0", (app) => app.exitFullscreen?.())}>
                    Exit fullscreen
                  </ActionButton>
                </div>
              </Card>
            </div>
          </Section>

          <Section id="native-controls" title="Native Controls" eyebrow="Telegram chrome and feedback">
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="Bottom buttons">
                <p className="mb-4 text-sm text-[var(--tg-hint)]">
                  Mounts native main and secondary buttons. The main button sends
                  a server-audited event.
                </p>
                <ActionButton onClick={setupBottomButtons}>Mount native buttons</ActionButton>
              </Card>
              <Card title="Popups and haptics">
                <div className="grid gap-2">
                  <ActionButton onClick={() => runNativeAction("Alert", "6.2", (app) => app.showAlert?.("Native Telegram alert from Capability Lab."))}>
                    Alert
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Confirm", "6.2", (app) => app.showConfirm?.("Confirm native dialog?", (ok) => addLog(`confirm: ${asDisplay(ok)}`)))}>
                    Confirm
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Popup", "6.2", (app) => app.showPopup?.({ title: "Capability Lab", message: "Native popup with custom buttons.", buttons: [{ id: "ok", type: "ok" }] }, (id) => addLog(`popup closed: ${asDisplay(id)}`)))}>
                    Popup
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Haptic", "6.1", (app) => app.HapticFeedback?.impactOccurred?.("medium"))}>
                    Impact haptic
                  </ActionButton>
                </div>
              </Card>
              <Card title="Session behavior">
                <div className="grid gap-2">
                  <ActionButton onClick={() => runNativeAction("Closing confirmation", "6.2", (app) => app.enableClosingConfirmation?.())}>
                    Enable close confirm
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Vertical swipes off", "7.7", (app) => app.disableVerticalSwipes?.())}>
                    Disable swipes
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Vertical swipes on", "7.7", (app) => app.enableVerticalSwipes?.())}>
                    Enable swipes
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Hide keyboard", "9.1", (app) => app.hideKeyboard?.())}>
                    Hide keyboard
                  </ActionButton>
                </div>
              </Card>
            </div>
          </Section>

          <Section id="permissions" title="Permissions" eyebrow="Native user consent">
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="Contact and write access">
                <div className="grid gap-2">
                  <ActionButton onClick={() => runNativeAction("requestContact", "6.9", (app) => app.requestContact?.((...args) => setPermissionResult(`contact: ${asDisplay(extractCallbackPayload(args))}`)))}>
                    Request contact
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("requestWriteAccess", "6.9", (app) => app.requestWriteAccess?.((...args) => setPermissionResult(`write access: ${asDisplay(extractCallbackPayload(args))}`)))}>
                    Request write access
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("requestChat", "9.6", (app) => app.requestChat?.({ request_id: "capability-lab-chat" }, (...args) => setPermissionResult(`chat: ${asDisplay(extractCallbackPayload(args))}`)))}>
                    Request chat
                  </ActionButton>
                </div>
                <p className="mt-3 break-words text-sm text-[var(--tg-hint)]">{permissionResult}</p>
              </Card>
              <Card title="Location and QR">
                <div className="grid gap-2">
                  <ActionButton onClick={() => runNativeAction("Location init", "8.0", (app) => app.LocationManager?.init?.((...args) => setPermissionResult(`location init: ${asDisplay(extractCallbackPayload(args))}`)))}>
                    Init location
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Location request", "8.0", (app) => app.LocationManager?.requestLocation?.((...args) => setPermissionResult(`location: ${asDisplay(extractCallbackPayload(args))}`)))}>
                    Request location
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("QR scanner", "6.4", (app) => app.showScanQrPopup?.({ text: "Scan any QR code" }, (...args) => setPermissionResult(`qr: ${asDisplay(extractCallbackPayload(args))}`)))}>
                    Scan QR
                  </ActionButton>
                </div>
              </Card>
              <Card title="Clipboard and home screen">
                <div className="grid gap-2">
                  <ActionButton onClick={() => runNativeAction("Clipboard", "6.4", (app) => app.readTextFromClipboard?.((...args) => setPermissionResult(`clipboard: ${asDisplay(extractCallbackPayload(args))}`)))}>
                    Read clipboard
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Home screen status", "8.0", (app) => app.checkHomeScreenStatus?.((...args) => setPermissionResult(`home screen: ${asDisplay(extractCallbackPayload(args))}`)))}>
                    Check home status
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Add to home screen", "8.0", (app) => app.addToHomeScreen?.())}>
                    Add to home
                  </ActionButton>
                </div>
              </Card>
            </div>
          </Section>

          <Section id="storage" title="Storage" eyebrow="Cloud, device, secure">
            <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
              <Card title="Storage editor">
                <label className="grid gap-1 text-sm">
                  Key
                  <input className="input" value={storageKey} onChange={(event) => setStorageKey(event.target.value)} />
                </label>
                <label className="mt-3 grid gap-1 text-sm">
                  Value
                  <input className="input" value={storageValue} onChange={(event) => setStorageValue(event.target.value)} />
                </label>
                <p className="mt-3 break-words text-sm text-[var(--tg-hint)]">{storageResult}</p>
              </Card>
              <div className="grid gap-4 md:grid-cols-3">
                {(["CloudStorage", "DeviceStorage", "SecureStorage"] as const).map((name) => (
                  <Card title={name} key={name}>
                    <StatusPill good={feature(webApp?.[name])}>
                      {feature(webApp?.[name]) ? "available" : "not supported"}
                    </StatusPill>
                    <p className="my-3 text-sm text-[var(--tg-hint)]">
                      {name === "CloudStorage"
                        ? "Synced Telegram cloud key-value storage."
                        : name === "DeviceStorage"
                          ? "Persistent local device storage."
                          : "Secure local storage for sensitive values."}
                    </p>
                    <ActionButton onClick={() => runStorage(name)}>Set and read</ActionButton>
                  </Card>
                ))}
              </div>
            </div>
          </Section>

          <Section id="device-apis" title="Device APIs" eyebrow="Sensors and hardware hints">
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="Motion sensors">
                <div className="grid gap-2">
                  <ActionButton onClick={() => startSensor("accelerometer", webApp?.Accelerometer)}>
                    Start accelerometer
                  </ActionButton>
                  <ActionButton onClick={() => startSensor("gyroscope", webApp?.Gyroscope)}>
                    Start gyroscope
                  </ActionButton>
                  <ActionButton onClick={() => startSensor("orientation", webApp?.DeviceOrientation)}>
                    Start orientation
                  </ActionButton>
                </div>
              </Card>
              <Card title="Readings">
                <KeyValue label="Accelerometer" value={sensorSnapshot.accelerometer} />
                <KeyValue label="Gyroscope" value={sensorSnapshot.gyroscope} />
                <KeyValue label="Orientation" value={sensorSnapshot.orientation} />
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <ActionButton onClick={() => runNativeAction("Lock orientation", "8.0", (app) => app.lockOrientation?.())}>
                    Lock
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("Unlock orientation", "8.0", (app) => app.unlockOrientation?.())}>
                    Unlock
                  </ActionButton>
                </div>
              </Card>
              <Card title="Android hardware profile">
                <KeyValue label="Profile" value={userAgentProfile} />
                <p className="mt-3 text-sm text-[var(--tg-hint)]">
                  Telegram Android may append app version, model, SDK version,
                  and performance class to the User-Agent.
                </p>
              </Card>
            </div>
          </Section>

          <Section id="sharing" title="Sharing" eyebrow="Distribution surfaces">
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="Story and download">
                <div className="grid gap-2">
                  <ActionButton onClick={() => runNativeAction("shareToStory", "7.8", (app) => app.shareToStory?.(`${appUrl}/telegram-mini-app-demo-card.svg`, { text: "Telegram Mini App Capability Lab", widget_link: { url: appUrl, name: "Open demo" } }))}>
                    Share to story
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("downloadFile", "8.0", (app) => app.downloadFile?.({ url: `${appUrl}/telegram-mini-app-demo-report.txt`, file_name: "telegram-mini-app-capability-report.txt" }, (...args) => addLog(`download: ${asDisplay(extractCallbackPayload(args))}`)))}>
                    Download file
                  </ActionButton>
                </div>
              </Card>
              <Card title="Prepared messages">
                <p className="mb-3 text-sm text-[var(--tg-hint)]">
                  Real shareMessage requires a prepared inline message from Bot
                  API. This demo keeps the client boundary ready without sending
                  fake media.
                </p>
                <ActionButton onClick={() => postAudit("share_message_mock", { requires: "PreparedInlineMessage" })}>
                  Mock shareMessage audit
                </ActionButton>
              </Card>
              <Card title="Telegram links">
                <div className="grid gap-2">
                  <ActionButton onClick={() => runNativeAction("openTelegramLink", "6.1", (app) => app.openTelegramLink?.(botLink))}>
                    Open bot link
                  </ActionButton>
                  <ActionButton onClick={() => runNativeAction("openLink", "6.1", (app) => app.openLink?.("https://core.telegram.org/bots/webapps", { try_instant_view: true }))}>
                    Open docs
                  </ActionButton>
                </div>
              </Card>
            </div>
          </Section>

          <Section id="mock-payments" title="Mock Payments" eyebrow="Stars architecture boundary">
            <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
              <Card title="Stars pass mock">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-semibold">125</span>
                  <span className="text-sm text-[var(--tg-hint)]">Telegram Stars</span>
                </div>
                <p className="my-4 text-sm text-[var(--tg-hint)]">
                  The UI demonstrates the invoice handoff point. Real charging
                  needs a Bot API invoice link and BotFather/payment setup.
                </p>
                <ActionButton onClick={() => postAudit("mock_stars_checkout", { amount: 125, currency: "XTR" })}>
                  Mock checkout
                </ActionButton>
              </Card>
              <Card title="Last server audit">
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs leading-5">
                  {asDisplay(auditResult)}
                </pre>
              </Card>
            </div>
          </Section>

          <Section id="deploy" title="Deploy" eyebrow="Vercel and BotFather readiness">
            <div className="grid gap-4 xl:grid-cols-3">
              <Card title="Vercel">
                <KeyValue label="Health" value={health} />
                <p className="mt-3 text-sm text-[var(--tg-hint)]">
                  Vercel is a good free host here because Telegram needs HTTPS
                  and Next Route Handlers can validate initData server-side.
                </p>
              </Card>
              <Card title="Environment variables">
                <KeyValue label="BOT_TOKEN" value={health?.botTokenConfigured} />
                <KeyValue label="NEXT_PUBLIC_APP_URL" value={health?.appUrlConfigured} />
                <KeyValue label="NEXT_PUBLIC_TG_BOT_USERNAME" value={health?.botUsernameConfigured} />
              </Card>
              <Card title="BotFather checklist">
                <ul className="grid gap-2 text-sm text-[var(--tg-hint)]">
                  <li>Configure Mini App URL with the Vercel HTTPS URL.</li>
                  <li>Set Main Mini App/profile entry where available.</li>
                  <li>Match loading screen colors and icon to this theme.</li>
                  <li>Use Telegram test environment for attachment-menu experiments.</li>
                </ul>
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
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--tg-accent)]">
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
    <article className="border border-[var(--tg-separator)] bg-[var(--tg-section)] p-4">
      <h3 className="mb-3 text-base font-semibold">{title}</h3>
      {children}
    </article>
  );
}

function KeyValue({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="border-t border-[var(--tg-separator)] py-2 first:border-t-0 first:pt-0">
      <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--tg-hint)]">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm">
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
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-orange-200 bg-orange-50 text-orange-800"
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
    <div className="border border-[var(--tg-separator)] bg-[var(--tg-section-alt)] px-3 py-2">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--tg-hint)]">
        {label}
      </p>
      <p className={good ? "mt-1 text-sm font-semibold" : "mt-1 text-sm text-[var(--tg-hint)]"}>
        {value}
      </p>
    </div>
  );
}

function ActionButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      className="min-h-10 border border-[var(--tg-button)] bg-[var(--tg-button)] px-3 py-2 text-sm font-semibold text-[var(--tg-button-text)] transition hover:brightness-95 active:translate-y-px"
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

function TelegramLaunchGate({ botLink }: { botLink: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--tg-bg)] px-4 text-[var(--tg-text)]">
      <section className="w-full max-w-md border border-[var(--tg-separator)] bg-[var(--tg-section)] p-5">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--tg-accent)]">
          Telegram Mini App
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-normal">
          Откройте приложение внутри Telegram
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--tg-hint)]">
          В production это демо требует подписанные Telegram launch data. Так
          сервер может проверить пользователя через BotFather token, а UI
          получает доступ к native Mini Apps API.
        </p>
        <a
          className="mt-5 flex min-h-11 items-center justify-center border border-[var(--tg-button)] bg-[var(--tg-button)] px-4 py-2 text-sm font-semibold text-[var(--tg-button-text)]"
          href={botLink}
        >
          Открыть Telegram-бота
        </a>
      </section>
    </main>
  );
}
