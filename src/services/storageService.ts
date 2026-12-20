import type { UserState } from '../types';

const STORAGE_KEY = 'jp_music_user_state_v1';

export const DEFAULT_USER_STATE: UserState = {
  nivelAtual: 'N5',
  favoritos: [],
  historicoReproducoes: {},
  playlists: [],
  caderno: [],
  conhecidas: [],
  notasSimulados: {},
};

export function loadUserState(): UserState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_USER_STATE;
    return { ...DEFAULT_USER_STATE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_USER_STATE;
  }
}

export function saveUserState(state: UserState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function exportUserStateJson(state: UserState): string {
  return JSON.stringify(state, null, 2);
}

export function importUserStateJson(jsonString: string): UserState {
  const parsed = JSON.parse(jsonString);
  const merged = { ...DEFAULT_USER_STATE, ...parsed };
  saveUserState(merged);
  return merged;
}