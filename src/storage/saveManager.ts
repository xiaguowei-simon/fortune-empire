import { GAME_STATE_VERSION } from '../engine/gameState';
import type { GameState, SaveSlot } from '../types/game';

const AUTO_SAVE_KEY = 'fortune_empire_autosave_v1';
const MANUAL_SAVES_KEY = 'fortune_empire_saves_v1';
const SETTINGS_KEY = 'fortune_empire_settings_v1';

export interface GlobalAppSettings {
  enableSound: boolean;
  enableAnimations: boolean;
  showBeginnerHints: boolean;
  aiSpeedMs: number;
}

export const DEFAULT_APP_SETTINGS: GlobalAppSettings = {
  enableSound: true,
  enableAnimations: true,
  showBeginnerHints: true,
  aiSpeedMs: 700,
};

function hasStorage(): boolean {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function validateGameState(data: unknown): { ok: true; state: GameState } | { ok: false; error: string } {
  if (!data || typeof data !== 'object') {
    return { ok: false, error: '存档格式无效：缺少根对象' };
  }
  const obj = data as Record<string, unknown>;
  if (typeof obj.version !== 'number' || obj.version > GAME_STATE_VERSION) {
    return { ok: false, error: `不支持的存档版本：${String(obj.version)}` };
  }
  if (!Array.isArray(obj.players) || obj.players.length < 2 || obj.players.length > 6) {
    return { ok: false, error: '存档玩家数据损坏或人数超出 2-6 人范围' };
  }
  if (!obj.properties || typeof obj.properties !== 'object') {
    return { ok: false, error: '存档地产数据缺失' };
  }
  if (typeof obj.phase !== 'string' || typeof obj.currentPlayerIndex !== 'number') {
    return { ok: false, error: '存档回合状态损坏' };
  }
  if (obj.currentPlayerIndex < 0 || obj.currentPlayerIndex >= obj.players.length) {
    return { ok: false, error: '当前回合玩家索引越界' };
  }
  if (!Array.isArray(obj.chanceDeck) || !Array.isArray(obj.communityDeck)) {
    return { ok: false, error: '存档牌堆数据缺失' };
  }

  for (const p of obj.players) {
    if (!p || typeof p !== 'object') return { ok: false, error: '玩家记录格式错误' };
    const pl = p as Record<string, unknown>;
    if (typeof pl.id !== 'string' || typeof pl.name !== 'string' || typeof pl.cash !== 'number') {
      return { ok: false, error: '玩家基础字段损坏' };
    }
    if (pl.cash < 0 || !Number.isFinite(pl.cash)) {
      return { ok: false, error: '玩家现金数据异常' };
    }
  }

  return { ok: true, state: data as GameState };
}

export function saveAutoGame(state: GameState): void {
  if (!hasStorage()) return;
  try {
    const slot: SaveSlot = {
      id: 'auto',
      name: '自动存档',
      savedAt: Date.now(),
      isAuto: true,
      roundNumber: state.roundNumber,
      playerNames: state.players.map((p) => p.name),
      version: state.version,
      state,
    };
    localStorage.setItem(AUTO_SAVE_KEY, JSON.stringify(slot));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadAutoGame(): SaveSlot | null {
  if (!hasStorage()) return null;
  try {
    const raw = localStorage.getItem(AUTO_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveSlot;
    const check = validateGameState(parsed.state);
    if (!check.ok) return null;
    return { ...parsed, state: check.state };
  } catch {
    return null;
  }
}

export function clearAutoGame(): void {
  if (!hasStorage()) return;
  try {
    localStorage.removeItem(AUTO_SAVE_KEY);
  } catch {
    // noop
  }
}

export function listManualSaves(): SaveSlot[] {
  if (!hasStorage()) return [];
  try {
    const raw = localStorage.getItem(MANUAL_SAVES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((slot) => slot && validateGameState(slot.state).ok);
  } catch {
    return [];
  }
}

export function saveManualGame(state: GameState, customName?: string): SaveSlot {
  const slot: SaveSlot = {
    id: `save-${Date.now().toString(36)}`,
    name:
      customName?.trim() ||
      `第 ${state.roundNumber} 轮 · ${state.players.map((p) => p.name).slice(0, 2).join(' vs ')}`,
    savedAt: Date.now(),
    isAuto: false,
    roundNumber: state.roundNumber,
    playerNames: state.players.map((p) => p.name),
    version: state.version,
    state,
  };
  if (hasStorage()) {
    const list = [slot, ...listManualSaves()].slice(0, 12);
    localStorage.setItem(MANUAL_SAVES_KEY, JSON.stringify(list));
  }
  return slot;
}

export function deleteManualSave(saveId: string): void {
  if (!hasStorage()) return;
  const list = listManualSaves().filter((s) => s.id !== saveId);
  localStorage.setItem(MANUAL_SAVES_KEY, JSON.stringify(list));
}

export function exportSaveToJson(state: GameState): string {
  return JSON.stringify(
    {
      app: 'fortune-empire',
      version: GAME_STATE_VERSION,
      exportedAt: Date.now(),
      state,
    },
    null,
    2
  );
}

export function importSaveFromJson(
  jsonText: string
): { ok: true; state: GameState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const candidate = parsed.state ?? parsed;
    return validateGameState(candidate);
  } catch (err) {
    return {
      ok: false,
      error: `JSON 解析失败：${err instanceof Error ? err.message : '格式不正确'}`,
    };
  }
}

export function loadAppSettings(): GlobalAppSettings {
  if (!hasStorage()) return { ...DEFAULT_APP_SETTINGS };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GlobalAppSettings>;
    return { ...DEFAULT_APP_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveAppSettings(settings: GlobalAppSettings): void {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // noop
  }
}
