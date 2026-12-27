import React, { useState } from 'react';
import { BOARD_TILES, COLOR_GROUP_META } from '../../data/board';
import { STRATEGY_ARTICLES, STRATEGY_SCENARIOS } from '../../data/strategies';
import type { GameState } from '../../types/game';

interface StrategyAcademyViewProps {
  onLaunchScenario: (state: GameState) => void;
  onExit: () => void;
}

export const StrategyAcademyView: React.FC<StrategyAcademyViewProps> = ({
  onLaunchScenario,
  onExit,
}) => {
  const [tab, setTab] = useState<'articles' | 'training'>('articles');
  const [selectedId, setSelectedId] = useState<number>(1);
  const article = STRATEGY_ARTICLES.find((a) => a.id === selectedId) ?? STRATEGY_ARTICLES[0];

  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', padding: '18px 14px 44px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 16,
        }}
      >
        <div>
          <span style={{ fontSize: 12, color: '#f2ce6e', fontWeight: 700, letterSpacing: 2 }}>
            策略学院 · 15 篇实战精讲与残局训练
          </span>
          <h1 style={{ margin: '4px 0 0', fontFamily: 'var(--font-serif)', fontSize: 26 }}>
            从新手到大富翁宗师的经营之道
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'articles' ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => setTab('articles')}
          >
            15 堂核心策略课
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'training' ? 'btn-gold' : 'btn-ghost'}`}
            onClick={() => setTab('training')}
          >
            策略训练实战局面
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
            返回大厅
          </button>
        </div>
      </div>

      {tab === 'training' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 16,
          }}
        >
          {STRATEGY_SCENARIOS.map((sc) => (
            <div key={sc.id} className="card-surface" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span
                style={{
                  alignSelf: 'flex-start',
                  fontSize: 11.5,
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: 'rgba(212,175,55,0.2)',
                  color: '#f2ce6e',
                  fontWeight: 700,
                }}
              >
                {sc.difficultyLabel}
              </span>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 19 }}>{sc.title}</h2>
              <p style={{ margin: 0, fontSize: 13.5, color: '#cbd5e1', lineHeight: 1.65 }}>
                {sc.summary}
              </p>
              <div
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: 'rgba(14,107,78,0.2)',
                  border: '1px solid rgba(52,211,153,0.3)',
                  fontSize: 12.5,
                  color: '#a7f3d0',
                }}
              >
                训练目标：{sc.goal}
              </div>
              <button
                type="button"
                className="btn btn-gold"
                style={{ marginTop: 'auto' }}
                onClick={() => onLaunchScenario(sc.createState())}
              >
                立即进入此局面实战 →
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 16,
            alignItems: 'start',
          }}
        >
          {/* Left TOC */}
          <div className="card-surface" style={{ padding: 12, maxHeight: '74dvh', overflowY: 'auto' }}>
            <div style={{ fontSize: 12, color: '#94a3b8', padding: '4px 8px 8px', fontWeight: 700 }}>
              策略课程目录（点击阅读）
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {STRATEGY_ARTICLES.map((item) => {
                const active = item.id === article.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: active ? '1px solid #f2ce6e' : '1px solid transparent',
                      background: active ? 'rgba(212,175,55,0.18)' : 'rgba(7,17,30,0.45)',
                      color: '#fcfaf4',
                    }}
                  >
                    <div style={{ fontSize: 10.5, color: '#f2ce6e', marginBottom: 2 }}>
                      {String(item.id).padStart(2, '0')} · {item.tag}
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 700 }}>{item.title}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Article Detail */}
          <div className="card-surface" style={{ padding: 22, gridColumn: 'span 2' }}>
            <span
              style={{
                fontSize: 11.5,
                padding: '3px 10px',
                borderRadius: 999,
                background: 'rgba(212,175,55,0.2)',
                color: '#f2ce6e',
                fontWeight: 700,
              }}
            >
              第 {article.id} 讲 · {article.tag}
            </span>
            <h2 style={{ margin: '10px 0 8px', fontFamily: 'var(--font-serif)', fontSize: 24 }}>
              {article.title}
            </h2>
            <p style={{ margin: '0 0 14px', fontSize: 15, color: '#f7e7b4', lineHeight: 1.6 }}>
              {article.summary}
            </p>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: 12,
                background: 'rgba(7,17,30,0.68)',
                border: '1px solid rgba(212,175,55,0.35)',
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: 11.5, color: '#94a3b8', marginBottom: 4 }}>关键数字对比</div>
              <div className="tabular-nums" style={{ fontSize: 14, fontWeight: 700, color: '#86efac' }}>
                {article.keyNumbers}
              </div>
            </div>

            {article.analysis.map((para, idx) => (
              <p key={idx} style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.75, color: '#e2e8f0' }}>
                {para}
              </p>
            ))}

            {/* Key Board Tiles Visual Strip */}
            <div
              style={{
                margin: '16px 0',
                padding: 14,
                borderRadius: 12,
                background: 'rgba(14, 107, 78, 0.16)',
                border: '1px solid rgba(52, 211, 153, 0.25)',
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: '#6ee7b7', marginBottom: 8 }}>
                棋盘关键地段示意：{article.boardCaption}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {article.boardFocusPositions.map((pos) => {
                  const t = BOARD_TILES[pos];
                  const band = t.colorGroup
                    ? COLOR_GROUP_META[t.colorGroup].hex
                    : t.type === 'railroad'
                      ? '#475569'
                      : '#0e6b4e';
                  return (
                    <div
                      key={pos}
                      style={{
                        background: '#fcfaf4',
                        color: '#121c27',
                        borderRadius: 8,
                        overflow: 'hidden',
                        minWidth: 96,
                        border: '1px solid #d4af37',
                      }}
                    >
                      <div style={{ height: 8, background: band }} />
                      <div style={{ padding: '6px 8px', fontSize: 12 }}>
                        <div style={{ fontWeight: 800 }}>
                          #{pos} {t.shortName}
                        </div>
                        {t.purchasePrice && (
                          <div className="tabular-nums" style={{ fontSize: 11, color: '#475569' }}>
                            标价 ${t.purchasePrice}
                            {t.rentLevels ? ` · 3房 $${t.rentLevels[3]}` : ''}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'rgba(212,175,55,0.14)',
                borderLeft: '4px solid #d4af37',
                fontSize: 13.5,
                color: '#fcfaf4',
              }}
            >
              <strong>宗师锦囊：</strong>
              {article.proTip}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18 }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={article.id <= 1}
                onClick={() => setSelectedId(article.id - 1)}
              >
                ← 上一讲
              </button>
              <button
                type="button"
                className="btn btn-emerald btn-sm"
                onClick={() => setTab('training')}
              >
                去实战训练检验所学
              </button>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                disabled={article.id >= STRATEGY_ARTICLES.length}
                onClick={() => setSelectedId(article.id + 1)}
              >
                下一讲 →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
