export type PwaApplyUpdateFn = (reloadPage?: boolean) => Promise<void>;

export type PwaUpdateCheckStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'up_to_date'
  | 'offline'
  | 'unavailable'
  | 'error';

export interface PwaUpdateSnapshot {
  hasPendingUpdate: boolean;
  promptVisible: boolean;
  checkStatus: PwaUpdateCheckStatus;
  checkMessage: string | null;
  lastCheckedAt: string | null;
}

export interface PostUpdateNoticeState {
  show: boolean;
  previousVersion: string | null;
}

export const LAST_SEEN_VERSION_STORAGE_KEY = 'esprawozdania_last_seen_app_version';
export const PENDING_POST_UPDATE_RELOAD_KEY = 'esprawozdania_pending_post_update_reload';

const INSTALLING_TIMEOUT_MS = 8000;

let hasPendingUpdate = false;
let promptDismissed = false;
let applyUpdateHandler: PwaApplyUpdateFn | null = null;
let swRegistration: ServiceWorkerRegistration | null = null;
let checkStatus: PwaUpdateCheckStatus = 'idle';
let checkMessage: string | null = null;
let lastCheckedAt: string | null = null;
let inFlightCheckPromise: Promise<PwaUpdateCheckStatus> | null = null;

const updateListeners = new Set<(available: boolean) => void>();
const stateListeners = new Set<(snapshot: PwaUpdateSnapshot) => void>();

function isPromptVisible(): boolean {
  return hasPendingUpdate && !promptDismissed;
}

export function getPwaUpdateSnapshot(): PwaUpdateSnapshot {
  return {
    hasPendingUpdate,
    promptVisible: isPromptVisible(),
    checkStatus,
    checkMessage,
    lastCheckedAt,
  };
}

function emitState(prevPromptVisible: boolean): void {
  const nextPromptVisible = isPromptVisible();
  if (prevPromptVisible !== nextPromptVisible) {
    for (const listener of updateListeners) {
      listener(nextPromptVisible);
    }
  }
  const snapshot = getPwaUpdateSnapshot();
  for (const listener of stateListeners) {
    listener(snapshot);
  }
}

export function setPwaRegistration(
  registration: ServiceWorkerRegistration | null | undefined,
  applyFn?: PwaApplyUpdateFn
): void {
  const prevPromptVisible = isPromptVisible();
  swRegistration = registration ?? null;
  if (applyFn && !applyUpdateHandler) {
    applyUpdateHandler = applyFn;
  }
  if (swRegistration?.waiting) {
    hasPendingUpdate = true;
    if (checkStatus === 'idle') {
      checkStatus = 'available';
      checkMessage = 'Nowa wersja programu jest gotowa do instalacji.';
    }
  }
  emitState(prevPromptVisible);
}

export function notifyPwaNeedRefresh(applyFn: PwaApplyUpdateFn): void {
  const prevPromptVisible = isPromptVisible();
  applyUpdateHandler = applyFn;
  hasPendingUpdate = true;
  promptDismissed = false;
  checkStatus = 'available';
  checkMessage = 'Dostępna jest nowa wersja aplikacji gotowa do instalacji.';
  lastCheckedAt = new Date().toISOString();
  if (!prevPromptVisible) {
    emitState(prevPromptVisible);
  } else {
    for (const listener of updateListeners) {
      listener(true);
    }
    const snapshot = getPwaUpdateSnapshot();
    for (const listener of stateListeners) {
      listener(snapshot);
    }
  }
}

export function dismissPwaUpdatePrompt(): void {
  const prevPromptVisible = isPromptVisible();
  promptDismissed = true;
  if (prevPromptVisible) {
    emitState(prevPromptVisible);
  } else {
    const snapshot = getPwaUpdateSnapshot();
    for (const listener of stateListeners) {
      listener(snapshot);
    }
  }
}

export function subscribePwaUpdate(listener: (available: boolean) => void): () => void {
  updateListeners.add(listener);
  listener(isPromptVisible());
  return () => {
    updateListeners.delete(listener);
  };
}

export function subscribePwaUpdateState(
  listener: (snapshot: PwaUpdateSnapshot) => void
): () => void {
  stateListeners.add(listener);
  listener(getPwaUpdateSnapshot());
  return () => {
    stateListeners.delete(listener);
  };
}

function waitForInstallingWorker(worker: ServiceWorker): Promise<ServiceWorkerState | 'timeout'> {
  if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
    return Promise.resolve(worker.state);
  }
  return new Promise((resolve) => {
    let settled = false;
    const cleanup = () => {
      if (typeof worker.removeEventListener === 'function') {
        worker.removeEventListener('statechange', onStateChange);
      }
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };
    const onStateChange = () => {
      if (settled) return;
      if (
        worker.state === 'installed' ||
        worker.state === 'activated' ||
        worker.state === 'redundant'
      ) {
        settled = true;
        cleanup();
        resolve(worker.state);
      }
    };
    const timerId = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve('timeout');
    }, INSTALLING_TIMEOUT_MS);

    if (typeof worker.addEventListener === 'function') {
      worker.addEventListener('statechange', onStateChange);
    }
  });
}

export async function checkForPwaUpdate(): Promise<PwaUpdateCheckStatus> {
  if (inFlightCheckPromise) {
    return inFlightCheckPromise;
  }

  const runCheck = async (): Promise<PwaUpdateCheckStatus> => {
    const prevPromptVisible = isPromptVisible();

    if (hasPendingUpdate || Boolean(swRegistration?.waiting)) {
      hasPendingUpdate = true;
      checkStatus = 'available';
      lastCheckedAt = new Date().toISOString();
      checkMessage = 'Dostępna jest nowa wersja programu gotowa do instalacji.';
      emitState(prevPromptVisible);
      return 'available';
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      checkStatus = 'offline';
      lastCheckedAt = new Date().toISOString();
      checkMessage =
        'Brak połączenia z internetem. Sprawdź sieć i spróbuj ponownie, aby zweryfikować dostępność aktualizacji.';
      emitState(prevPromptVisible);
      return 'offline';
    }

    if (!swRegistration || typeof swRegistration.update !== 'function') {
      checkStatus = 'unavailable';
      lastCheckedAt = new Date().toISOString();
      checkMessage =
        'Mechanizm aktualizacji offline (Service Worker) nie jest aktywny w tym trybie uruchomienia.';
      emitState(prevPromptVisible);
      return 'unavailable';
    }

    checkStatus = 'checking';
    checkMessage = 'Sprawdzanie dostępności nowej wersji…';
    emitState(prevPromptVisible);

    try {
      await swRegistration.update();

      const beforeFinishPromptVisible = isPromptVisible();
      if (hasPendingUpdate || swRegistration.waiting) {
        hasPendingUpdate = true;
        checkStatus = 'available';
        lastCheckedAt = new Date().toISOString();
        checkMessage = 'Wykryto nową wersję aplikacji gotową do instalacji.';
        emitState(beforeFinishPromptVisible);
        return 'available';
      }

      if (swRegistration.installing) {
        const prevPromptBeforeInstall = isPromptVisible();
        const finalState = await waitForInstallingWorker(swRegistration.installing);
        const hasController =
          typeof navigator !== 'undefined' &&
          'serviceWorker' in navigator &&
          Boolean(navigator.serviceWorker?.controller);
        if (
          hasPendingUpdate ||
          swRegistration.waiting ||
          (finalState === 'installed' && hasController)
        ) {
          hasPendingUpdate = true;
          checkStatus = 'available';
          lastCheckedAt = new Date().toISOString();
          checkMessage = 'Nowa wersja aplikacji została pobrana i jest gotowa do instalacji.';
          emitState(prevPromptBeforeInstall);
          return 'available';
        }
      }

      const prevPromptBeforeUpToDate = isPromptVisible();
      checkStatus = 'up_to_date';
      lastCheckedAt = new Date().toISOString();
      checkMessage = 'Korzystasz z najnowszej dostępnej wersji programu.';
      emitState(prevPromptBeforeUpToDate);
      return 'up_to_date';
    } catch {
      const prevPromptBeforeError = isPromptVisible();
      const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
      checkStatus = offlineNow ? 'offline' : 'error';
      lastCheckedAt = new Date().toISOString();
      checkMessage = offlineNow
        ? 'Brak połączenia z internetem. Sprawdź sieć i spróbuj ponownie.'
        : 'Nie udało się sprawdzić dostępności aktualizacji. Spróbuj ponownie za chwilę.';
      emitState(prevPromptBeforeError);
      return checkStatus;
    }
  };

  inFlightCheckPromise = runCheck().finally(() => {
    inFlightCheckPromise = null;
  });

  return inFlightCheckPromise;
}

export async function applyPwaUpdate(): Promise<boolean> {
  if (applyUpdateHandler) {
    await applyUpdateHandler(true);
    return true;
  }
  if (swRegistration?.waiting) {
    if (
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      navigator.serviceWorker &&
      typeof navigator.serviceWorker.addEventListener === 'function'
    ) {
      let reloaded = false;
      const onControllerChange = () => {
        if (reloaded) return;
        reloaded = true;
        if (typeof navigator.serviceWorker.removeEventListener === 'function') {
          navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
        }
        if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
          window.location.reload();
        }
      };
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    }
    swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    return true;
  }
  return false;
}

export function markPendingPostUpdateReload(fromVersion: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(
        PENDING_POST_UPDATE_RELOAD_KEY,
        JSON.stringify({ fromVersion, at: Date.now() })
      );
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function clearPendingPostUpdateReload(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(PENDING_POST_UPDATE_RELOAD_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function evaluatePostUpdateNotice(
  currentVersion: string,
  options: { isOnboardingLocked: boolean }
): PostUpdateNoticeState {
  if (options.isOnboardingLocked) {
    return { show: false, previousVersion: null };
  }

  let pendingReloadFrom: string | null = null;
  let hasPendingReloadMarker = false;
  try {
    if (typeof sessionStorage !== 'undefined') {
      const raw = sessionStorage.getItem(PENDING_POST_UPDATE_RELOAD_KEY);
      if (raw) {
        hasPendingReloadMarker = true;
        try {
          const parsed = JSON.parse(raw) as { fromVersion?: unknown };
          if (typeof parsed?.fromVersion === 'string' && parsed.fromVersion.trim()) {
            pendingReloadFrom = parsed.fromVersion.trim();
          }
        } catch {
          pendingReloadFrom = null;
        }
      }
    }
  } catch {
    // Ignore sessionStorage errors
  }

  let storedVersion: string | null = null;
  try {
    if (typeof localStorage !== 'undefined') {
      const rawStored = localStorage.getItem(LAST_SEEN_VERSION_STORAGE_KEY);
      storedVersion = rawStored ? rawStored.trim() : null;
    }
  } catch {
    storedVersion = null;
  }

  if (hasPendingReloadMarker) {
    return {
      show: true,
      previousVersion:
        pendingReloadFrom && pendingReloadFrom !== currentVersion
          ? pendingReloadFrom
          : storedVersion && storedVersion !== currentVersion
            ? storedVersion
            : null,
    };
  }

  if (storedVersion && storedVersion !== currentVersion) {
    return {
      show: true,
      previousVersion: storedVersion,
    };
  }

  if (!storedVersion) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LAST_SEEN_VERSION_STORAGE_KEY, currentVersion);
      }
    } catch {
      // Ignore localStorage errors
    }
  }

  return { show: false, previousVersion: null };
}

export function acknowledgePostUpdateNotice(currentVersion: string): void {
  clearPendingPostUpdateReload();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LAST_SEEN_VERSION_STORAGE_KEY, currentVersion);
    }
  } catch {
    // Ignore localStorage errors
  }
}

export function resetPwaUpdateStateForTests(): void {
  hasPendingUpdate = false;
  promptDismissed = false;
  applyUpdateHandler = null;
  swRegistration = null;
  checkStatus = 'idle';
  checkMessage = null;
  lastCheckedAt = null;
  inFlightCheckPromise = null;
  updateListeners.clear();
  stateListeners.clear();
}
