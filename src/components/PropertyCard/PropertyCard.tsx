import React from 'react';
import { COLOR_GROUP_META, getTileAt } from '../../data/board';
import { getUnmortgageCost } from '../../engine/mortgage';
import { getPlayerById } from '../../engine/gameState';
import type { GameState } from '../../types/game';

interface PropertyCardProps {
  state: GameState;
  position: number;
  isPurchasePrompt?: boolean;
  canAffordPurchase?: boolean;
  onBuy?: () => void;
  onDecline?: () => void;
  onClose?: () => void;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  state,
  position,
  isPurchasePrompt = false,
  canAffordPurchase = false,
  onBuy,
  onDecline,
  onClose,
}) => {
  const tile = getTileAt(position);
  const prop = state.properties[position];
  const owner = prop?.ownerId ? getPlayerById(state, prop.ownerId) : undefined;
  const colorMeta = tile.colorGroup ? COLOR_GROUP_META[tile.colorGroup] : null;

  return (
    <div
      style={{
        background: '#fcfaf4',
        color: '#121c27',
        borderRadius: 14,
        overflow: 'hidden',
        border: '2px solid #d4af37',
        boxShadow: '0 14px 36px rgba(4, 10, 20, 0.45)',
      }}
    >
      <div
        style={{
          background: colorMeta
            ? colorMeta.hex
            : tile.type === 'railroad'
              ? '#1e293b'
              : tile.type === 'utility'
                ? '#0f766e'
                : '#122640',
          color: colorMeta ? colorMeta.textHex : '#fcfaf4',
          padding: '14px 16px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 11, opacity: 0.88, letterSpacing: 2 }}>
          {colorMeta
            ? colorMeta.name
            : tile.type === 'railroad'
              ? '城市轨道交通'
              : tile.type === 'utility'
                ? '市政公用事业'
                : '特殊棋盘格'}
        </div>
        <h3
          style={{
            margin: '4px 0 0',
            fontFamily: 'var(--font-serif)',
            fontSize: 20,
            fontWeight: 900,
          }}
        >
          {tile.name}
        </h3>
      </div>

      <div style={{ padding: 16 }}>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: '#475569', lineHeight: 1.55 }}>
          {tile.description}
        </p>

        {tile.purchasePrice !== undefined && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 8,
              padding: '10px 12px',
              background: '#f2ece0',
              borderRadius: 10,
              marginBottom: 12,
              fontSize: 13,
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: '#64748b' }}>购买价格</div>
              <strong className="tabular-nums" style={{ fontSize: 16 }}>
                ${tile.purchasePrice}
              </strong>
            </div>
            <div>
              <div style={{ fontSize: 11, color: '#64748b' }}>当前归属</div>
              <strong style={{ color: owner ? owner.color : '#0e6b4e' }}>
                {owner ? owner.name : '银行（无人拥有）'}
              </strong>
            </div>
            <div>
              <div style={{ fontSize: 11, color: '#64748b' }}>抵押贷款价值</div>
              <strong className="tabular-nums">${tile.mortgageValue ?? 0}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11, color: '#64748b' }}>赎回所需（含息）</div>
              <strong className="tabular-nums">${getUnmortgageCost(state, position)}</strong>
            </div>
          </div>
        )}

        {tile.type === 'property' && tile.rentLevels && (
          <div
            style={{
              border: '1px solid #d9ceb4',
              borderRadius: 10,
              padding: '10px 12px',
              marginBottom: 12,
              fontSize: 13,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 6, color: '#0b192c' }}>租金明细表</div>
            {[
              ['基础租金（单块）', `$${tile.rentLevels[0]}`],
              ['完整颜色组（无建筑）', `$${tile.rentLevels[0] * 2}`],
              ['1 栋房屋', `$${tile.rentLevels[1]}`],
              ['2 栋房屋', `$${tile.rentLevels[2]}`],
              ['3 栋房屋（黄金拐点）', `$${tile.rentLevels[3]}`],
              ['4 栋房屋', `$${tile.rentLevels[4]}`],
              ['1 座酒店', `$${tile.rentLevels[5]}`],
            ].map(([label, val], idx) => (
              <div
                key={label}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '3px 0',
                  borderBottom: idx < 6 ? '1px dashed #e2d9c3' : 'none',
                  fontWeight: idx === 4 || idx === 6 ? 700 : 400,
                }}
              >
                <span>{label}</span>
                <span className="tabular-nums">{val}</span>
              </div>
            ))}
            <div
              style={{
                marginTop: 8,
                paddingTop: 6,
                borderTop: '1px solid #d9ceb4',
                display: 'flex',
                justifyContent: 'space-between',
                fontWeight: 700,
                color: '#0e6b4e',
              }}
            >
              <span>每栋房屋 / 酒店建造成本</span>
              <span className="tabular-nums">${tile.houseCost}</span>
            </div>
          </div>
        )}

        {tile.type === 'railroad' && (
          <div
            style={{
              border: '1px solid #d9ceb4',
              borderRadius: 10,
              padding: '10px 12px',
              marginBottom: 12,
              fontSize: 13,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 6 }}>车站联运租金表</div>
            {[
              ['拥有 1 座车站', '$25'],
              ['拥有 2 座车站', '$50'],
              ['拥有 3 座车站', '$100'],
              ['拥有 4 座车站', '$200'],
            ].map(([label, val]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                <span>{label}</span>
                <strong className="tabular-nums">{val}</strong>
              </div>
            ))}
          </div>
        )}

        {tile.type === 'utility' && (
          <div
            style={{
              border: '1px solid #d9ceb4',
              borderRadius: 10,
              padding: '10px 12px',
              marginBottom: 12,
              fontSize: 13,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 6 }}>公用事业计费规则</div>
            <div>拥有 1 座公用事业：当前骰子总点数 × 4</div>
            <div style={{ marginTop: 4 }}>拥有 2 座公用事业：当前骰子总点数 × 10</div>
          </div>
        )}

        {prop && (prop.isMortgaged || prop.buildings > 0) && (
          <div
            style={{
              marginBottom: 12,
              padding: '8px 10px',
              borderRadius: 8,
              background: prop.isMortgaged ? '#fee2e2' : '#dcfce7',
              color: prop.isMortgaged ? '#991b1b' : '#166534',
              fontSize: 12.5,
              fontWeight: 700,
            }}
          >
            {prop.isMortgaged
              ? '当前处于抵押状态（不收取租金，同组不可开发）'
              : prop.buildings === 5
                ? '当前建筑：1 座酒店'
                : `当前建筑：${prop.buildings} 栋房屋`}
          </div>
        )}

        {isPurchasePrompt ? (
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn btn-emerald"
              style={{ flex: 1 }}
              disabled={!canAffordPurchase}
              onClick={onBuy}
            >
              立即购买（${tile.purchasePrice}）
            </button>
            <button type="button" className="btn btn-danger" style={{ flex: 1 }} onClick={onDecline}>
              {state.rules.enableAuctions ? '放弃并进入拍卖' : '放弃购买'}
            </button>
          </div>
        ) : (
          onClose && (
            <button
              type="button"
              className="btn btn-gold"
              style={{ width: '100%' }}
              onClick={onClose}
            >
              关闭地契详情
            </button>
          )
        )}
      </div>
    </div>
  );
};
