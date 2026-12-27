import React from 'react';
import { COLOR_GROUP_META, getTileAt } from '../../data/board';
import { calculatePlayerNetWorth } from '../../engine/gameState';
import { getPlayerProperties, ownsFullColorGroup } from '../../engine/property';
import type { ColorGroup, GameState } from '../../types/game';
import { TokenIcon } from '../Token/TokenIcon';

interface PlayerPanelProps {
  state: GameState;
  onInspectPlayerTile?: (pos: number) => void;
}

export const PlayerPanel: React.FC<PlayerPanelProps> = ({ state, onInspectPlayerTile }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 12,
          color: '#eac95f',
          fontWeight: 700,
          letterSpacing: 1,
        }}
      >
        <span>玩家资产一览</span>
        <span className="tabular-nums" style={{ color: '#cbd5e1', fontWeight: 500 }}>
          房 {state.bankHouses} · 酒 {state.bankHotels}
        </span>
      </div>

      {state.players.map((player, idx) => {
        const isCurrent = idx === state.currentPlayerIndex && state.phase !== 'game_over';
        const props = getPlayerProperties(state, player.id);
        const netWorth = calculatePlayerNetWorth(state, player.id);

        return (
          <div
            key={player.id}
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              background: isCurrent
                ? 'linear-gradient(135deg, rgba(212,175,55,0.18), rgba(14,107,78,0.22))'
                : 'rgba(11, 25, 44, 0.72)',
              border: isCurrent
                ? '1.5px solid rgba(212,175,55,0.85)'
                : '1px solid rgba(247,243,232,0.12)',
              opacity: player.isBankrupt ? 0.45 : 1,
              transition: 'border-color 0.2s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    background: player.color,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
                  }}
                >
                  <TokenIcon token={player.token} color="#fcfaf4" size={16} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: '#fcfaf4',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {player.name}
                    {player.isAI && (
                      <span
                        style={{
                          marginLeft: 5,
                          fontSize: 10,
                          padding: '1px 5px',
                          borderRadius: 4,
                          background: 'rgba(212,175,55,0.2)',
                          color: '#f2ce6e',
                        }}
                      >
                        AI Lv.{player.aiDifficulty}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>
                    {player.isBankrupt
                      ? '已破产出局'
                      : `${getTileAt(player.position).shortName}${player.inJail ? ' · 狱中' : ''}`}
                  </div>
                </div>
              </div>

              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div
                  className="tabular-nums"
                  style={{ fontSize: 15, fontWeight: 800, color: '#f2ce6e' }}
                >
                  ${player.cash}
                </div>
                <div className="tabular-nums" style={{ fontSize: 10.5, color: '#94a3b8' }}>
                  净值 ${netWorth}
                </div>
              </div>
            </div>

            {!player.isBankrupt && (
              <div
                style={{
                  marginTop: 8,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 4,
                  alignItems: 'center',
                }}
              >
                {props.length === 0 ? (
                  <span style={{ fontSize: 11, color: '#64748b' }}>暂无地产</span>
                ) : (
                  props.map((prop) => {
                    const tile = getTileAt(prop.position);
                    const bg = tile.colorGroup
                      ? COLOR_GROUP_META[tile.colorGroup].hex
                      : tile.type === 'railroad'
                        ? '#334155'
                        : '#0f766e';
                    const isMonopoly =
                      tile.colorGroup !== undefined &&
                      ownsFullColorGroup(state, player.id, tile.colorGroup as ColorGroup);
                    return (
                      <button
                        key={prop.tileId}
                        type="button"
                        onClick={() => onInspectPlayerTile?.(prop.position)}
                        title={`${tile.name}${prop.isMortgaged ? '（已抵押）' : ''}${
                          prop.buildings > 0
                            ? prop.buildings === 5
                              ? '（酒店）'
                              : `（${prop.buildings}房）`
                            : ''
                        }`}
                        style={{
                          padding: '2px 5px',
                          borderRadius: 4,
                          border: isMonopoly ? '1px solid #f2ce6e' : '1px solid rgba(255,255,255,0.2)',
                          background: prop.isMortgaged ? '#475569' : bg,
                          color: '#fff',
                          fontSize: 10,
                          fontWeight: 700,
                          opacity: prop.isMortgaged ? 0.65 : 1,
                        }}
                      >
                        {tile.shortName.slice(0, 2)}
                        {prop.buildings === 5 ? '★' : prop.buildings > 0 ? prop.buildings : ''}
                        {prop.isMortgaged ? '押' : ''}
                      </button>
                    );
                  })
                )}
                {player.getOutOfJailCards.length > 0 && (
                  <span
                    style={{
                      fontSize: 10,
                      padding: '2px 6px',
                      borderRadius: 4,
                      background: 'rgba(212,175,55,0.22)',
                      color: '#f7e7b4',
                    }}
                  >
                    出狱卡×{player.getOutOfJailCards.length}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
