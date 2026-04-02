import { type Dispatch, type SetStateAction, useEffect, useState } from "react";

/**
 * Boolean state synced to localStorage so panel open/close survives reloads.
 */
export function usePersistedBoolean(
  storageKey: string,
  defaultValue: boolean,
): [boolean, Dispatch<SetStateAction<boolean>>] {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw === null) return defaultValue;
      return raw === "true";
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, String(value));
    } catch {
      /* ignore quota / private mode */
    }
  }, [storageKey, value]);

  return [value, setValue];
}
