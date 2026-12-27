import React from 'react';
import type { GameCard } from '../../types/game';

interface CardModalProps {
  card: GameCard;
  playerName: string;
  isAI: boolean;
  onConfirm: () => void;
}

export const CardModal: React.FC<CardModalProps> = ({ card, playerName, isAI, onConfirm }) => {
  const isChance = card.deck === 'chance';
  return (
    <div className="modal-backdrop">
      <div
        className="modal-sheet"
        style={{
          maxWidth: 440,
          textAlign: 'center',
          background: isChance
            ? 'linear-gradient(160deg, #3b1f0f 0%, #1a0f08 100%)'
            : 'linear-gradient(160deg, #0b3326 0%, #071d16 100%)',
          border: `2px solid ${isChance ? '#f59e0b' : '#34d399'}`,
        }}
      >
        <div
          style={{
            display: 'inline-block',
            padding: '4px 12px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 800,
            letterSpacing: 2,
            background: isChance ? 'rgba(245,158,11,0.22)' : 'rgba(52,211,153,0.22)',
            color: isChance ? '#fcd34d' : '#6ee7b7',
            marginBottom: 12,
          }}
        >
          {isChance ? '机会卡 · CHANCE' : '公益金 · COMMUNITY'}
        </div>

        <h2 style={{ margin: '0 0 10px', fontFamily: 'var(--font-serif)', fontSize: 24, color: '#fcfaf4' }}>
          {card.title}
        </h2>

        <p style={{ margin: '0 0 18px', fontSize: 14.5, lineHeight: 1.65, color: '#e2e8f0' }}>
          {card.description}
        </p>

        <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 14 }}>
          当前抽取玩家：{playerName}
        </div>

        {!isAI ? (
          <button type="button" className="btn btn-gold" style={{ width: '100%' }} onClick={onConfirm}>
            确认执行卡牌效果
          </button>
        ) : (
          <div style={{ fontSize: 13, color: '#f2ce6e' }}>AI 正在执行卡牌效果...</div>
        )}
      </div>
    </div>
  );
};
