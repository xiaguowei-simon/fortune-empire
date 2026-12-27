import React, { useMemo, useState } from 'react';
import { COLOR_GROUP_META, getTileAt } from '../../data/board';
import { getActivePlayers, getPlayerById } from '../../engine/gameState';
import { colorGroupHasBuildings, getPlayerProperties } from '../../engine/property';
import { previewTradeOffer } from '../../engine/trade';
import type { GameState, TradeOffer } from '../../types/game';

interface TradePanelProps {
  state: GameState;
  fromPlayerId: string;
  onPropose: (offer: Omit<TradeOffer, 'id' | 'status' | 'round'>) => void;
  onAcceptIncoming?: () => void;
  onRejectIncoming?: () => void;
  onClose: () => void;
}

export const TradePanel: React.FC<TradePanelProps> = ({
  state,
  fromPlayerId,
  onPropose,
  onAcceptIncoming,
  onRejectIncoming,
  onClose,
}) => {
  const incoming = state.phase === 'trade_negotiation' ? state.activeTrade : null;
  const partners = getActivePlayers(state).filter((p) => p.id !== fromPlayerId);
  const [targetId, setTargetId] = useState<string>(partners[0]?.id ?? '');
  const [offeredProps, setOfferedProps] = useState<number[]>([]);
  const [requestedProps, setRequestedProps] = useState<number[]>([]);
  const [offeredCash, setOfferedCash] = useState(0);
  const [requestedCash, setRequestedCash] = useState(0);
  const [offeredJailCards, setOfferedJailCards] = useState(0);
  const [requestedJailCards, setRequestedJailCards] = useState(0);
  const [counterMode, setCounterMode] = useState(false);

  const fromPlayer = getPlayerById(state, fromPlayerId);
  const targetPlayer = getPlayerById(state, targetId);

  const draftOffer: TradeOffer = useMemo(
    () => ({
      id: 'draft',
      status: 'pending',
      round: state.roundNumber,
      fromPlayerId,
      toPlayerId: targetId,
      offeredPropertyPositions: offeredProps,
      requestedPropertyPositions: requestedProps,
      offeredCash,
      requestedCash,
      offeredJailCards,
      requestedJailCards,
    }),
    [
      state.roundNumber,
      fromPlayerId,
      targetId,
      offeredProps,
      requestedProps,
      offeredCash,
      requestedCash,
      offeredJailCards,
      requestedJailCards,
    ]
  );

  const preview = useMemo(() => previewTradeOffer(state, draftOffer), [state, draftOffer]);

  // View incoming trade offer for a human recipient
  if (incoming && !counterMode) {
    const proposer = getPlayerById(state, incoming.fromPlayerId);
    const recipient = getPlayerById(state, incoming.toPlayerId);
    const incPreview = previewTradeOffer(state, incoming);
    const recipientIsHuman = recipient && !recipient.isAI;

    return (
      <div className="modal-backdrop">
        <div className="modal-sheet" style={{ maxWidth: 600 }}>
          <h2 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)', fontSize: 20 }}>
            资产交易谈判 · {proposer?.name} ⇄ {recipient?.name}
          </h2>
          {incoming.note && (
            <p style={{ margin: '0 0 12px', fontSize: 13, color: '#f2ce6e' }}>
              附言：{incoming.note}
            </p>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
            <div style={{ padding: 12, borderRadius: 10, background: 'rgba(8,19,34,0.72)' }}>
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>
                {proposer?.name} 提供：
              </div>
              {incoming.offeredPropertyPositions.map((pos) => (
                <div key={pos} style={{ fontSize: 13, fontWeight: 600 }}>
                  • {getTileAt(pos).name}
                  {state.properties[pos]?.isMortgaged ? '（已抵押）' : ''}
                </div>
              ))}
              {incoming.offeredCash > 0 && (
                <div style={{ fontSize: 13, color: '#f2ce6e' }}>• 现金 ${incoming.offeredCash}</div>
              )}
              {incoming.offeredJailCards > 0 && (
                <div style={{ fontSize: 13 }}>• 出狱卡 ×{incoming.offeredJailCards}</div>
              )}
            </div>

            <div style={{ padding: 12, borderRadius: 10, background: 'rgba(8,19,34,0.72)' }}>
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>
                {recipient?.name} 支付：
              </div>
              {incoming.requestedPropertyPositions.map((pos) => (
                <div key={pos} style={{ fontSize: 13, fontWeight: 600 }}>
                  • {getTileAt(pos).name}
                  {state.properties[pos]?.isMortgaged ? '（已抵押）' : ''}
                </div>
              ))}
              {incoming.requestedCash > 0 && (
                <div style={{ fontSize: 13, color: '#f2ce6e' }}>• 现金 ${incoming.requestedCash}</div>
              )}
              {incoming.requestedJailCards > 0 && (
                <div style={{ fontSize: 13 }}>• 出狱卡 ×{incoming.requestedJailCards}</div>
              )}
            </div>
          </div>

          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: 'rgba(212,175,55,0.1)',
              border: '1px solid rgba(212,175,55,0.3)',
              fontSize: 12.5,
              marginBottom: 14,
            }}
          >
            <div>
              {proposer?.name} 现金变动：{incPreview.fromCashDelta >= 0 ? '+' : ''}
              ${incPreview.fromCashDelta} ｜ {recipient?.name} 现金变动：
              {incPreview.toCashDelta >= 0 ? '+' : ''}${incPreview.toCashDelta}
            </div>
            {incPreview.fromNewMonopolies.length > 0 && (
              <div style={{ color: '#fca5a5', marginTop: 4 }}>
                提醒：{proposer?.name} 成交后将形成完整颜色组（
                {incPreview.fromNewMonopolies.map((g) => COLOR_GROUP_META[g].name).join('、')}）！
              </div>
            )}
            {incPreview.toNewMonopolies.length > 0 && (
              <div style={{ color: '#86efac', marginTop: 4 }}>
                利好：{recipient?.name} 成交后将形成完整颜色组（
                {incPreview.toNewMonopolies.map((g) => COLOR_GROUP_META[g].name).join('、')}）！
              </div>
            )}
            {incPreview.mortgagedPositionsInvolved.length > 0 && (
              <div style={{ color: '#fde68a', marginTop: 4 }}>
                含抵押资产：按经典规则，受让方将支付 10% 抵押过户利息。
              </div>
            )}
          </div>

          {recipientIsHuman ? (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-emerald"
                style={{ flex: 1 }}
                onClick={onAcceptIncoming}
              >
                同意并原子成交
              </button>
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => {
                  onRejectIncoming?.();
                  setTargetId(incoming.fromPlayerId);
                  setOfferedProps(incoming.requestedPropertyPositions);
                  setRequestedProps(incoming.offeredPropertyPositions);
                  setOfferedCash(incoming.requestedCash);
                  setRequestedCash(incoming.offeredCash);
                  setCounterMode(true);
                }}
              >
                还价重拟
              </button>
              <button type="button" className="btn btn-danger" onClick={onRejectIncoming}>
                拒绝交易
              </button>
            </div>
          ) : (
            <div style={{ fontSize: 13, color: '#cbd5e1' }}>AI 正在评估你的交易报价...</div>
          )}
        </div>
      </div>
    );
  }

  if (!fromPlayer || partners.length === 0) return null;

  const myProps = getPlayerProperties(state, fromPlayer.id);
  const theirProps = targetPlayer ? getPlayerProperties(state, targetPlayer.id) : [];

  const toggleItem = (arr: number[], pos: number, setter: (next: number[]) => void) => {
    setter(arr.includes(pos) ? arr.filter((p) => p !== pos) : [...arr, pos]);
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-sheet" style={{ maxWidth: 680 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 20 }}>
            发起玩家交易 · {fromPlayer.name}
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            取消
          </button>
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 12.5, color: '#94a3b8', display: 'block', marginBottom: 6 }}>
            选择交易对象
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {partners.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`btn btn-sm ${targetId === p.id ? 'btn-gold' : 'btn-ghost'}`}
                onClick={() => {
                  setTargetId(p.id);
                  setRequestedProps([]);
                  setRequestedCash(0);
                  setRequestedJailCards(0);
                }}
              >
                {p.name} (${p.cash})
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          {/* Offered Column */}
          <div style={{ padding: 12, borderRadius: 12, background: 'rgba(8,19,34,0.72)' }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8, color: '#f2ce6e' }}>
              我方出让（{fromPlayer.name}）
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 170, overflowY: 'auto' }}>
              {myProps.length === 0 && <span style={{ fontSize: 12, color: '#64748b' }}>暂无可交易地产</span>}
              {myProps.map((prop) => {
                const tile = getTileAt(prop.position);
                const blocked =
                  tile.colorGroup !== undefined && colorGroupHasBuildings(state, tile.colorGroup);
                const checked = offeredProps.includes(prop.position);
                return (
                  <label
                    key={prop.tileId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12.5,
                      opacity: blocked ? 0.45 : 1,
                      cursor: blocked ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      disabled={blocked}
                      checked={checked}
                      onChange={() => toggleItem(offeredProps, prop.position, setOfferedProps)}
                    />
                    <span>
                      {tile.name}
                      {prop.isMortgaged ? ' [押]' : ''}
                      {blocked ? ' (需先卖建筑)' : ''}
                    </span>
                  </label>
                );
              })}
            </div>
            <div style={{ marginTop: 10 }}>
              <label style={{ fontSize: 12, color: '#94a3b8' }}>
                支付现金（最高 ${fromPlayer.cash}）
              </label>
              <input
                type="number"
                min={0}
                max={fromPlayer.cash}
                step={10}
                value={offeredCash}
                onChange={(e) => setOfferedCash(Math.max(0, Number(e.target.value)))}
                style={{
                  width: '100%',
                  marginTop: 4,
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: '1px solid rgba(212,175,55,0.35)',
                  background: '#07111e',
                  color: '#fcfaf4',
                }}
              />
            </div>
            {fromPlayer.getOutOfJailCards.length > 0 && (
              <div style={{ marginTop: 8, fontSize: 12 }}>
                <label>
                  <input
                    type="checkbox"
                    checked={offeredJailCards > 0}
                    onChange={(e) => setOfferedJailCards(e.target.checked ? 1 : 0)}
                  />{' '}
                  附带 1 张出狱卡
                </label>
              </div>
            )}
          </div>

          {/* Requested Column */}
          <div style={{ padding: 12, borderRadius: 12, background: 'rgba(8,19,34,0.72)' }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8, color: '#86efac' }}>
              索取对方（{targetPlayer?.name}）
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 170, overflowY: 'auto' }}>
              {theirProps.length === 0 && <span style={{ fontSize: 12, color: '#64748b' }}>对方暂无可交易地产</span>}
              {theirProps.map((prop) => {
                const tile = getTileAt(prop.position);
                const blocked =
                  tile.colorGroup !== undefined && colorGroupHasBuildings(state, tile.colorGroup);
                const checked = requestedProps.includes(prop.position);
                return (
                  <label
                    key={prop.tileId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12.5,
                      opacity: blocked ? 0.45 : 1,
                      cursor: blocked ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      disabled={blocked}
                      checked={checked}
                      onChange={() => toggleItem(requestedProps, prop.position, setRequestedProps)}
                    />
                    <span>
                      {tile.name}
                      {prop.isMortgaged ? ' [押]' : ''}
                      {blocked ? ' (需先卖建筑)' : ''}
                    </span>
                  </label>
                );
              })}
            </div>
            <div style={{ marginTop: 10 }}>
              <label style={{ fontSize: 12, color: '#94a3b8' }}>
                索取现金（最高 ${targetPlayer?.cash ?? 0}）
              </label>
              <input
                type="number"
                min={0}
                max={targetPlayer?.cash ?? 0}
                step={10}
                value={requestedCash}
                onChange={(e) => setRequestedCash(Math.max(0, Number(e.target.value)))}
                style={{
                  width: '100%',
                  marginTop: 4,
                  padding: '7px 10px',
                  borderRadius: 8,
                  border: '1px solid rgba(212,175,55,0.35)',
                  background: '#07111e',
                  color: '#fcfaf4',
                }}
              />
            </div>
            {(targetPlayer?.getOutOfJailCards.length ?? 0) > 0 && (
              <div style={{ marginTop: 8, fontSize: 12 }}>
                <label>
                  <input
                    type="checkbox"
                    checked={requestedJailCards > 0}
                    onChange={(e) => setRequestedJailCards(e.target.checked ? 1 : 0)}
                  />{' '}
                  索取 1 张出狱卡
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Live Preview Box */}
        <div
          style={{
            marginTop: 12,
            padding: 12,
            borderRadius: 10,
            background: 'rgba(212,175,55,0.1)',
            border: '1px solid rgba(212,175,55,0.35)',
            fontSize: 12.5,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 4 }}>交易影响预览</div>
          <div>
            我方现金变化：{preview.fromCashDelta >= 0 ? '+' : ''}${preview.fromCashDelta} ｜ 对方现金变化：
            {preview.toCashDelta >= 0 ? '+' : ''}${preview.toCashDelta}
          </div>
          {preview.fromNewMonopolies.length > 0 && (
            <div style={{ color: '#86efac', marginTop: 3 }}>
              我方将形成完整颜色组：
              {preview.fromNewMonopolies.map((g) => COLOR_GROUP_META[g].name).join('、')}
            </div>
          )}
          {preview.toNewMonopolies.length > 0 && (
            <div style={{ color: '#fca5a5', marginTop: 3 }}>
              风险警示：对方将形成完整颜色组：
              {preview.toNewMonopolies.map((g) => COLOR_GROUP_META[g].name).join('、')}
            </div>
          )}
          {preview.mortgagedPositionsInvolved.length > 0 && (
            <div style={{ color: '#fde68a', marginTop: 3 }}>
              涉及抵押地产过户：我方过户息 ${preview.fromMortgageTransferFee} / 对方过户息 $
              {preview.toMortgageTransferFee}
            </div>
          )}
          {!preview.valid && (
            <div style={{ color: '#fca5a5', marginTop: 4 }}>{preview.errors.join('；')}</div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button
            type="button"
            className="btn btn-gold"
            style={{ flex: 1 }}
            disabled={!preview.valid}
            onClick={() => {
              onPropose({
                fromPlayerId,
                toPlayerId: targetId,
                offeredPropertyPositions: offeredProps,
                requestedPropertyPositions: requestedProps,
                offeredCash,
                requestedCash,
                offeredJailCards,
                requestedJailCards,
              });
              setCounterMode(false);
            }}
          >
            提交交易提案
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
        </div>
      </div>
    </div>
  );
};
