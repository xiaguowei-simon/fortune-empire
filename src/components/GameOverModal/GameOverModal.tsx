import React from 'react';
import { getPlayerRankings } from '../../engine/bankruptcy';
import type { GameState } from '../../types/game';
import { TokenIcon } from '../Token/TokenIcon';

interface GameOverModalProps {
  state: GameState;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  onPlayAgain,
  onReturnLobby,
}) => {
  const rankings = getPlayerRankings(state);
  const winner = rankings[0];
  const durationSec = Math.max(1, Math.round(((state.endedAt ?? Date.now()) - state.startedAt) / 1000));
  const durationLabel = `${Math.floor(durationSec / 60)} 分 ${durationSec % 60} 秒`;

  // Build SVG Net Worth Chart
  const history = state.netWorthHistory;
  const maxVal = Math.max(
    1800,
    ...history.flatMap((h) => Object.values(h.values))
  );
  const chartW = 460;
  const chartH = 140;
  const pad = 20;

  return (
    <div className="modal-backdrop">
      <div className="modal-sheet" style={{ maxWidth: 680 }}>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ fontSize: 12, color: '#f2ce6e', fontWeight: 800, letterSpacing: 3 }}>
            {state.endReason === 'last_standing'
              ? '商业帝国诞生'
              : state.endReason === 'round_limit'
                ? '回合上限结算'
                : '资产估值提前结算'}
          </div>
          <h2 style={{ margin: '6px 0 4px', fontFamily: 'var(--font-serif)', fontSize: 28 }}>
            冠军：{winner?.player.name ?? '胜者'}
          </h2>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>
            共历时 {state.roundNumber} 轮（{state.turnNumber} 回合）· 对局时长 {durationLabel}
          </div>
        </div>

        {/* Rankings Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
          {rankings.map((entry) => (
            <div
              key={entry.player.id}
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background:
                  entry.rank === 1
                    ? 'linear-gradient(135deg, rgba(212,175,55,0.22), rgba(14,107,78,0.22))'
                    : 'rgba(8, 19, 34, 0.72)',
                border:
                  entry.rank === 1
                    ? '1.5px solid #f2ce6e'
                    : '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ color: '#f2ce6e', width: 22 }}>#{entry.rank}</strong>
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 999,
                      background: entry.player.color,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <TokenIcon token={entry.player.token} color="#fff" size={14} />
                  </span>
                  <strong>{entry.player.name}</strong>
                  {entry.player.isBankrupt && (
                    <span style={{ fontSize: 11, color: '#fca5a5' }}>
                      （第 {entry.player.bankruptOrder} 位破产）
                    </span>
                  )}
                </div>
                <strong className="tabular-nums" style={{ color: '#f2ce6e', fontSize: 16 }}>
                  总净值 ${entry.netWorth}
                </strong>
              </div>

              <div
                className="tabular-nums"
                style={{
                  marginTop: 6,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 12,
                  fontSize: 11.5,
                  color: '#cbd5e1',
                }}
              >
                <span>总收入 ${entry.player.stats.totalIncome}</span>
                <span>总支出 ${entry.player.stats.totalExpense}</span>
                <span>收租 ${entry.player.stats.rentCollected}</span>
                <span>付租 ${entry.player.stats.rentPaid}</span>
                <span>买地 {entry.player.stats.propertiesBought}</span>
                <span>交易 {entry.player.stats.tradesCompleted}</span>
                <span>建筑 {entry.buildingCount}</span>
              </div>
            </div>
          ))}
        </div>

        {/* SVG Net Worth History Curve */}
        {history.length >= 2 && (
          <div
            style={{
              padding: 12,
              borderRadius: 12,
              background: 'rgba(7, 17, 30, 0.72)',
              border: '1px solid rgba(212,175,55,0.22)',
              marginBottom: 16,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: '#eac95f', marginBottom: 6 }}>
              各轮净资产走势曲线
            </div>
            <svg viewBox={`0 0 ${chartW} ${chartH}`} style={{ width: '100%', height: 'auto' }}>
              <line x1={pad} y1={chartH - pad} x2={chartW - pad} y2={chartH - pad} stroke="#334155" />
              <line x1={pad} y1={pad} x2={pad} y2={chartH - pad} stroke="#334155" />
              {state.players.map((p) => {
                const pts = history
                  .map((snap, i) => {
                    const x =
                      pad + (i / Math.max(1, history.length - 1)) * (chartW - pad * 2);
                    const val = snap.values[p.id] ?? 0;
                    const y = chartH - pad - (val / maxVal) * (chartH - pad * 2);
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <polyline
                    key={p.id}
                    fill="none"
                    stroke={p.color}
                    strokeWidth="2.5"
                    points={pts}
                  />
                );
              })}
            </svg>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-gold" style={{ flex: 1 }} onClick={onPlayAgain}>
            再来一局
          </button>
          <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={onReturnLobby}>
            返回游戏大厅
          </button>
        </div>
      </div>
    </div>
  );
};
