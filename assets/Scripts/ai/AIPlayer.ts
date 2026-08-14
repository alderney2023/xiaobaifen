import {
  CardData,
  Suit,
  PlayerId,
  getCardPoints,
  isTrumpCard,
  getTrumpOrder,
} from '../core/Constants';

export class AIPlayer {
  static chooseCard(
    hand: CardData[],
    isResponsePhase: boolean,
    ledSuit: Suit | null,
    leadCard: CardData | null,
    trumpSuit: Suit,
  ): CardData {
    if (!isResponsePhase || ledSuit === null || leadCard === null) {
      return AIPlayer.chooseLeadCard(hand, trumpSuit);
    }
    return AIPlayer.chooseResponseCard(hand, ledSuit, leadCard, trumpSuit);
  }

  private static chooseLeadCard(hand: CardData[], trumpSuit: Suit): CardData {
    const nonTrumpNoPoints = hand.filter(c =>
      !isTrumpCard(c, trumpSuit) && getCardPoints(c) === 0
    );
    if (nonTrumpNoPoints.length > 0) {
      return nonTrumpNoPoints.reduce((a, b) => a.rank < b.rank ? a : b);
    }
    const noPoints = hand.filter(c => getCardPoints(c) === 0);
    if (noPoints.length > 0) {
      return noPoints.reduce((a, b) => a.rank < b.rank ? a : b);
    }
    return hand.reduce((a, b) =>
      getCardPoints(a) < getCardPoints(b) ? a : b
    );
  }

  private static chooseResponseCard(
    hand: CardData[],
    ledSuit: Suit,
    leadCard: CardData,
    trumpSuit: Suit,
  ): CardData {
    const sameSuitCards = hand.filter(c => c.suit === ledSuit);
    const isLeadPoint = getCardPoints(leadCard) > 0;

    if (sameSuitCards.length > 0) {
      return AIPlayer.chooseSameSuitResponse(
        sameSuitCards, hand, leadCard, isLeadPoint, trumpSuit,
      );
    }
    return AIPlayer.chooseOffSuitResponse(hand, leadCard, isLeadPoint, trumpSuit);
  }

  private static chooseSameSuitResponse(
    sameSuit: CardData[],
    allHand: CardData[],
    leadCard: CardData,
    isLeadPoint: boolean,
    trumpSuit: Suit,
  ): CardData {
    if (isLeadPoint) {
      const beaters = sameSuit.filter(c => c.rank > leadCard.rank);
      if (beaters.length > 0) {
        return beaters.reduce((a, b) => a.rank < b.rank ? a : b);
      }
      const trumpCards = allHand.filter(c =>
        c.suit !== leadCard.suit && isTrumpCard(c, trumpSuit)
      );
      if (trumpCards.length > 0) {
        const pointTrump = trumpCards.filter(c => getCardPoints(c) > 0);
        const target = pointTrump.length > 0 ? pointTrump : trumpCards;
        return target.reduce((a, b) =>
          getTrumpOrder(a, trumpSuit) < getTrumpOrder(b, trumpSuit) ? a : b,
        );
      }
      return sameSuit.reduce((a, b) => a.rank < b.rank ? a : b);
    }

    const pointCards = sameSuit.filter(c =>
      getCardPoints(c) > 0 && c.rank > leadCard.rank,
    );
    if (pointCards.length > 0) {
      return pointCards.reduce((a, b) => a.rank < b.rank ? a : b);
    }
    return sameSuit.reduce((a, b) => a.rank < b.rank ? a : b);
  }

  private static chooseOffSuitResponse(
    hand: CardData[],
    leadCard: CardData,
    isLeadPoint: boolean,
    trumpSuit: Suit,
  ): CardData {
    if (isLeadPoint) {
      const trumpCards = hand.filter(c => isTrumpCard(c, trumpSuit));
      if (trumpCards.length > 0) {
        return trumpCards.reduce((a, b) =>
          getTrumpOrder(a, trumpSuit) < getTrumpOrder(b, trumpSuit) ? a : b,
        );
      }
      return hand.reduce((a, b) => a.rank > b.rank ? a : b);
    }

    const trumpPointCards = hand.filter(c =>
      isTrumpCard(c, trumpSuit) && getCardPoints(c) > 0,
    );
    if (trumpPointCards.length > 0) {
      return trumpPointCards.reduce((a, b) =>
        getTrumpOrder(a, trumpSuit) < getTrumpOrder(b, trumpSuit) ? a : b,
      );
    }
    const nonTrump = hand.filter(c => !isTrumpCard(c, trumpSuit));
    if (nonTrump.length > 0) {
      return nonTrump.reduce((a, b) => a.rank < b.rank ? a : b);
    }
    return hand.reduce((a, b) => a.rank < b.rank ? a : b);
  }
}
