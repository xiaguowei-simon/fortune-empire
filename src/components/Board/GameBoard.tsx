import React, { useCallback, useRef, useState } from 'react';
import { BOARD_TILES } from '../../data/board';
import { getCurrentPlayer } from '../../engine/gameState';
import type { GameState, Player } from '../../types/game';
import { BoardTile, type TileSide } from '../BoardTile/BoardTile';
import { DiceDisplay } from '../Dice/DiceDisplay';
import { TokenIcon } from '../Token/TokenIcon';
import styles from './GameBoard.module.css';

interface GameBoardProps {
  state: GameState;
  isRollingDice?: boolean;
  highlightPositions?: number[];
  selectedTilePosition?: number | null;
  onSelectTile: (position: number) => void;
  beginnerHint?: string | null;
}

function getGridPlacement(position: number): { col: number; row: number; side: TileSide } {
  if (position === 0) return { col: 11, row: 11, side: 'corner' };
  if (position >= 1 && position <= 9) return { col: 11 - position, row: 11, side: 'bottom' };
  if (position === 10) return { col: 1, row: 11, side: 'corner' };
  if (position >= 11 && position <= 19) return { col: 1, row: 21 - position, side: 'left' };
  if (position === 20) return { col: 1, row: 1, side: 'corner' };
  if (position >= 21 && position <= 29) return { col: position - 19, row: 1, side: 'top' };
  if (position === 30) return { col: 11, row: 1, side: 'corner' };
  return { col: 11, row: position - 29, side: 'right' };
}

function getFocusOffsetForPosition(position: number, scale: number): { x: number; y: number } {
  const { col, row } = getGridPlacement(position);
  const normX = (col - 6) / 5; // -1..1
  const normY = (row - 6) / 5; // -1..1
  const maxPan = 140 * (scale - 1);
  return {
    x: -normX * maxPan,
    y: -normY * maxPan,
  };
}

export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  isRollingDice = false,
  highlightPositions = [],
  selectedTilePosition = null,
  onSelectTile,
  beginnerHint,
}) => {
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const pinchDistRef = useRef<number | null>(null);

  const currentPlayer = getCurrentPlayer(state);
  const playerMap = new Map<string, Player>(state.players.map((p) => [p.id, p]));
  const playersByPos = new Map<number, Player[]>();
  for (const p of state.players) {
    if (p.isBankrupt) continue;
    const list = playersByPos.get(p.position) ?? [];
    list.push(p);
    playersByPos.set(p.position, list);
  }

  const clampPan = useCallback((x: number, y: number, s: number) => {
    const limit = Math.max(0, (s - 1) * 190);
    return {
      x: Math.max(-limit, Math.min(limit, x)),
      y: Math.max(-limit, Math.min(limit, y)),
    };
  }, []);

  const handleZoom = (delta: number) => {
    setScale((prev) => {
      const next = Math.max(1, Math.min(2.4, Number((prev + delta).toFixed(2))));
      if (next <= 1.02) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const handleResetView = () => {
    setScale(1);
    setPan({ x: 0, y: 0 });
  };

  const handleFocusCurrent = () => {
    const nextScale = 1.75;
    setScale(nextScale);
    setPan(getFocusOffsetForPosition(currentPlayer.position, nextScale));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (scale <= 1) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active || scale <= 1) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan(clampPan(dragRef.current.origX + dx, dragRef.current.origY + dy, scale));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      if (pinchDistRef.current !== null) {
        const diff = (dist - pinchDistRef.current) * 0.005;
        handleZoom(diff);
      }
      pinchDistRef.current = dist;
    }
  };

  const handleTouchEnd = () => {
    pinchDistRef.current = null;
  };

  const latestLog = state.logs[0]?.text ?? '准备开始新的商业帝国征程！';

  return (
    <div
      className={styles.boardViewport}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className={styles.boardCanvas}
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
        }}
      >
        <div className={styles.boardGrid}>
          {BOARD_TILES.map((tile) => {
            const { col, row, side } = getGridPlacement(tile.position);
            const prop = state.properties[tile.position];
            const owner = prop?.ownerId ? playerMap.get(prop.ownerId) : undefined;
            const playersHere = playersByPos.get(tile.position) ?? [];

            return (
              <div
                key={tile.id}
                style={{ gridColumn: col, gridRow: row, minWidth: 0, minHeight: 0, display: 'flex' }}
              >
                <BoardTile
                  tile={tile}
                  side={side}
                  propertyState={prop}
                  owner={owner}
                  playersHere={playersHere}
                  isHighlighted={
                    highlightPositions.includes(tile.position) ||
                    selectedTilePosition === tile.position
                  }
                  isCurrentTarget={currentPlayer.position === tile.position}
                  onSelect={onSelectTile}
                />
              </div>
            );
          })}

          <div className={styles.centerArena}>
            <div className={styles.centerFrame} />

            <div className={styles.centerTopRow}>
              <div className={`${styles.deckSlot} ${styles.deckCommunity}`}>
                公益金 · {state.communityDeck.length}
              </div>
              {state.rules.freeParkingJackpot && (
                <div className={`${styles.poolBadge} tabular-nums`}>
                  奖池 ${state.freeParkingPool}
                </div>
              )}
              <div className={`${styles.deckSlot} ${styles.deckChance}`}>
                机会卡 · {state.chanceDeck.length}
              </div>
            </div>

            <div className={styles.centerEmblem}>
              <h2 className={styles.brandTitle}>财富帝国</h2>
              <div className={styles.brandSub}>FORTUNE EMPIRE</div>

              <div className={styles.turnBanner}>
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 999,
                    backgroundColor: currentPlayer.color,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <TokenIcon token={currentPlayer.token} color="#fff" size={13} />
                </span>
                <span>
                  {currentPlayer.name}
                  {currentPlayer.isAI ? ` · AI Lv.${currentPlayer.aiDifficulty}` : ''}
                </span>
                <span className="tabular-nums" style={{ color: '#f2ce6e' }}>
                  第 {state.roundNumber} 轮
                </span>
              </div>
            </div>

            <div className={styles.diceArena}>
              <DiceDisplay roll={state.lastDice} isRolling={isRollingDice} size={42} />
              {state.lastDice && (
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#122640' }} className="tabular-nums">
                  点数 {state.lastDice.die1} + {state.lastDice.die2} = {state.lastDice.total}
                  {state.lastDice.isDoubles ? ' · 对子！' : ''}
                </div>
              )}
            </div>

            <div className={styles.eventTicker}>
              <div>{latestLog}</div>
              {state.aiThought && <div className={styles.aiThoughtBox}>AI 思路：{state.aiThought}</div>}
              {!state.aiThought && beginnerHint && state.rules.showBeginnerHints && (
                <div className={styles.aiThoughtBox}>新手提示：{beginnerHint}</div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.zoomControls} aria-label="棋盘缩放与定位控制">
        <button type="button" className={styles.zoomBtn} onClick={() => handleZoom(0.35)} title="放大棋盘">
          +
        </button>
        <button type="button" className={styles.zoomBtn} onClick={() => handleZoom(-0.35)} title="缩小棋盘">
          −
        </button>
        <button type="button" className={styles.zoomBtn} onClick={handleFocusCurrent} title="定位当前棋子">
          ◎
        </button>
        <button type="button" className={styles.zoomBtn} onClick={handleResetView} title="恢复全景">
          全
        </button>
      </div>
    </div>
  );
};
