type PwaApplyUpdateFn = (reloadPage?: boolean) => Promise<void>;

let pwaUpdateAvailable = false;
let applyUpdateHandler: PwaApplyUpdateFn | null = null;
const updateListeners = new Set<(available: boolean) => void>();

export function notifyPwaNeedRefresh(applyFn: PwaApplyUpdateFn): void {
  applyUpdateHandler = applyFn;
  pwaUpdateAvailable = true;
  for (const listener of updateListeners) {
    listener(true);
  }
}

export function dismissPwaUpdatePrompt(): void {
  pwaUpdateAvailable = false;
  for (const listener of updateListeners) {
    listener(false);
  }
}

export function subscribePwaUpdate(listener: (available: boolean) => void): () => void {
  updateListeners.add(listener);
  listener(pwaUpdateAvailable);
  return () => {
    updateListeners.delete(listener);
  };
}

export async function applyPwaUpdate(): Promise<boolean> {
  if (!applyUpdateHandler) return false;
  await applyUpdateHandler(true);
  return true;
}

export function resetPwaUpdateStateForTests(): void {
  pwaUpdateAvailable = false;
  applyUpdateHandler = null;
  updateListeners.clear();
}
