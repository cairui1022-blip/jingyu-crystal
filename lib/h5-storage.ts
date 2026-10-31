export const STORAGE_PREFIX = "jingyu.v1.";

export function loadJSON<T>(key: string, validate: (value: unknown) => value is T, scope = ""): T | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + scope + key);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    return validate(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveJSON(key: string, value: unknown, scope = ""): void {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + scope + key, JSON.stringify(value));
  } catch {
    return;
  }
}
