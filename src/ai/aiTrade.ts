import { COLOR_GROUP_META, getTileAt } from '../data/board';
import { COLOR_GROUP_POSITIONS } from '../data/properties';
import { getActivePlayers, getPlayerById } from '../engine/gameState';
import { colorGroupHasBuildings, getPlayerProperties } from '../engine/property';
import { previewTradeOffer } from '../engine/trade';
import type { AIDifficulty, ColorGroup, GameState, TradeOffer } from '../types/game';
import {
  COLOR_GROUP_STRATEGIC_SCORE,
  countGroupOwnership,
  evaluatePropertyValue,
  getDesiredCashReserve,
} from './aiValuation';

export function evaluateIncomingTradeForAI(
  state: GameState,
  offer: TradeOffer,
  difficulty: AIDifficulty
): { accept: boolean; reason: string } {
  const preview = previewTradeOffer(state, offer);
  if (!preview.valid) {
    return { accept: false, reason: '交易不满足合法性校验。' };
  }

  const aiId = offer.toPlayerId;
  const fromId = offer.fromPlayerId;
  const aiPlayer = getPlayerById(state, aiId)!;

  // Compute total value received vs given from AI's perspective
  let incomingValue = offer.offeredCash + offer.offeredJailCards * 45;
  let outgoingValue = offer.requestedCash + offer.requestedJailCards * 45 + preview.toMortgageTransferFee;

  for (const pos of offer.offeredPropertyPositions) {
    incomingValue += evaluatePropertyValue(state, pos, aiId, difficulty).value;
  }
  for (const pos of offer.requestedPropertyPositions) {
    outgoingValue += evaluatePropertyValue(state, pos, aiId, difficulty).value;
  }

  // Opponent threat check: does this trade give the proposer a high-value monopoly?
  const proposerGetsMonopoly = preview.fromNewMonopolies.length > 0;
  const aiGetsMonopoly = preview.toNewMonopolies.length > 0;

  if (preview.toBrokenMonopolies.length > 0 && !aiGetsMonopoly) {
    return {
      accept: false,
      reason: '该交易会拆散我的完整颜色组，因此拒绝。',
    };
  }

  if (proposerGetsMonopoly && !aiGetsMonopoly) {
    const maxThreatScore = Math.max(
      ...preview.fromNewMonopolies.map((g) => COLOR_GROUP_STRATEGIC_SCORE[g])
    );
    const threatPenalty =
      difficulty >= 4 ? 360 * maxThreatScore : difficulty === 3 ? 240 * maxThreatScore : 120;
    outgoingValue += threatPenalty;

    if (difficulty >= 3 && incomingValue < outgoingValue * 1.15) {
      const groupName = COLOR_GROUP_META[preview.fromNewMonopolies[0]].name;
      return {
        accept: false,
        reason: `这笔交易会让对手形成「${groupName}」垄断，风险过高，因此拒绝交易。`,
      };
    }
  }

  // Ensure AI doesn't drain all its cash unless completing a monopoly
  const postCash = aiPlayer.cash + preview.toCashDelta;
  const reserve = getDesiredCashReserve(state, aiId, difficulty);
  if (postCash < Math.min(80, reserve * 0.4) && !aiGetsMonopoly) {
    return {
      accept: false,
      reason: '成交后我的流动现金过低，暂不接受该报价。',
    };
  }

  // Value fairness ratio threshold by difficulty
  const requiredRatio =
    difficulty === 1 ? 0.92 : difficulty === 2 ? 1.0 : difficulty === 3 ? 1.05 : difficulty === 4 ? 1.08 : 1.12;

  // Never accept an obviously losing trade even at Level 1
  if (incomingValue < outgoingValue * requiredRatio) {
    const opp = getPlayerById(state, fromId);
    return {
      accept: false,
      reason: `经资产估值测算，${opp?.name ?? '对方'}的报价对我方不利，因此拒绝。`,
    };
  }

  return {
    accept: true,
    reason: aiGetsMonopoly
      ? '这笔交易能帮我补齐完整颜色组，果断成交！'
      : '报价符合我的资产估值与资金规划，同意交易！',
  };
}

export function findProactiveTradeForAI(
  state: GameState,
  aiPlayerId: string,
  difficulty: AIDifficulty
): { offer: Omit<TradeOffer, 'id' | 'status' | 'round'>; thought: string } | null {
  if (!state.rules.enableTrading || difficulty < 3) return null;
  if (state.roundNumber < 3) return null;

  const ai = getPlayerById(state, aiPlayerId);
  if (!ai || ai.isBankrupt) return null;

  const reserve = getDesiredCashReserve(state, aiPlayerId, difficulty);
  const availableCash = Math.max(0, ai.cash - reserve);

  // Look for a color group where AI is missing just 1 property owned by a single opponent
  const candidateGroups = (Object.keys(COLOR_GROUP_POSITIONS) as ColorGroup[]).sort(
    (a, b) => COLOR_GROUP_STRATEGIC_SCORE[b] - COLOR_GROUP_STRATEGIC_SCORE[a]
  );

  const others = getActivePlayers(state).filter((p) => p.id !== aiPlayerId);

  for (const group of candidateGroups) {
    const counts = countGroupOwnership(state, group, aiPlayerId);
    if (counts.ownedByPlayer !== counts.total - 1 || counts.ownedByOthers !== 1) continue;
    if (colorGroupHasBuildings(state, group)) continue;

    const missingPos = COLOR_GROUP_POSITIONS[group].find(
      (pos) => state.properties[pos]?.ownerId !== aiPlayerId
    );
    if (missingPos === undefined) continue;
    const ownerId = state.properties[missingPos]?.ownerId;
    if (!ownerId || !others.some((o) => o.id === ownerId)) continue;

    const missingTile = getTileAt(missingPos);
    const basePrice = missingTile.purchasePrice ?? 150;

    // Strategy A: Offer cash (1.35x - 1.65x price) if AI has surplus cash
    const cashOffer = Math.min(
      availableCash,
      Math.round((basePrice * (difficulty >= 4 ? 1.55 : 1.4)) / 10) * 10
    );

    // Strategy B: Also look for a spare non-monopoly property AI holds that opponent might want
    const aiSpareProps = getPlayerProperties(state, aiPlayerId).filter((p) => {
      const t = getTileAt(p.position);
      if (t.type === 'property' && t.colorGroup) {
        if (t.colorGroup === group) return false;
        if (colorGroupHasBuildings(state, t.colorGroup)) return false;
        const c = countGroupOwnership(state, t.colorGroup, aiPlayerId);
        if (c.ownedByPlayer >= c.total - 1) return false;
      }
      return true;
    });

    // Prefer offering a spare property opponent already has a matching piece of (win-win swap)
    let swapPropPos: number | null = null;
    for (const spare of aiSpareProps) {
      const t = getTileAt(spare.position);
      if (t.type === 'property' && t.colorGroup) {
        const oppCounts = countGroupOwnership(state, t.colorGroup, ownerId);
        // Only swap if opponent won't get a strictly stronger monopoly unless cash balances it
        if (oppCounts.ownedByPlayer >= 1 && oppCounts.ownedByPlayer < oppCounts.total - 1) {
          swapPropPos = spare.position;
          break;
        }
      }
    }

    const offeredPropertyPositions = swapPropPos !== null ? [swapPropPos] : [];
    const offeredCash =
      swapPropPos !== null
        ? Math.min(availableCash, Math.max(0, Math.round((basePrice - (getTileAt(swapPropPos).purchasePrice ?? 100) + 60) / 10) * 10))
        : cashOffer;

    if (offeredPropertyPositions.length === 0 && offeredCash < basePrice * 1.2) {
      continue;
    }

    const draft: Omit<TradeOffer, 'id' | 'status' | 'round'> = {
      fromPlayerId: aiPlayerId,
      toPlayerId: ownerId,
      offeredPropertyPositions,
      requestedPropertyPositions: [missingPos],
      offeredCash,
      requestedCash: 0,
      offeredJailCards: 0,
      requestedJailCards: 0,
      note: `希望收购「${missingTile.name}」以完善${COLOR_GROUP_META[group].name}。`,
    };

    const preview = previewTradeOffer(state, {
      ...draft,
      id: 'preview',
      status: 'pending',
      round: state.roundNumber,
    });

    if (preview.valid) {
      return {
        offer: draft,
        thought: `${COLOR_GROUP_META[group].name}只差「${missingTile.name}」，主动发起交易争取完整开发组！`,
      };
    }
  }

  return null;
}
