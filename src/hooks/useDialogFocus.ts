import { RefObject, useEffect } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

const inertCounts = new Map<HTMLElement, number>();
const activeModalStack: HTMLElement[] = [];

function applyElementInert(el: HTMLElement, inert: boolean): void {
  if ('inert' in el) {
    (el as HTMLElement & { inert: boolean }).inert = inert;
  }
  if (inert) {
    el.setAttribute('inert', '');
  } else {
    el.removeAttribute('inert');
  }
}

export function acquireInertLock(targets: HTMLElement[]): () => void {
  const locked: HTMLElement[] = [];
  for (const el of targets) {
    const prev = inertCounts.get(el) ?? 0;
    if (prev === 0) {
      applyElementInert(el, true);
    }
    inertCounts.set(el, prev + 1);
    locked.push(el);
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const el of locked) {
      const curr = inertCounts.get(el) ?? 0;
      if (curr <= 1) {
        inertCounts.delete(el);
        applyElementInert(el, false);
      } else {
        inertCounts.set(el, curr - 1);
      }
    }
  };
}

function collectBackgroundElements(dialogEl: HTMLElement): HTMLElement[] {
  const targets: HTMLElement[] = [];
  let current: HTMLElement | null = dialogEl;

  while (current && current !== document.body && current.parentElement) {
    const parent: HTMLElement = current.parentElement;
    for (const child of Array.from(parent.children)) {
      if (
        child !== current &&
        child instanceof HTMLElement &&
        child.tagName !== 'SCRIPT' &&
        child.tagName !== 'STYLE' &&
        child.tagName !== 'LINK'
      ) {
        targets.push(child);
      }
    }
    current = parent;
  }

  return targets;
}

function isElementVisibleForFocus(el: HTMLElement): boolean {
  if (el.hidden) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;
  if (el.closest('[aria-hidden="true"], [inert]')) return false;
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
  }
  return true;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && isElementVisibleForFocus(el)
  );
}

export function useDialogFocus(
  isOpen: boolean,
  containerRef: RefObject<HTMLElement | null>
): void {
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const container = containerRef.current;
    if (!container) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const backgroundTargets = collectBackgroundElements(container);
    const releaseInert = acquireInertLock(backgroundTargets);
    activeModalStack.push(container);

    const focusInitialElement = () => {
      if (!container.isConnected) return;
      if (container.contains(document.activeElement) && document.activeElement !== container) {
        return;
      }
      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        if (!container.hasAttribute('tabindex')) {
          container.tabIndex = -1;
        }
        container.focus();
      }
    };

    focusInitialElement();
    const frameId =
      typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
        ? window.requestAnimationFrame(() => {
            if (!container.contains(document.activeElement)) {
              focusInitialElement();
            }
          })
        : null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      if (activeModalStack[activeModalStack.length - 1] !== container) return;

      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        e.preventDefault();
        if (!container.hasAttribute('tabindex')) {
          container.tabIndex = -1;
        }
        container.focus();
        return;
      }

      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;

      if (!activeEl || !container.contains(activeEl)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }

      if (e.shiftKey) {
        if (activeEl === first || activeEl === container) {
          e.preventDefault();
          last.focus();
        }
      } else if (activeEl === last || activeEl === container) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      if (frameId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(frameId);
      }
      document.removeEventListener('keydown', handleKeyDown, true);
      const stackIdx = activeModalStack.lastIndexOf(container);
      if (stackIdx !== -1) {
        activeModalStack.splice(stackIdx, 1);
      }
      releaseInert();
      if (
        previouslyFocused &&
        previouslyFocused.isConnected &&
        typeof previouslyFocused.focus === 'function'
      ) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen, containerRef]);
}
