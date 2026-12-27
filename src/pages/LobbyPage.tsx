import React from 'react';
import { DiceDisplay } from '../components/Dice/DiceDisplay';
import { TokenIcon } from '../components/Token/TokenIcon';
import type { LifetimeStatistics, SaveSlot } from '../types/game';
import styles from './LobbyPage.module.css';

interface LobbyPageProps {
  autoSave: SaveSlot | null;
  stats: LifetimeStatistics;
  canInstallPwa: boolean;
  isOffline: boolean;
  onQuickStart: () => void;
  onContinueGame: () => void;
  onOpenSetup: (preset: 'single' | 'hotseat' | 'custom') => void;
  onOpenTutorial: () => void;
  onOpenRules: () => void;
  onOpenAcademy: () => void;
  onOpenSettings: () => void;
  onInstallPwa: () => void;
}

export const LobbyPage: React.FC<LobbyPageProps> = ({
  autoSave,
  stats,
  canInstallPwa,
  isOffline,
  onQuickStart,
  onContinueGame,
  onOpenSetup,
  onOpenTutorial,
  onOpenRules,
  onOpenAcademy,
  onOpenSettings,
  onInstallPwa,
}) => {
  const winRate =
    stats.totalGames > 0 ? Math.round((stats.wins / stats.totalGames) * 100) : 0;

  return (
    <div className={styles.lobbyRoot}>
      {/* Subtle architectural city skyline backdrop */}
      <svg className={styles.skylineBg} viewBox="0 0 1200 240" preserveAspectRatio="none">
        <path
          d="M0 240V165h42v-45h38v45h22V90h56v150h18v-95h44v95h20V60h34V32h18v28h30v180h26v-110h54v110h16V76h64v164h28v-130h48v130h24V45h58v195h22v-100h52v100h28V82h66v158h24v-115h46v115h34V66h60v174h32v-90h54v90h54V135h54v105z"
          fill="#d4af37"
        />
      </svg>

      <div className={styles.container}>
        {/* Top Utility Strip */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <TokenIcon token="crown" color="#d4af37" size={26} />
            <span style={{ fontFamily: 'var(--font-serif)', fontWeight: 800, letterSpacing: 2 }}>
              财富帝国 · 大厅
            </span>
            {isOffline && (
              <span
                style={{
                  fontSize: 11,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: 'rgba(14,107,78,0.35)',
                  color: '#86efac',
                }}
              >
                离线单机运行中
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {stats.totalGames > 0 && (
              <span style={{ fontSize: 12, color: '#cbd5e1' }} className="tabular-nums">
                战绩：{stats.totalGames} 局 · 胜率 {winRate}%
              </span>
            )}
            {canInstallPwa && (
              <button type="button" className="btn btn-emerald btn-sm" onClick={onInstallPwa}>
                安装到主屏幕
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenSettings}>
              设置与存档
            </button>
          </div>
        </div>

        {/* Hero Tabletop Showcase */}
        <section className={styles.heroBoardCard}>
          <div>
            <span className={styles.eyebrow}>纯前端离线 PWA · 经典 40 格地产交易桌游</span>
            <h1 className={styles.heroTitle}>财富帝国</h1>
            <div className={styles.heroSubtitle}>FORTUNE EMPIRE</div>
            <p className={styles.heroDesc}>
              还原完整经典大富翁博弈机制：40 格原创都市版图、公开拍卖、均衡建房、银行库存博弈、原子化资产交易、五级本地战略 AI、12 课零基础交互教学与 15 讲策略学院。无需账号，离线畅玩。
            </p>

            <div className={styles.primaryActions}>
              <button type="button" className="btn btn-gold" onClick={onQuickStart}>
                快速开始（1人 vs 3 AI）
              </button>
              {autoSave && (
                <button type="button" className="btn btn-emerald" onClick={onContinueGame}>
                  继续游戏（第 {autoSave.roundNumber} 轮）
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onOpenSetup('custom')}
              >
                自定义游戏
              </button>
            </div>
          </div>

          <div className={styles.tabletopShowcase}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontFamily: 'var(--font-serif)', fontSize: 16 }}>
                典藏桌游实景预览
              </strong>
              <DiceDisplay roll={{ die1: 5, die2: 3, total: 8, isDoubles: false }} size={34} />
            </div>

            <div className={styles.deedStrip}>
              {[
                { name: '琥珀广场', color: '#e07a24', price: '$180', rent: '3房 $550' },
                { name: '港湾广场', color: '#c93838', price: '$240', rent: '3房 $750' },
                { name: '金融中心', color: '#1c3e82', price: '$400', rent: '酒店 $2000' },
              ].map((d) => (
                <div key={d.name} className={styles.miniDeed}>
                  <div className={styles.miniDeedBand} style={{ background: d.color }} />
                  <div className={styles.miniDeedBody}>
                    <div style={{ fontWeight: 800, fontSize: 12 }}>{d.name}</div>
                    <div className="tabular-nums" style={{ fontSize: 11, color: '#475569' }}>
                      {d.price}
                    </div>
                    <div className="tabular-nums" style={{ fontSize: 10, color: '#0e6b4e', fontWeight: 700 }}>
                      {d.rent}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: 6,
                borderTop: '1px dashed rgba(11,25,44,0.2)',
              }}
            >
              <div style={{ display: 'flex', gap: 6 }}>
                {(['crown', 'car', 'sailboat', 'castle', 'diamond', 'airplane'] as const).map((tk, i) => (
                  <span
                    key={tk}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 999,
                      background: ['#c93838', '#1f6feb', '#1e824c', '#d48806', '#7c3aed', '#0f766e'][i],
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <TokenIcon token={tk} color="#fcfaf4" size={14} />
                  </span>
                ))}
              </div>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#0e6b4e' }}>
                8 款原创棋子
              </span>
            </div>
          </div>
        </section>

        {/* Core Play Modes */}
        <section className={styles.modeGrid}>
          <button
            type="button"
            className={styles.modeCard}
            onClick={() => onOpenSetup('single')}
          >
            <span className={styles.modeTag}>SINGLE PLAYER</span>
            <span className={styles.modeTitle}>单人挑战 AI</span>
            <span className={styles.modeDesc}>
              支持 1 人对战 1~5 名本地 AI，提供 Level 1 新手到 Level 5 专家五档真实策略难度。
            </span>
          </button>

          <button
            type="button"
            className={styles.modeCard}
            onClick={() => onOpenSetup('hotseat')}
          >
            <span className={styles.modeTag}>PASS & PLAY</span>
            <span className={styles.modeTitle}>多人同屏对战</span>
            <span className={styles.modeDesc}>
              2~6 名好友在同一台设备轮流掷骰谈判，也支持真人与 AI 自由混编组队。
            </span>
          </button>

          <button type="button" className={styles.modeCard} onClick={onOpenAcademy}>
            <span className={styles.modeTag}>STRATEGY LAB</span>
            <span className={styles.modeTitle}>策略学院与残局训练</span>
            <span className={styles.modeDesc}>
              15 篇量化策略精讲 + 3 套预设实战残局（垄断争夺、抵押翻盘、房屋库存封锁）。
            </span>
          </button>
        </section>

        {/* Learning & Utility Strip */}
        <section className={styles.studyBar}>
          <button type="button" className={styles.studyBtn} onClick={onOpenTutorial}>
            <div style={{ fontSize: 11, color: '#86efac', fontWeight: 700 }}>12 课时交互演练</div>
            <div style={{ fontSize: 16, fontWeight: 800, marginTop: 3 }}>零基础新手教学</div>
            <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 3 }}>
              手把手教你买地、收租、建房、交易与避坑
            </div>
          </button>

          <button type="button" className={styles.studyBtn} onClick={onOpenRules}>
            <div style={{ fontSize: 11, color: '#f2ce6e', fontWeight: 700 }}>支持关键词秒查</div>
            <div style={{ fontSize: 16, fontWeight: 800, marginTop: 3 }}>完整规则百科</div>
            <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 3 }}>
              清晰区分经典规则、家庭规则与扩展规则
            </div>
          </button>

          <button type="button" className={styles.studyBtn} onClick={onOpenSettings}>
            <div style={{ fontSize: 11, color: '#93c5fd', fontWeight: 700 }}>本地持久化与 JSON</div>
            <div style={{ fontSize: 16, fontWeight: 800, marginTop: 3 }}>存档与战绩统计</div>
            <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 3 }}>
              管理自动/手动存档、导入导出与个人胜率
            </div>
          </button>

          <div
            className={styles.studyBtn}
            style={{ opacity: 0.78, cursor: 'default', borderStyle: 'dashed' }}
          >
            <div style={{ fontSize: 11, color: '#cbd5e1', fontWeight: 700 }}>架构已预留 · 非虚假房间</div>
            <div style={{ fontSize: 16, fontWeight: 800, marginTop: 3 }}>跨设备联机扩展</div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
              已解耦网络同步接口，纯静态站优先保障离线单机与同屏体验
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
