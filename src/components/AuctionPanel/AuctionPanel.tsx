import React, { useEffect, useState } from 'react';
import { getTileAt } from '../../data/board';
import { getCurrentAuctionBidderId, getMinimumNextBid } from '../../engine/auction';
import { getPlayerById } from '../../engine/gameState';
import type { GameState } from '../../types/game';
import { TokenIcon } from '../Token/TokenIcon';

interface AuctionPanelProps {
  state: GameState;
  onBid: (playerId: string, amount: number) => void;
  onPass: (playerId: string) => void;
}

export const AuctionPanel: React.FC<AuctionPanelProps> = ({ state, onBid, onPass }) => {
  const auction = state.auction;
  const minBid = getMinimumNextBid(state);
  const [customBid, setCustomBid] = useState(minBid);

  useEffect(() => {
    setCustomBid(minBid);
  }, [minBid]);

  if (!auction) return null;

  const tile = getTileAt(auction.tilePosition);
  const activeBidderId = getCurrentAuctionBidderId(state);
  const activeBidder = activeBidderId ? getPlayerById(state, activeBidderId) : undefined;
  const highestBidder = auction.highestBidderId
    ? getPlayerById(state, auction.highestBidderId)
    : undefined;

  const canHumanBid = Boolean(activeBidder && !activeBidder.isAI);

  return (
    <div className="modal-backdrop">
      <div className="modal-sheet">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 800,
              color: '#f2ce6e',
              letterSpacing: 2,
            }}
          >
            公开地产拍卖会
          </span>
          <span style={{ fontSize: 12, color: '#94a3b8' }}>标价 ${tile.purchasePrice}</span>
        </div>

        <h2 style={{ margin: '6px 0 4px', fontFamily: 'var(--font-serif)', fontSize: 22 }}>
          {tile.name}
        </h2>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: '#cbd5e1' }}>{tile.description}</p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
            padding: 14,
            borderRadius: 12,
            background: 'rgba(7, 17, 30, 0.65)',
            border: '1px solid rgba(212,175,55,0.3)',
            marginBottom: 14,
          }}
        >
          <div>
            <div style={{ fontSize: 11.5, color: '#94a3b8' }}>当前最高出价</div>
            <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 900, color: '#f2ce6e' }}>
              ${auction.currentBid}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: '#94a3b8' }}>领先竞拍者</div>
            <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>
              {highestBidder ? highestBidder.name : '暂无出价'}
            </div>
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>竞拍席位状态</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {state.players
              .filter((p) => !p.isBankrupt)
              .map((p) => {
                const isTurn = p.id === activeBidderId;
                const passed = auction.passedPlayerIds.includes(p.id);
                return (
                  <span
                    key={p.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '4px 9px',
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 600,
                      background: isTurn
                        ? 'rgba(212,175,55,0.28)'
                        : passed
                          ? 'rgba(100,116,139,0.25)'
                          : 'rgba(14,107,78,0.25)',
                      border: isTurn
                        ? '1px solid #f2ce6e'
                        : '1px solid rgba(255,255,255,0.12)',
                      opacity: passed ? 0.5 : 1,
                    }}
                  >
                    <TokenIcon token={p.token} color={p.color} size={13} />
                    {p.name} (${p.cash}) {passed ? '·已退' : isTurn ? '·出价中' : ''}
                  </span>
                );
              })}
          </div>
        </div>

        {activeBidder && (
          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'rgba(212,175,55,0.1)',
              border: '1px solid rgba(212,175,55,0.35)',
              marginBottom: 14,
            }}
          >
            <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10 }}>
              轮到 <span style={{ color: '#f2ce6e' }}>{activeBidder.name}</span> 表态（可用现金 $
              {activeBidder.cash}）
            </div>

            {canHumanBid ? (
              <>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  {[minBid, minBid + 20, minBid + 50, minBid + 100].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className="btn btn-emerald btn-sm"
                      disabled={activeBidder.cash < amt}
                      onClick={() => onBid(activeBidder.id, amt)}
                    >
                      出价 ${amt}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    type="number"
                    min={minBid}
                    max={activeBidder.cash}
                    step={10}
                    value={customBid}
                    onChange={(e) => setCustomBid(Number(e.target.value))}
                    style={{
                      width: 110,
                      padding: '9px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(212,175,55,0.45)',
                      background: '#081322',
                      color: '#fcfaf4',
                      fontSize: 14,
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-gold"
                    style={{ flex: 1 }}
                    disabled={customBid < minBid || customBid > activeBidder.cash}
                    onClick={() => onBid(activeBidder.id, customBid)}
                  >
                    确认出价
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => onPass(activeBidder.id)}
                  >
                    放弃竞拍
                  </button>
                </div>
              </>
            ) : (
              <div style={{ fontSize: 13, color: '#cbd5e1' }}>
                AI 正在评估「{tile.name}」的战略价值与现金安全垫...
              </div>
            )}
          </div>
        )}

        {auction.history.length > 0 && (
          <div style={{ maxHeight: 110, overflowY: 'auto', fontSize: 12, color: '#94a3b8' }}>
            {auction.history
              .slice()
              .reverse()
              .map((h, idx) => {
                const pl = getPlayerById(state, h.playerId);
                return (
                  <div key={idx} style={{ padding: '2px 0' }}>
                    • {pl?.name ?? h.playerId}{' '}
                    {h.action === 'bid' ? `出价 $${h.amount}` : '退出竞拍'}
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </div>
  );
};
