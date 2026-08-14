import { CardData, Suit, PlayerId, compareCards, getCardPoints } from '../core/Constants';

export interface RoundResult {
  winner: PlayerId;
  points: number;
}

export class RoundManager {
  static playRound(
    leadCard: CardData,
    responseCard: CardData,
    leadSuit: Suit,
    trumpSuit: Suit,
    leadPlayer: PlayerId,
  ): RoundResult {
    const comparison = compareCards(leadCard, responseCard, leadSuit, trumpSuit);
    const points = getCardPoints(leadCard) + getCardPoints(responseCard);
    const responsePlayer = leadPlayer === PlayerId.Player ? PlayerId.AI : PlayerId.Player;

    if (comparison > 0) {
      return { winner: leadPlayer, points };
    }
    return { winner: responsePlayer, points };
  }
}
