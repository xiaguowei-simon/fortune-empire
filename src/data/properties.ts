import { BOARD_TILES, COLOR_GROUP_META } from './board';
import type { BoardTile, ColorGroup, PropertyState } from '../types/game';

export const OWNABLE_TILES: BoardTile[] = BOARD_TILES.filter(
  (t) => t.type === 'property' || t.type === 'railroad' || t.type === 'utility'
);

export const COLOR_GROUP_POSITIONS: Record<ColorGroup, number[]> = {
  brown: [],
  lightblue: [],
  pink: [],
  orange: [],
  red: [],
  yellow: [],
  green: [],
  darkblue: [],
};

for (const tile of BOARD_TILES) {
  if (tile.type === 'property' && tile.colorGroup) {
    COLOR_GROUP_POSITIONS[tile.colorGroup].push(tile.position);
  }
}

export function createInitialPropertyStates(): Record<number, PropertyState> {
  const map: Record<number, PropertyState> = {};
  for (const tile of OWNABLE_TILES) {
    map[tile.position] = {
      tileId: tile.id,
      position: tile.position,
      ownerId: null,
      buildings: 0,
      isMortgaged: false,
    };
  }
  return map;
}

export function isOwnableTile(tile: BoardTile): boolean {
  return tile.type === 'property' || tile.type === 'railroad' || tile.type === 'utility';
}

export function getColorGroupLabel(group: ColorGroup): string {
  return COLOR_GROUP_META[group].name;
}
