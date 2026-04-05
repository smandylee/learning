const MASK_NAME_KEY_PREFIX = "lexicon.privacy.mask-name.";

export function readMaskNameSetting(userId: string): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(`${MASK_NAME_KEY_PREFIX}${userId}`) === "true";
}

export function writeMaskNameSetting(userId: string, value: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(`${MASK_NAME_KEY_PREFIX}${userId}`, String(value));
}
