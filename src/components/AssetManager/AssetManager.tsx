import React, { useState } from 'react';
import { COLOR_GROUP_META, getTileAt } from '../../data/board';
import { canBuildOnProperty, canSellBuildingOnProperty } from '../../engine/building';
import { getPlayerById } from '../../engine/gameState';
import { canMortgageProperty, canUnmortgageProperty } from '../../engine/mortgage';
import { getPlayerProperties, ownsFullColorGroup } from '../../engine/property';
import type { GameState } from '../../types/game';

interface AssetManagerProps {
  state: GameState;
  playerId: string;
  onBuild: (position: number) => void;
  onSellBuilding: (position: number) => void;
  onMortgage: (position: number) => void;
  onUnmortgage: (position: number) => void;
  onClose: () => void;
}

export const AssetManager: React.FC<AssetManagerProps> = ({
  state,
  playerId,
  onBuild,
  onSellBuilding,
  onMortgage,
  onUnmortgage,
  onClose,
}) => {
  const [confirmAction, setConfirmAction] = useState<{
    label: string;
    run: () => void;
  } | null>(null);

  const player = getPlayerById(state, playerId);
  if (!player) return null;

  const props = getPlayerProperties(state, playerId).sort((a, b) => a.position - b.position);

  return (
    <div className="modal-backdrop">
      <div className="modal-sheet" style={{ maxWidth: 660 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 20 }}>
              资产与建筑管理 · {player.name}
            </h2>
            <div style={{ fontSize: 12.5, color: '#94a3b8', marginTop: 3 }} className="tabular-nums">
              可用现金：<strong style={{ color: '#f2ce6e' }}>${player.cash}</strong> ｜ 银行库存：
              房屋 {state.bankHouses}/32 · 酒店 {state.bankHotels}/12
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            关闭
          </button>
        </div>

        {confirmAction && (
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: 'rgba(212,175,55,0.16)',
              border: '1px solid #f2ce6e',
              marginBottom: 12,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 600 }}>确认操作：{confirmAction.label}？</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={() => {
                  confirmAction.run();
                  setConfirmAction(null);
                }}
              >
                确认执行
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setConfirmAction(null)}
              >
                取消
              </button>
            </div>
          </div>
        )}

        {props.length === 0 ? (
          <div style={{ padding: '28px 12px', textAlign: 'center', color: '#94a3b8' }}>
            你名下目前还没有任何地产。掷骰前进并购买空地，集齐同色组即可建房收重租！
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {props.map((prop) => {
              const tile = getTileAt(prop.position);
              const groupMeta = tile.colorGroup ? COLOR_GROUP_META[tile.colorGroup] : null;
              const isMonopoly =
                tile.colorGroup !== undefined &&
                ownsFullColorGroup(state, playerId, tile.colorGroup);

              const buildCheck = canBuildOnProperty(state, playerId, prop.position);
              const sellCheck = canSellBuildingOnProperty(state, playerId, prop.position);
              const mortCheck = canMortgageProperty(state, playerId, prop.position);
              const unmortCheck = canUnmortgageProperty(state, playerId, prop.position);

              const currentRent =
                tile.type === 'property' && tile.rentLevels
                  ? prop.buildings > 0
                    ? tile.rentLevels[prop.buildings]
                    : isMonopoly
                      ? tile.rentLevels[0] * 2
                      : tile.rentLevels[0]
                  : tile.baseRent ?? 0;

              const nextRent =
                tile.type === 'property' && tile.rentLevels && prop.buildings < 5
                  ? tile.rentLevels[prop.buildings + 1]
                  : null;

              return (
                <div
                  key={prop.tileId}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: 'rgba(8, 19, 34, 0.72)',
                    border: isMonopoly
                      ? '1px solid rgba(212,175,55,0.55)'
                      : '1px solid rgba(255,255,255,0.12)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        style={{
                          width: 12,
                          height: 28,
                          borderRadius: 4,
                          background: groupMeta
                            ? groupMeta.hex
                            : tile.type === 'railroad'
                              ? '#64748b'
                              : '#0f766e',
                        }}
                      />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>
                          {tile.name}
                          {isMonopoly && (
                            <span
                              style={{
                                marginLeft: 6,
                                fontSize: 10.5,
                                padding: '1px 6px',
                                borderRadius: 999,
                                background: 'rgba(212,175,55,0.22)',
                                color: '#f2ce6e',
                              }}
                            >
                              完整开发组
                            </span>
                          )}
                          {prop.isMortgaged && (
                            <span
                              style={{
                                marginLeft: 6,
                                fontSize: 10.5,
                                padding: '1px 6px',
                                borderRadius: 999,
                                background: 'rgba(201,56,56,0.3)',
                                color: '#fca5a5',
                              }}
                            >
                              已抵押
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: '#94a3b8' }} className="tabular-nums">
                          {tile.type === 'property'
                            ? `建筑：${
                                prop.buildings === 5 ? '1 座酒店' : `${prop.buildings} 栋房屋`
                              } ｜ 当前租金 $${prop.isMortgaged ? 0 : currentRent}${
                                nextRent ? ` → 升级后 $${nextRent}` : ''
                              }`
                            : tile.type === 'railroad'
                              ? '铁路联运资产'
                              : '公用事业资产'}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {tile.type === 'property' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-emerald btn-sm"
                            disabled={!buildCheck.ok}
                            title={buildCheck.reason}
                            onClick={() => onBuild(prop.position)}
                          >
                            {prop.buildings === 4 ? '升酒店' : '+盖房'} (${tile.houseCost})
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={!sellCheck.ok}
                            title={sellCheck.reason}
                            onClick={() =>
                              setConfirmAction({
                                label: `出售「${tile.name}」建筑（回收 $${Math.floor((tile.houseCost ?? 0) / 2)}）`,
                                run: () => onSellBuilding(prop.position),
                              })
                            }
                          >
                            卖建筑
                          </button>
                        </>
                      )}

                      {!prop.isMortgaged ? (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={!mortCheck.ok}
                          title={mortCheck.reason}
                          onClick={() =>
                            setConfirmAction({
                              label: `抵押「${tile.name}」获得 $${tile.mortgageValue}`,
                              run: () => onMortgage(prop.position),
                            })
                          }
                        >
                          抵押 (+${tile.mortgageValue})
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-gold btn-sm"
                          disabled={!unmortCheck.ok}
                          title={unmortCheck.reason}
                          onClick={() =>
                            setConfirmAction({
                              label: `支付 $${unmortCheck.cost} 赎回「${tile.name}」`,
                              run: () => onUnmortgage(prop.position),
                            })
                          }
                        >
                          赎回 (-${unmortCheck.cost})
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
