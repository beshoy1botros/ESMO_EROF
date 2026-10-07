import { useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

export function loadSessionState<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw === null) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveSessionState(key: string, value: unknown): void {
  try {
    if (value === null || value === undefined) {
      sessionStorage.removeItem(key);
      return;
    }
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be blocked (private mode); ignore silently.
  }
}

export function clearSessionState(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Storage may be blocked; ignore silently.
  }
}

export function useSessionState<T>(
  key: string,
  initialValue: T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initialValue);
  const isFirstRun = useRef(true);

  useEffect(() => {
    const saved = loadSessionState<T>(key);
    if (saved !== null) {
      setValue(saved);
    }
  }, [key]);

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    saveSessionState(key, value);
  }, [key, value]);

  return [value, setValue];
}
