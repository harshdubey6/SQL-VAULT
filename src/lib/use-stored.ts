"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const EVENT = "vault:storage";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** JSON value persisted in localStorage. SSR-safe (server renders `fallback`) and synced across tabs. */
export function useStored<T>(key: string, fallback: T, validate?: (v: unknown) => v is T) {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => null,
  );

  const value = useMemo<T>(() => {
    if (raw === null) return fallback;
    try {
      const parsed: unknown = JSON.parse(raw);
      return validate && !validate(parsed) ? fallback : (parsed as T);
    } catch {
      return fallback;
    }
    // fallback/validate are expected to be stable literals
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      // Read the latest stored value (not the render-time one) so back-to-back updates compose.
      let current = fallback;
      try {
        const stored = localStorage.getItem(key);
        if (stored !== null) {
          const parsed: unknown = JSON.parse(stored);
          if (!validate || validate(parsed)) current = parsed as T;
        }
      } catch {}
      const resolved = typeof next === "function" ? (next as (p: T) => T)(current) : next;
      localStorage.setItem(key, JSON.stringify(resolved));
      window.dispatchEvent(new Event(EVENT));
    },
    // fallback/validate are expected to be stable literals
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return [value, set] as const;
}

export const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
export const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";
export const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
