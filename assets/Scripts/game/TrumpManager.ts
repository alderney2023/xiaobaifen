import { CardData, Suit } from '../core/Constants';
import { Deck } from '../core/Deck';

export interface TrumpResult {
  trumpSuit: Suit;
  flippedCard: CardData;
  firstPlayer: number;
}

export class TrumpManager {
  static determineTrump(deck: Deck, previousLoser: number | null): TrumpResult {
    const { card } = deck.flipForTrump();
    const trumpSuit = card.suit === Suit.Joker ? Suit.Joker : card.suit;
    const firstPlayer = previousLoser !== null ? previousLoser : Math.random() < 0.5 ? 0 : 1;
    return { trumpSuit, flippedCard: card, firstPlayer };
  }
}
