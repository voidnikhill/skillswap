import type { SkillSwapState } from './engine';
import { createSeedState } from './seed';

const STATE_KEY = 'skillswap_state_v1';
const MEMBER_KEY = 'skillswap_current_member_v1';
const THEME_KEY = 'skillswap_theme_v1';

export function loadState(): SkillSwapState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SkillSwapState;
      if (
        parsed &&
        Array.isArray(parsed.members) &&
        Array.isArray(parsed.offers) &&
        Array.isArray(parsed.bookings) &&
        Array.isArray(parsed.ledger)
      ) {
        if (!Array.isArray(parsed.messages)) {
          const seed = createSeedState(Date.now());
          parsed.messages = seed.messages;
          saveState(parsed);
        }
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed state if localStorage is unavailable or corrupted
  }
  const fresh = createSeedState(Date.now());
  saveState(fresh);
  return fresh;
}

export function saveState(state: SkillSwapState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetDemoState(): SkillSwapState {
  const fresh = createSeedState(Date.now());
  saveState(fresh);
  saveCurrentMemberId(fresh.members[0].id);
  return fresh;
}

export function loadCurrentMemberId(fallbackId: string): string {
  try {
    const stored = localStorage.getItem(MEMBER_KEY);
    if (stored) return stored;
  } catch {
    // ignore
  }
  return fallbackId;
}

export function saveCurrentMemberId(memberId: string): void {
  try {
    localStorage.setItem(MEMBER_KEY, memberId);
  } catch {
    // ignore
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // ignore
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}
