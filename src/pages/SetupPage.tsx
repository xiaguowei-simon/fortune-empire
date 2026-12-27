import React, { useState } from 'react';
import { TokenIcon } from '../components/Token/TokenIcon';
import {
  ALL_TOKENS,
  DEFAULT_CLASSIC_RULES,
  DEFAULT_PLAYER_COLORS,
} from '../engine/gameState';
import type { AIDifficulty, GameRulesConfig, PlayerSetupConfig } from '../types/game';

interface SetupPageProps {
  initialPreset: 'single' | 'hotseat' | 'custom';
  defaultHints: boolean;
  defaultSound: boolean;
  defaultAnimations: boolean;
  onStartGame: (players: PlayerSetupConfig[], rules: GameRulesConfig) => void;
  onBack: () => void;
}

const AI_NAMES = ['阿尔法资本', '翡翠大亨', '维港巨子', '星辰领主', '金桂顾问'];
const AI_LEVEL_LABELS: Record<AIDifficulty, string> = {
  1: 'Lv.1 新手',
  2: 'Lv.2 普通',
  3: 'Lv.3 进阶',
  4: 'Lv.4 高手',
  5: 'Lv.5 专家',
};

function makePlayersForPreset(preset: 'single' | 'hotseat' | 'custom'): PlayerSetupConfig[] {
  if (preset === 'hotseat') {
    return [
      { name: '玩家 1', isAI: false, aiDifficulty: 3, token: 'crown', color: DEFAULT_PLAYER_COLORS[0] },
      { name: '玩家 2', isAI: false, aiDifficulty: 3, token: 'car', color: DEFAULT_PLAYER_COLORS[1] },
    ];
  }
  return [
    { name: '大亨（你）', isAI: false, aiDifficulty: 3, token: 'crown', color: DEFAULT_PLAYER_COLORS[0] },
    { name: AI_NAMES[0], isAI: true, aiDifficulty: 2, token: 'car', color: DEFAULT_PLAYER_COLORS[1] },
    { name: AI_NAMES[1], isAI: true, aiDifficulty: 3, token: 'sailboat', color: DEFAULT_PLAYER_COLORS[2] },
    { name: AI_NAMES[2], isAI: true, aiDifficulty: 4, token: 'castle', color: DEFAULT_PLAYER_COLORS[3] },
  ];
}

export const SetupPage: React.FC<SetupPageProps> = ({
  initialPreset,
  defaultHints,
  defaultSound,
  defaultAnimations,
  onStartGame,
  onBack,
}) => {
  const [players, setPlayers] = useState<PlayerSetupConfig[]>(() =>
    makePlayersForPreset(initialPreset)
  );
  const [rules, setRules] = useState<GameRulesConfig>({
    ...DEFAULT_CLASSIC_RULES,
    showBeginnerHints: defaultHints,
    enableSound: defaultSound,
    enableAnimations: defaultAnimations,
  });

  const updatePlayer = (index: number, patch: Partial<PlayerSetupConfig>) => {
    setPlayers((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  const setPlayerCount = (count: number) => {
    setPlayers((prev) => {
      if (count <= prev.length) return prev.slice(0, count);
      const next = [...prev];
      while (next.length < count) {
        const idx = next.length;
        const isAI = initialPreset !== 'hotseat';
        next.push({
          name: isAI ? AI_NAMES[(idx - 1) % AI_NAMES.length] : `玩家 ${idx + 1}`,
          isAI,
          aiDifficulty: 3,
          token: ALL_TOKENS[idx % ALL_TOKENS.length].id,
          color: DEFAULT_PLAYER_COLORS[idx % DEFAULT_PLAYER_COLORS.length],
        });
      }
      return next;
    });
  };

  const applyQuickCombo = (humans: number, ais: number, aiDiff: AIDifficulty = 3) => {
    const total = Math.min(6, Math.max(2, humans + ais));
    const list: PlayerSetupConfig[] = [];
    for (let i = 0; i < total; i += 1) {
      const isAI = i >= humans;
      list.push({
        name: isAI ? AI_NAMES[(i - humans) % AI_NAMES.length] : humans === 1 ? '大亨（你）' : `玩家 ${i + 1}`,
        isAI,
        aiDifficulty: aiDiff,
        token: ALL_TOKENS[i % ALL_TOKENS.length].id,
        color: DEFAULT_PLAYER_COLORS[i % DEFAULT_PLAYER_COLORS.length],
      });
    }
    setPlayers(list);
  };

  const applyRuleMode = (mode: 'classic' | 'casual') => {
    if (mode === 'classic') {
      setRules((prev) => ({
        ...DEFAULT_CLASSIC_RULES,
        showBeginnerHints: prev.showBeginnerHints,
        enableSound: prev.enableSound,
        enableAnimations: prev.enableAnimations,
      }));
    } else {
      setRules((prev) => ({
        ...prev,
        mode: 'casual',
      }));
    }
  };

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '18px 14px 48px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          gap: 10,
        }}
      >
        <div>
          <span style={{ fontSize: 12, color: '#f2ce6e', fontWeight: 700, letterSpacing: 2 }}>
            开局配置 · 规则开局后锁定
          </span>
          <h1 style={{ margin: '4px 0 0', fontFamily: 'var(--font-serif)', fontSize: 26 }}>
            自定义对局与玩家席位
          </h1>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
          返回大厅
        </button>
      </div>

      {/* Quick Combination Presets */}
      <div className="card-surface" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#f2ce6e', marginBottom: 10 }}>
          快捷人数与混编组合（2～6 人）
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyQuickCombo(1, 1, 2)}>
            1人 + 1 AI
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyQuickCombo(1, 2, 3)}>
            1人 + 2 AI
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyQuickCombo(1, 3, 3)}>
            1人 + 3 AI
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyQuickCombo(1, 5, 4)}>
            1人 + 5 AI（六人混战）
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyQuickCombo(2, 0)}>
            2 真人同屏
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyQuickCombo(4, 0)}>
            4 真人同屏
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyQuickCombo(2, 2, 3)}>
            2 真人 + 2 AI
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => applyQuickCombo(3, 1, 3)}>
            3 真人 + 1 AI
          </button>
        </div>

        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 13, color: '#cbd5e1' }}>总玩家数：</span>
          {[2, 3, 4, 5, 6].map((n) => (
            <button
              key={n}
              type="button"
              className={`btn btn-sm ${players.length === n ? 'btn-gold' : 'btn-ghost'}`}
              onClick={() => setPlayerCount(n)}
            >
              {n} 人
            </button>
          ))}
        </div>
      </div>

      {/* Player Roster Cards */}
      <div className="card-surface" style={{ padding: 16, marginBottom: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#f2ce6e', marginBottom: 10 }}>
          玩家名称、棋子形象与 AI 难度
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {players.map((p, idx) => (
            <div
              key={idx}
              style={{
                padding: 12,
                borderRadius: 12,
                background: 'rgba(7, 17, 30, 0.65)',
                border: '1px solid rgba(255,255,255,0.1)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 10,
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 999,
                    background: p.color,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <TokenIcon token={p.token} color="#fcfaf4" size={18} />
                </span>
                <input
                  type="text"
                  value={p.name}
                  maxLength={14}
                  onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '7px 9px',
                    borderRadius: 8,
                    border: '1px solid rgba(212,175,55,0.35)',
                    background: '#0b192c',
                    color: '#fcfaf4',
                    fontSize: 13.5,
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${!p.isAI ? 'btn-emerald' : 'btn-ghost'}`}
                  onClick={() => updatePlayer(idx, { isAI: false })}
                >
                  真人
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${p.isAI ? 'btn-gold' : 'btn-ghost'}`}
                  onClick={() => updatePlayer(idx, { isAI: true })}
                >
                  AI 对手
                </button>
              </div>

              <select
                value={p.token}
                onChange={(e) => updatePlayer(idx, { token: e.target.value as PlayerSetupConfig['token'] })}
                style={{
                  padding: '7px 9px',
                  borderRadius: 8,
                  border: '1px solid rgba(212,175,55,0.3)',
                  background: '#0b192c',
                  color: '#fcfaf4',
                  fontSize: 13,
                }}
              >
                {ALL_TOKENS.map((tk) => (
                  <option key={tk.id} value={tk.id}>
                    棋子：{tk.label}
                  </option>
                ))}
              </select>

              {p.isAI ? (
                <select
                  value={p.aiDifficulty}
                  onChange={(e) =>
                    updatePlayer(idx, { aiDifficulty: Number(e.target.value) as AIDifficulty })
                  }
                  style={{
                    padding: '7px 9px',
                    borderRadius: 8,
                    border: '1px solid rgba(212,175,55,0.3)',
                    background: '#0b192c',
                    color: '#f2ce6e',
                    fontSize: 13,
                  }}
                >
                  {([1, 2, 3, 4, 5] as AIDifficulty[]).map((lv) => (
                    <option key={lv} value={lv}>
                      {AI_LEVEL_LABELS[lv]}
                    </option>
                  ))}
                </select>
              ) : (
                <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                  {DEFAULT_PLAYER_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updatePlayer(idx, { color: hex })}
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 999,
                        background: hex,
                        border: p.color === hex ? '2px solid #fcfaf4' : '1px solid transparent',
                      }}
                      aria-label={`选择颜色 ${hex}`}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Game Rules Configuration */}
      <div className="card-surface" style={{ padding: 16, marginBottom: 20 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: '#f2ce6e' }}>
            规则模式（经典默认 / 休闲可定制）
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`btn btn-sm ${rules.mode === 'classic' ? 'btn-gold' : 'btn-ghost'}`}
              onClick={() => applyRuleMode('classic')}
            >
              经典模式（严格标准规则）
            </button>
            <button
              type="button"
              className={`btn btn-sm ${rules.mode === 'casual' ? 'btn-emerald' : 'btn-ghost'}`}
              onClick={() => applyRuleMode('casual')}
            >
              休闲模式（自定义规则）
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
            fontSize: 13,
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span style={{ color: '#94a3b8' }}>初始资金</span>
            <select
              disabled={rules.mode === 'classic'}
              value={rules.startingCash}
              onChange={(e) => setRules({ ...rules, startingCash: Number(e.target.value) })}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                background: '#07111e',
                color: '#fcfaf4',
                border: '1px solid rgba(212,175,55,0.3)',
              }}
            >
              <option value={1000}>$1000（紧凑高压）</option>
              <option value={1500}>$1500（经典标准）</option>
              <option value={2000}>$2000（宽裕发育）</option>
              <option value={2500}>$2500（富豪开局）</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span style={{ color: '#94a3b8' }}>经过起点奖励</span>
            <select
              disabled={rules.mode === 'classic'}
              value={rules.goSalary}
              onChange={(e) => setRules({ ...rules, goSalary: Number(e.target.value) })}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                background: '#07111e',
                color: '#fcfaf4',
                border: '1px solid rgba(212,175,55,0.3)',
              }}
            >
              <option value={200}>$200（经典标准）</option>
              <option value={300}>$300（加速资金）</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span style={{ color: '#94a3b8' }}>回合上限（按净资产结算）</span>
            <select
              disabled={rules.mode === 'classic'}
              value={rules.maxRounds ?? 0}
              onChange={(e) => {
                const v = Number(e.target.value);
                setRules({ ...rules, maxRounds: v === 0 ? null : v });
              }}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                background: '#07111e',
                color: '#fcfaf4',
                border: '1px solid rgba(212,175,55,0.3)',
              }}
            >
              <option value={0}>不限回合（直至破产决胜）</option>
              <option value={20}>20 轮快赛</option>
              <option value={35}>35 轮中局赛</option>
              <option value={50}>50 轮长盘赛</option>
            </select>
          </label>
        </div>

        <div
          style={{
            marginTop: 14,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 10,
            fontSize: 13,
          }}
        >
          {[
            { key: 'enableTrading', label: '启用玩家交易', classicLocked: true },
            { key: 'enableAuctions', label: '启用弃购公开拍卖', classicLocked: true },
            { key: 'enableBuildingInventory', label: '启用 32房/12酒店库存限制', classicLocked: true },
            { key: 'enableJailRules', label: '启用经典监狱规则', classicLocked: true },
            { key: 'freeParkingJackpot', label: '家庭规则：免费停车税费奖池', classicLocked: true },
            { key: 'quickMode', label: '快速模式（开局随机发 1 块地）', classicLocked: true },
            { key: 'showBeginnerHints', label: '开启实时新手策略提示', classicLocked: false },
            { key: 'enableSound', label: '开启本地合成桌游音效', classicLocked: false },
          ].map((item) => (
            <label
              key={item.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                opacity: rules.mode === 'classic' && item.classicLocked ? 0.65 : 1,
              }}
            >
              <input
                type="checkbox"
                disabled={rules.mode === 'classic' && item.classicLocked}
                checked={Boolean(rules[item.key as keyof GameRulesConfig])}
                onChange={(e) =>
                  setRules({ ...rules, [item.key]: e.target.checked })
                }
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <button
          type="button"
          className="btn btn-gold"
          style={{ flex: 1, padding: '14px 20px', fontSize: 16 }}
          onClick={() => onStartGame(players, rules)}
        >
          确认配置并开始《财富帝国》
        </button>
      </div>
    </div>
  );
};
