import React from 'react';
import { JAIL_BAIL_AMOUNT, MAX_JAIL_ATTEMPTS } from '../../engine/jail';
import type { Player } from '../../types/game';

interface JailPanelProps {
  player: Player;
  onPayBail: () => void;
  onUseCard: () => void;
  onRollDoubles: () => void;
  onOpenAssets: () => void;
}

export const JailPanel: React.FC<JailPanelProps> = ({
  player,
  onPayBail,
  onUseCard,
  onRollDoubles,
  onOpenAssets,
}) => {
  return (
    <div
      className="card-surface"
      style={{
        padding: 14,
        borderColor: 'rgba(245, 158, 11, 0.55)',
      }}
    >
      <div style={{ fontWeight: 800, fontSize: 15, color: '#fcd34d', marginBottom: 4 }}>
        监狱决策 · {player.name}（第 {player.jailTurns + 1}/{MAX_JAIL_ATTEMPTS} 回合）
      </div>
      <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.5 }}>
        在监狱期间依然可以收租、盖房与交易。请选择本回合离开监狱的方式（第 3 次未掷出对子将自动缴费 $50 出狱）：
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button
          type="button"
          className="btn btn-gold btn-sm"
          disabled={player.cash < JAIL_BAIL_AMOUNT}
          onClick={onPayBail}
        >
          缴纳 ${JAIL_BAIL_AMOUNT} 保释金
        </button>
        {player.getOutOfJailCards.length > 0 && (
          <button type="button" className="btn btn-emerald btn-sm" onClick={onUseCard}>
            使用出狱卡（剩余 {player.getOutOfJailCards.length}）
          </button>
        )}
        <button type="button" className="btn btn-emerald btn-sm" onClick={onRollDoubles}>
          尝试掷对子出狱
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenAssets}>
          管理资产
        </button>
      </div>
    </div>
  );
};
