import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { computeNextAIAction, getActiveAIActorId } from '../ai/aiPlayer';
import { AssetManager } from '../components/AssetManager/AssetManager';
import { AuctionPanel } from '../components/AuctionPanel/AuctionPanel';
import { GameBoard } from '../components/Board/GameBoard';
import { CardModal } from '../components/CardModal/CardModal';
import { GameOverModal } from '../components/GameOverModal/GameOverModal';
import { JailPanel } from '../components/JailPanel/JailPanel';
import { PlayerPanel } from '../components/PlayerPanel/PlayerPanel';
import { PropertyCard } from '../components/PropertyCard/PropertyCard';
import { TokenIcon } from '../components/Token/TokenIcon';
import { TradePanel } from '../components/TradePanel/TradePanel';
import { getTileAt } from '../data/board';
import { dispatchGameAction, type GameAction } from '../engine/gameEngine';
import { getCurrentPlayer, getPlayerById } from '../engine/gameState';
import { getOwnedColorGroups } from '../engine/property';
import { canInitiateTrade, canManageAssets } from '../engine/validation';
import {
  exportSaveToJson,
  type GlobalAppSettings,
  saveAutoGame,
  saveManualGame,
} from '../storage/saveManager';
import { recordCompletedGame } from '../storage/statistics';
import type { GameState } from '../types/game';
import { playSound } from '../utils/sound';
import styles from './GamePage.module.css';

interface GamePageProps {
  initialState: GameState;
  settings: GlobalAppSettings;
  onExitToLobby: () => void;
  onPlayAgain: () => void;
  onOpenRulesOverlay: () => void;
}

function getBeginnerHint(state: GameState): string | null {
  const player = getCurrentPlayer(state);
  if (!player || player.isAI) return null;

  if (state.phase === 'determine_order') {
    return '点击「掷骰决定先手」，点数最大者率先开始第 1 回合。';
  }
  if (state.phase === 'debt_resolution' && state.pendingDebt) {
    return `现金不足 $${state.pendingDebt.amount}！请先打开「资产管理」抵押闲置地产或卖房筹资，凑齐后再点「清偿债务」。`;
  }
  if (state.phase === 'purchase_decision' && state.pendingPurchasePosition !== null) {
    const tile = getTileAt(state.pendingPurchasePosition);
    if (tile.colorGroup === 'orange' || tile.colorGroup === 'red') {
      return `「${tile.name}」位于全盘最高频黄金商业带，强烈建议购入！`;
    }
    return `前期购入地产可积累谈判筹码；若放弃，将立刻进入全员公开拍卖。`;
  }
  if (state.phase === 'turn_end') {
    const groups = getOwnedColorGroups(state, player.id);
    if (groups.length > 0 && player.cash >= 200) {
      return '你已拥有完整颜色组，点击「资产管理」可开始均衡建房收重租！';
    }
    return '本回合结算完成，可以管理资产、发起交易，或直接点击「结束回合」。';
  }
  if (state.phase === 'extra_roll') {
    return '掷出对子！完成资产调整后请继续点击「再掷一次」。';
  }
  return null;
}

export const GamePage: React.FC<GamePageProps> = ({
  initialState,
  settings,
  onExitToLobby,
  onPlayAgain,
  onOpenRulesOverlay,
}) => {
  const [state, setState] = useState<GameState>(initialState);
  const [isRollingAnim, setIsRollingAnim] = useState(false);
  const [selectedTilePos, setSelectedTilePos] = useState<number | null>(null);
  const [showAssets, setShowAssets] = useState(false);
  const [showTradeComposer, setShowTradeComposer] = useState(false);
  const [showMobilePlayers, setShowMobilePlayers] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [aiPaused, setAiPaused] = useState(false);
  const [logTab, setLogTab] = useState<'events' | 'ledger'>('events');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist auto-save on every state update & record lifetime stats on game_over
  useEffect(() => {
    if (state.phase === 'game_over') {
      recordCompletedGame(state);
      playSound('victory');
    } else {
      saveAutoGame(state);
    }
  }, [state]);

  const applyAction = useCallback(
    (action: GameAction, thought?: string | null) => {
      if (action.type === 'ROLL_DICE' || action.type === 'JAIL_ROLL_DOUBLES' || action.type === 'ROLL_FOR_ORDER') {
        playSound('dice');
        if (settings.enableAnimations) {
          setIsRollingAnim(true);
          window.setTimeout(() => setIsRollingAnim(false), 260);
        }
      } else if (action.type === 'BUY_PROPERTY') {
        playSound('buy');
      } else if (action.type === 'BUILD_HOUSE') {
        playSound('build');
      } else if (action.type === 'AUCTION_BID') {
        playSound('auction');
      } else if (action.type === 'RESOLVE_CARD') {
        playSound('card');
      } else if (action.type === 'DECLARE_BANKRUPTCY') {
        playSound('bankrupt');
      } else if (action.type === 'SETTLE_DEBT' || action.type === 'MORTGAGE_PROPERTY') {
        playSound('coin');
      }

      setState((prev) => {
        const res = dispatchGameAction(prev, action);
        if (!res.ok) {
          if (res.error) showToast(res.error);
          return prev;
        }
        if (thought !== undefined) {
          res.state.aiThought = thought;
        }
        return res.state;
      });
    },
    [settings.enableAnimations, showToast]
  );

  // Automated AI execution loop
  const activeAIActorId = useMemo(() => getActiveAIActorId(state), [state]);
  useEffect(() => {
    if (!activeAIActorId || aiPaused || state.phase === 'game_over') return;

    const timer = window.setTimeout(() => {
      const dec = computeNextAIAction(state, activeAIActorId);
      applyAction(dec.action, dec.thought);
    }, settings.aiSpeedMs);

    return () => window.clearTimeout(timer);
  }, [activeAIActorId, aiPaused, settings.aiSpeedMs, state, applyAction]);

  const currentPlayer = getCurrentPlayer(state);
  const debtPlayer =
    state.pendingDebt ? getPlayerById(state, state.pendingDebt.debtorId) : undefined;
  const activeActorForAssets =
    state.phase === 'debt_resolution' && debtPlayer ? debtPlayer : currentPlayer;

  const isHumanTurn =
    !activeAIActorId &&
    state.phase !== 'game_over' &&
    (!currentPlayer.isAI || state.phase === 'determine_order' || state.phase === 'auction' || state.phase === 'trade_negotiation' || state.phase === 'debt_resolution');

  const canAssets =
    !activeActorForAssets.isAI && canManageAssets(state, activeActorForAssets.id).ok;
  const canTrade =
    !activeActorForAssets.isAI && canInitiateTrade(state, activeActorForAssets.id).ok;

  const beginnerHint = getBeginnerHint(state);

  const handleManualSave = () => {
    const slot = saveManualGame(state);
    showToast(`已手动保存：${slot.name}`);
    setShowMenu(false);
  };

  const handleExportJson = () => {
    const json = exportSaveToJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fortune-empire-r${state.roundNumber}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出 JSON 存档文件');
    setShowMenu(false);
  };

  const renderPrimaryTurnButton = (fullWidth = false) => {
    const style = fullWidth ? { flex: 1 } : undefined;
    if (state.phase === 'determine_order') {
      return (
        <button
          type="button"
          className="btn btn-gold"
          style={style}
          onClick={() => applyAction({ type: 'ROLL_FOR_ORDER' })}
        >
          {state.tiedOrderPlayerIds.length < state.players.length ? '平局重掷决定先手' : '掷骰决定先后顺序'}
        </button>
      );
    }

    if (activeAIActorId) {
      return (
        <button
          type="button"
          className="btn btn-ghost"
          style={style}
          onClick={() => setAiPaused((p) => !p)}
        >
          {aiPaused ? '继续 AI 行动' : `AI 思考中 (${getPlayerById(state, activeAIActorId)?.name})`}
        </button>
      );
    }

    if (state.phase === 'turn_start') {
      return (
        <button
          type="button"
          className="btn btn-gold"
          style={style}
          onClick={() => applyAction({ type: 'ROLL_DICE' })}
        >
          掷骰子
        </button>
      );
    }

    if (state.phase === 'extra_roll') {
      return (
        <button
          type="button"
          className="btn btn-gold"
          style={style}
          onClick={() => applyAction({ type: 'ROLL_DICE' })}
        >
          对子奖励 · 再掷一次
        </button>
      );
    }

    if (state.phase === 'turn_end') {
      return (
        <button
          type="button"
          className="btn btn-emerald"
          style={style}
          onClick={() => applyAction({ type: 'END_TURN' })}
        >
          结束本回合
        </button>
      );
    }

    if (state.phase === 'debt_resolution' && state.pendingDebt && debtPlayer && !debtPlayer.isAI) {
      const canPay = debtPlayer.cash >= state.pendingDebt.amount;
      return canPay ? (
        <button
          type="button"
          className="btn btn-gold"
          style={style}
          onClick={() => applyAction({ type: 'SETTLE_DEBT' })}
        >
          清偿欠款 (${state.pendingDebt.amount})
        </button>
      ) : (
        <button
          type="button"
          className="btn btn-danger"
          style={style}
          onClick={() => setShowAssets(true)}
        >
          筹资还债 (差 ${state.pendingDebt.amount - debtPlayer.cash})
        </button>
      );
    }

    return (
      <button type="button" className="btn btn-ghost" style={style} disabled>
        请先完成当前弹窗决策
      </button>
    );
  };

  return (
    <div className={styles.gameShell}>
      {/* Sticky Top Bar */}
      <header className={styles.topBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <TokenIcon token="crown" color="#d4af37" size={20} />
          <strong style={{ fontFamily: 'var(--font-serif)', fontSize: 16, letterSpacing: 1 }}>
            财富帝国
          </strong>
          <span
            className="tabular-nums"
            style={{
              fontSize: 11.5,
              padding: '2px 8px',
              borderRadius: 999,
              background: 'rgba(212,175,55,0.18)',
              color: '#f2ce6e',
            }}
          >
            第 {state.roundNumber} 轮 · 回合 {state.turnNumber}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onOpenRulesOverlay}
          >
            查规则
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowMenu(true)}
          >
            菜单 / 存档
          </button>
        </div>
      </header>

      {state.scenarioTitle && (
        <div className={styles.scenarioBanner}>
          <strong>{state.scenarioTitle}</strong> — {state.scenarioGoal}
        </div>
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 'calc(58px + var(--safe-top))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 95,
            background: '#0b192c',
            border: '1px solid #d4af37',
            color: '#f7e7b4',
            padding: '8px 16px',
            borderRadius: 999,
            fontSize: 13,
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
          }}
        >
          {toast}
        </div>
      )}

      {/* Main 3-Column Desktop / Stacked Mobile Arena */}
      <main className={styles.mainLayout}>
        {/* Left Sidebar (Desktop) */}
        <aside className={styles.leftCol}>
          <PlayerPanel state={state} onInspectPlayerTile={setSelectedTilePos} />
        </aside>

        {/* Center Board */}
        <section className={styles.centerCol}>
          {/* Compact Mobile Player Strip */}
          <div className={styles.mobilePlayersStrip}>
            {state.players.map((p, i) => {
              const active = i === state.currentPlayerIndex;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setShowMobilePlayers(true)}
                  style={{
                    flexShrink: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 10px',
                    borderRadius: 999,
                    background: active ? 'rgba(212,175,55,0.22)' : 'rgba(11,25,44,0.85)',
                    border: active ? '1.5px solid #f2ce6e' : '1px solid rgba(255,255,255,0.14)',
                    color: '#fcfaf4',
                    fontSize: 12,
                    opacity: p.isBankrupt ? 0.4 : 1,
                  }}
                >
                  <span
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 999,
                      background: p.color,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <TokenIcon token={p.token} color="#fff" size={11} />
                  </span>
                  <span style={{ fontWeight: 700 }}>{p.name.slice(0, 5)}</span>
                  <span className="tabular-nums" style={{ color: '#f2ce6e', fontWeight: 700 }}>
                    ${p.cash}
                  </span>
                </button>
              );
            })}
          </div>

          <GameBoard
            state={state}
            isRollingDice={isRollingAnim}
            selectedTilePosition={selectedTilePos}
            onSelectTile={setSelectedTilePos}
            beginnerHint={beginnerHint}
          />
        </section>

        {/* Right Controls & Event Logs */}
        <aside className={styles.rightCol}>
          {/* Active Turn / Debt / Jail Controls */}
          {state.phase === 'jail_decision' && !currentPlayer.isAI ? (
            <JailPanel
              player={currentPlayer}
              onPayBail={() => applyAction({ type: 'JAIL_PAY_BAIL' })}
              onUseCard={() => applyAction({ type: 'JAIL_USE_CARD' })}
              onRollDoubles={() => applyAction({ type: 'JAIL_ROLL_DOUBLES' })}
              onOpenAssets={() => setShowAssets(true)}
            />
          ) : state.phase === 'debt_resolution' && state.pendingDebt && debtPlayer && !debtPlayer.isAI ? (
            <div
              className="card-surface"
              style={{ padding: 14, borderColor: 'rgba(220, 76, 76, 0.7)' }}
            >
              <div style={{ fontWeight: 800, fontSize: 15, color: '#fca5a5', marginBottom: 4 }}>
                紧急债务清算 · {debtPlayer.name}
              </div>
              <p style={{ margin: '0 0 10px', fontSize: 12.5, color: '#e2e8f0', lineHeight: 1.55 }}>
                需支付 <strong className="tabular-nums">${state.pendingDebt.amount}</strong>（
                {state.pendingDebt.reason}），当前现金{' '}
                <strong className="tabular-nums" style={{ color: '#f2ce6e' }}>
                  ${debtPlayer.cash}
                </strong>
                。请通过卖房、抵押或交易筹资，若无力偿还请宣告破产。
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  disabled={debtPlayer.cash < state.pendingDebt.amount}
                  onClick={() => applyAction({ type: 'SETTLE_DEBT' })}
                >
                  清偿欠款 (${state.pendingDebt.amount})
                </button>
                <button
                  type="button"
                  className="btn btn-emerald btn-sm"
                  onClick={() => setShowAssets(true)}
                >
                  卖房 / 抵押筹资
                </button>
                {state.rules.enableTrading && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowTradeComposer(true)}
                  >
                    紧急交易
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => applyAction({ type: 'DECLARE_BANKRUPTCY', playerId: debtPlayer.id })}
                >
                  宣告破产
                </button>
              </div>
            </div>
          ) : (
            <div className={`card-surface ${styles.actionCard}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: '#f2ce6e', fontWeight: 700, letterSpacing: 1 }}>
                  回合控制台
                </span>
                <span style={{ fontSize: 11.5, color: '#94a3b8' }}>
                  {state.rules.mode === 'classic' ? '经典模式' : '休闲模式'}
                </span>
              </div>

              {renderPrimaryTurnButton()}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={!canAssets}
                  onClick={() => setShowAssets(true)}
                >
                  资产与建房
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={!canTrade}
                  onClick={() => setShowTradeComposer(true)}
                >
                  发起交易
                </button>
              </div>

              {state.phase === 'determine_order' && state.orderRolls.length > 0 && (
                <div style={{ fontSize: 12, color: '#cbd5e1', background: 'rgba(7,17,30,0.6)', padding: 8, borderRadius: 8 }}>
                  最近先手点数：
                  {state.orderRolls
                    .map((r) => `${getPlayerById(state, r.playerId)?.name} (${r.roll.total})`)
                    .join(' · ')}
                </div>
              )}
            </div>
          )}

          {/* Event Log & Unified Financial Ledger */}
          <div className="card-surface" style={{ padding: 14 }}>
            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              <button
                type="button"
                className={`btn btn-sm ${logTab === 'events' ? 'btn-gold' : 'btn-ghost'}`}
                style={{ flex: 1 }}
                onClick={() => setLogTab('events')}
              >
                对局动态 ({state.logs.length})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${logTab === 'ledger' ? 'btn-gold' : 'btn-ghost'}`}
                style={{ flex: 1 }}
                onClick={() => setLogTab('ledger')}
              >
                资金账本 ({state.ledger.length})
              </button>
            </div>

            {logTab === 'events' ? (
              <div className={styles.logList}>
                {state.logs.slice(0, 40).map((entry) => (
                  <div key={entry.id} className={styles.logRow}>
                    <span style={{ color: '#94a3b8', marginRight: 5 }}>#{entry.turn}</span>
                    {entry.text}
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.logList}>
                {state.ledger.length === 0 ? (
                  <div style={{ color: '#64748b', textAlign: 'center', padding: 12 }}>
                    暂无资金往来记录
                  </div>
                ) : (
                  state.ledger.slice(0, 40).map((tx) => {
                    const fromName =
                      tx.from === 'bank' ? '银行' : getPlayerById(state, tx.from)?.name ?? tx.from;
                    const toName =
                      tx.to === 'bank' ? '银行' : getPlayerById(state, tx.to)?.name ?? tx.to;
                    return (
                      <div key={tx.id} className={styles.logRow}>
                        <div className="tabular-nums" style={{ fontWeight: 700, color: '#f2ce6e' }}>
                          {fromName} → {toName} · ${tx.amount}
                        </div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>
                          #{tx.turn} {tx.reason}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* Fixed Bottom Thumb-Zone Bar on Mobile */}
      <div className={styles.mobileDock}>
        {renderPrimaryTurnButton(true)}
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={!canAssets}
          onClick={() => setShowAssets(true)}
        >
          资产
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={!canTrade}
          onClick={() => setShowTradeComposer(true)}
        >
          交易
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setShowMobilePlayers(true)}
        >
          玩家
        </button>
      </div>

      {/* Purchase Decision Modal (Human Only) */}
      {state.phase === 'purchase_decision' &&
        state.pendingPurchasePosition !== null &&
        !currentPlayer.isAI && (
          <div className="modal-backdrop">
            <div style={{ width: '100%', maxWidth: 420 }}>
              <PropertyCard
                state={state}
                position={state.pendingPurchasePosition}
                isPurchasePrompt
                canAffordPurchase={
                  currentPlayer.cash >=
                  (getTileAt(state.pendingPurchasePosition).purchasePrice ?? 0)
                }
                onBuy={() => applyAction({ type: 'BUY_PROPERTY' })}
                onDecline={() => applyAction({ type: 'DECLINE_PROPERTY' })}
              />
            </div>
          </div>
        )}

      {/* Auction Modal */}
      {state.phase === 'auction' && state.auction && (
        <AuctionPanel
          state={state}
          onBid={(playerId, amount) => applyAction({ type: 'AUCTION_BID', playerId, amount })}
          onPass={(playerId) => applyAction({ type: 'AUCTION_PASS', playerId })}
        />
      )}

      {/* Card Modal */}
      {state.phase === 'card_event' && state.activeCard && (
        <CardModal
          card={state.activeCard}
          playerName={currentPlayer.name}
          isAI={currentPlayer.isAI}
          onConfirm={() => applyAction({ type: 'RESOLVE_CARD' })}
        />
      )}

      {/* Trade Negotiation Modal (Incoming or Composer) */}
      {(showTradeComposer || state.phase === 'trade_negotiation') && (
        <TradePanel
          state={state}
          fromPlayerId={activeActorForAssets.id}
          onPropose={(offer) => {
            applyAction({ type: 'PROPOSE_TRADE', offer });
            setShowTradeComposer(false);
          }}
          onAcceptIncoming={() => applyAction({ type: 'ACCEPT_TRADE' })}
          onRejectIncoming={() => applyAction({ type: 'REJECT_TRADE', reason: '玩家拒绝' })}
          onClose={() => setShowTradeComposer(false)}
        />
      )}

      {/* Asset Manager Modal */}
      {showAssets && (
        <AssetManager
          state={state}
          playerId={activeActorForAssets.id}
          onBuild={(position) =>
            applyAction({ type: 'BUILD_HOUSE', playerId: activeActorForAssets.id, position })
          }
          onSellBuilding={(position) =>
            applyAction({ type: 'SELL_BUILDING', playerId: activeActorForAssets.id, position })
          }
          onMortgage={(position) =>
            applyAction({ type: 'MORTGAGE_PROPERTY', playerId: activeActorForAssets.id, position })
          }
          onUnmortgage={(position) =>
            applyAction({
              type: 'UNMORTGAGE_PROPERTY',
              playerId: activeActorForAssets.id,
              position,
            })
          }
          onClose={() => setShowAssets(false)}
        />
      )}

      {/* Inspect Any Board Tile */}
      {selectedTilePos !== null && (
        <div className="modal-backdrop" onClick={() => setSelectedTilePos(null)}>
          <div style={{ width: '100%', maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <PropertyCard
              state={state}
              position={selectedTilePos}
              onClose={() => setSelectedTilePos(null)}
            />
          </div>
        </div>
      )}

      {/* Mobile Players Drawer */}
      {showMobilePlayers && (
        <div className="modal-backdrop" onClick={() => setShowMobilePlayers(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong style={{ fontSize: 16 }}>全场玩家资产</strong>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowMobilePlayers(false)}
              >
                关闭
              </button>
            </div>
            <PlayerPanel
              state={state}
              onInspectPlayerTile={(pos) => {
                setShowMobilePlayers(false);
                setSelectedTilePos(pos);
              }}
            />
          </div>
        </div>
      )}

      {/* In-Game Menu Modal */}
      {showMenu && (
        <div className="modal-backdrop" onClick={() => setShowMenu(false)}>
          <div className="modal-sheet" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: '0 0 12px', fontFamily: 'var(--font-serif)', fontSize: 20 }}>
              对局菜单与存档
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button type="button" className="btn btn-emerald" onClick={handleManualSave}>
                保存当前进度到手动存档槽
              </button>
              <button type="button" className="btn btn-ghost" onClick={handleExportJson}>
                导出本局存档为 JSON 文件
              </button>
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => {
                  setShowMenu(false);
                  applyAction({ type: 'FINISH_EARLY' });
                }}
              >
                提前结束并按总净资产结算排名
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  setShowMenu(false);
                  onExitToLobby();
                }}
              >
                返回大厅（已自动保存进度）
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowMenu(false)}
              >
                继续对局
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {state.phase === 'game_over' && (
        <GameOverModal
          state={state}
          onPlayAgain={onPlayAgain}
          onReturnLobby={onExitToLobby}
        />
      )}

      {/* Hidden status indicator for accessibility / screen readers */}
      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
        {isHumanTurn ? '轮到真人玩家操作' : 'AI 操作中'}
      </span>
    </div>
  );
};
