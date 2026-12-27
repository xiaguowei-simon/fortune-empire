import React, { useEffect, useState } from 'react';
import { computeNextAIAction, getActiveAIActorId } from '../../ai/aiPlayer';
import { TUTORIAL_LESSONS } from '../../data/tutorials';
import { dispatchGameAction } from '../../engine/gameEngine';
import { createSeededRng } from '../../engine/rng';
import type { GameState } from '../../types/game';
import { AssetManager } from '../AssetManager/AssetManager';
import { AuctionPanel } from '../AuctionPanel/AuctionPanel';
import { GameBoard } from '../Board/GameBoard';
import { JailPanel } from '../JailPanel/JailPanel';
import { PropertyCard } from '../PropertyCard/PropertyCard';

interface TutorialViewProps {
  onExit: () => void;
  onStartRealGame: () => void;
}

export const TutorialView: React.FC<TutorialViewProps> = ({ onExit, onStartRealGame }) => {
  const [lessonIdx, setLessonIdx] = useState(0);
  const lesson = TUTORIAL_LESSONS[lessonIdx];
  const [demoState, setDemoState] = useState<GameState>(() => lesson.createDemoState());
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [showAssets, setShowAssets] = useState(false);

  const loadLesson = (idx: number) => {
    setLessonIdx(idx);
    setDemoState(TUTORIAL_LESSONS[idx].createDemoState());
    setSelectedTile(null);
    setShowAssets(false);
  };

  // Auto-run AI responder in tutorial auctions / trades
  useEffect(() => {
    const aiId = getActiveAIActorId(demoState);
    if (!aiId) return;
    const timer = window.setTimeout(() => {
      const dec = computeNextAIAction(demoState, aiId, createSeededRng(demoState.turnNumber + 77));
      const res = dispatchGameAction(demoState, dec.action, createSeededRng(demoState.turnNumber + 91));
      if (res.ok) setDemoState(res.state);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [demoState]);

  const completed = lesson.isTaskCompleted(demoState);
  const me = demoState.players[0];

  const dispatch = (action: Parameters<typeof dispatchGameAction>[1]) => {
    const res = dispatchGameAction(demoState, action);
    if (res.ok) setDemoState(res.state);
  };

  return (
    <div style={{ maxWidth: 1220, margin: '0 auto', padding: '16px 14px 40px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
          marginBottom: 14,
        }}
      >
        <div>
          <span style={{ fontSize: 12, color: '#f2ce6e', fontWeight: 700, letterSpacing: 2 }}>
            零基础交互式教学 · 12 课时
          </span>
          <h1 style={{ margin: '4px 0 0', fontFamily: 'var(--font-serif)', fontSize: 24 }}>
            {lesson.title}
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-emerald btn-sm" onClick={onStartRealGame}>
            跳过教学直接开局
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
            返回大厅
          </button>
        </div>
      </div>

      {/* Lesson progress pills */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 10, marginBottom: 12 }}>
        {TUTORIAL_LESSONS.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            className={`btn btn-sm ${idx === lessonIdx ? 'btn-gold' : 'btn-ghost'}`}
            style={{ flexShrink: 0 }}
            onClick={() => loadLesson(idx)}
          >
            {item.id}. {item.title.replace(/^第.+课：/, '')}
          </button>
        ))}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {/* Left: Explanation & Interactive Task Controls */}
        <div className="card-surface" style={{ padding: 18 }}>
          <div style={{ fontSize: 13, color: '#f2ce6e', fontWeight: 700 }}>{lesson.subtitle}</div>
          <p style={{ fontSize: 14, lineHeight: 1.7, color: '#e2e8f0', margin: '10px 0 12px' }}>
            {lesson.concept}
          </p>

          <ul style={{ margin: '0 0 14px', paddingLeft: 18, fontSize: 13, color: '#cbd5e1', lineHeight: 1.65 }}>
            {lesson.keyPoints.map((pt) => (
              <li key={pt} style={{ marginBottom: 5 }}>
                {pt}
              </li>
            ))}
          </ul>

          <div
            style={{
              padding: 13,
              borderRadius: 12,
              background: completed ? 'rgba(21, 128, 61, 0.22)' : 'rgba(212, 175, 55, 0.14)',
              border: `1.5px solid ${completed ? '#22c55e' : '#d4af37'}`,
              marginBottom: 14,
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 6 }}>
              {completed ? '本课实操已完成！' : '动手实操任务'}
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.55 }}>
              {completed ? lesson.nextHint : lesson.taskPrompt}
            </div>
          </div>

          <div style={{ fontSize: 12.5, color: '#94a3b8', marginBottom: 12 }} className="tabular-nums">
            当前体验资金：<strong style={{ color: '#f2ce6e' }}>${me.cash}</strong> ｜ 当前位置：第{' '}
            {me.position} 格
          </div>

          {/* Contextual Interactive Buttons tailored for each lesson */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            {(demoState.phase === 'turn_start' || demoState.phase === 'extra_roll') &&
              lesson.id !== 4 && (
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() =>
                    dispatch({
                      type: 'ROLL_DICE',
                      forcedRoll:
                        lesson.id === 2 ? { die1: 3, die2: 2, total: 5, isDoubles: false } : undefined,
                    })
                  }
                >
                  掷骰子前进
                </button>
              )}

            {lesson.id === 4 && demoState.phase === 'turn_start' && (
              <button
                type="button"
                className="btn btn-gold"
                onClick={() =>
                  dispatch({
                    type: 'ROLL_DICE',
                    forcedRoll: { die1: 1, die2: 3, total: 4, isDoubles: false },
                  })
                }
              >
                按教学点数移动（到中央车站）
              </button>
            )}

            {demoState.phase === 'purchase_decision' && demoState.pendingPurchasePosition !== null && (
              <>
                <button
                  type="button"
                  className="btn btn-emerald"
                  onClick={() => dispatch({ type: 'BUY_PROPERTY' })}
                >
                  立即购买
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => dispatch({ type: 'DECLINE_PROPERTY' })}
                >
                  放弃购买
                </button>
              </>
            )}

            {(lesson.id === 6 || lesson.id === 9 || lesson.id === 11 || lesson.id === 12) && (
              <button
                type="button"
                className="btn btn-emerald"
                onClick={() => setShowAssets(true)}
              >
                打开资产与建筑面板
              </button>
            )}

            {lesson.id === 8 && demoState.players[0].stats.tradesCompleted === 0 && (
              <button
                type="button"
                className="btn btn-gold"
                onClick={() =>
                  dispatch({
                    type: 'PROPOSE_TRADE',
                    offer: {
                      fromPlayerId: 'p-1',
                      toPlayerId: 'p-2',
                      offeredPropertyPositions: [1],
                      requestedPropertyPositions: [9],
                      offeredCash: 80,
                      requestedCash: 0,
                      offeredJailCards: 0,
                      requestedJailCards: 0,
                      note: '教学交换：松林街 + $80 换取白帆路',
                    },
                  })
                }
              >
                发起推荐交易（松林街+$80 ⇄ 白帆路）
              </button>
            )}

            {demoState.phase === 'debt_resolution' && demoState.pendingDebt && (
              <button
                type="button"
                className="btn btn-gold"
                disabled={me.cash < demoState.pendingDebt.amount}
                onClick={() => dispatch({ type: 'SETTLE_DEBT' })}
              >
                清偿债务（需 ${demoState.pendingDebt.amount}）
              </button>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => loadLesson(lessonIdx)}
            >
              重置本课局面
            </button>
          </div>

          {demoState.phase === 'jail_decision' && (
            <div style={{ marginBottom: 14 }}>
              <JailPanel
                player={me}
                onPayBail={() => dispatch({ type: 'JAIL_PAY_BAIL' })}
                onUseCard={() => dispatch({ type: 'JAIL_USE_CARD' })}
                onRollDoubles={() => dispatch({ type: 'JAIL_ROLL_DOUBLES' })}
                onOpenAssets={() => setShowAssets(true)}
              />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={lessonIdx === 0}
              onClick={() => loadLesson(lessonIdx - 1)}
            >
              上一课
            </button>
            {lessonIdx < TUTORIAL_LESSONS.length - 1 ? (
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => loadLesson(lessonIdx + 1)}
              >
                下一课 →
              </button>
            ) : (
              <button type="button" className="btn btn-emerald" onClick={onStartRealGame}>
                毕业！开启正式对战
              </button>
            )}
          </div>
        </div>

        {/* Right: Live Interactive Tutorial Board */}
        <div>
          <GameBoard
            state={demoState}
            highlightPositions={lesson.highlightPositions}
            selectedTilePosition={selectedTile}
            onSelectTile={setSelectedTile}
            beginnerHint={lesson.taskPrompt}
          />
        </div>
      </div>

      {selectedTile !== null && (
        <div className="modal-backdrop" onClick={() => setSelectedTile(null)}>
          <div style={{ width: '100%', maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <PropertyCard
              state={demoState}
              position={selectedTile}
              onClose={() => setSelectedTile(null)}
            />
          </div>
        </div>
      )}

      {showAssets && (
        <AssetManager
          state={demoState}
          playerId="p-1"
          onBuild={(pos) => dispatch({ type: 'BUILD_HOUSE', playerId: 'p-1', position: pos })}
          onSellBuilding={(pos) => dispatch({ type: 'SELL_BUILDING', playerId: 'p-1', position: pos })}
          onMortgage={(pos) => dispatch({ type: 'MORTGAGE_PROPERTY', playerId: 'p-1', position: pos })}
          onUnmortgage={(pos) => dispatch({ type: 'UNMORTGAGE_PROPERTY', playerId: 'p-1', position: pos })}
          onClose={() => setShowAssets(false)}
        />
      )}

      {demoState.phase === 'auction' && (
        <AuctionPanel
          state={demoState}
          onBid={(playerId, amount) => dispatch({ type: 'AUCTION_BID', playerId, amount })}
          onPass={(playerId) => dispatch({ type: 'AUCTION_PASS', playerId })}
        />
      )}
    </div>
  );
};
