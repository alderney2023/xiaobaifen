export enum Suit {
  Spade = 0,
  Heart = 1,
  Club = 2,
  Diamond = 3,
  Joker = 4,
}

export enum Rank {
  Three = 3,
  Four = 4,
  Five = 5,
  Six = 6,
  Seven = 7,
  Eight = 8,
  Nine = 9,
  Ten = 10,
  Jack = 11,
  Queen = 12,
  King = 13,
  Ace = 14,
  Two = 15,
  SmallJoker = 16,
  BigJoker = 17,
}

export enum PlayerId {
  Player = 0,
  AI = 1,
}

export interface CardData {
  suit: Suit;
  rank: Rank;
}

export interface GameState {
  playerHand: CardData[];
  aiHand: CardData[];
  deck: CardData[];
  trumpSuit: Suit;
  turnOrder: PlayerId[];
  currentTurnIndex: number;
  playerScore: number;
  aiScore: number;
  phase: GamePhase;
  roundCards: { card: CardData; player: PlayerId }[];
  lastRoundWinner: PlayerId | null;
  firstPlayer: PlayerId;
}

export enum GamePhase {
  WaitingToStart = 'waiting_to_start',
  Playing = 'playing',
  RoundComplete = 'round_complete',
  GameOver = 'game_over',
}

export const SUIT_SYMBOLS: Record<Suit, string> = {
  [Suit.Spade]: '♠',
  [Suit.Heart]: '♥',
  [Suit.Club]: '♣',
  [Suit.Diamond]: '♦',
  [Suit.Joker]: 'J',
};

export const SUIT_NAMES: Record<Suit, string> = {
  [Suit.Spade]: '黑桃',
  [Suit.Heart]: '红心',
  [Suit.Club]: '梅花',
  [Suit.Diamond]: '方块',
  [Suit.Joker]: '王',
};

export const RANK_NAMES: Record<Rank, string> = {
  [Rank.Three]: '3',
  [Rank.Four]: '4',
  [Rank.Five]: '5',
  [Rank.Six]: '6',
  [Rank.Seven]: '7',
  [Rank.Eight]: '8',
  [Rank.Nine]: '9',
  [Rank.Ten]: '10',
  [Rank.Jack]: 'J',
  [Rank.Queen]: 'Q',
  [Rank.King]: 'K',
  [Rank.Ace]: 'A',
  [Rank.Two]: '2',
  [Rank.SmallJoker]: '小王',
  [Rank.BigJoker]: '大王',
};

export function getCardPoints(card: CardData): number {
  if (card.rank === Rank.Five) return 5;
  if (card.rank === Rank.Ten) return 10;
  if (card.rank === Rank.King) return 10;
  return 0;
}

export function isTrumpCard(card: CardData, trumpSuit: Suit): boolean {
  if (card.suit === Suit.Joker) return true;
  if (card.rank === Rank.Two) return true;
  if (card.suit === trumpSuit) return true;
  return false;
}

export function getTrumpOrder(card: CardData, trumpSuit: Suit): number {
  if (card.rank === Rank.BigJoker) return 16;
  if (card.rank === Rank.SmallJoker) return 15;
  if (card.rank === Rank.Two && card.suit === trumpSuit) return 14;
  if (card.rank === Rank.Two) return 13;
  if (card.suit === trumpSuit) {
    const rankMap: Record<number, number> = {
      [Rank.Ace]: 12,
      [Rank.King]: 11,
      [Rank.Queen]: 10,
      [Rank.Jack]: 9,
      [Rank.Ten]: 8,
      [Rank.Nine]: 7,
      [Rank.Eight]: 6,
      [Rank.Seven]: 5,
      [Rank.Six]: 4,
      [Rank.Five]: 3,
      [Rank.Four]: 2,
      [Rank.Three]: 1,
    };
    return rankMap[card.rank] ?? 0;
  }
  return 0;
}

export function getCardPower(card: CardData, ledSuit: Suit, trumpSuit: Suit): number {
  const isTrump = isTrumpCard(card, trumpSuit);
  const followsLed = card.suit === ledSuit;

  if (isTrump) {
    return 1000 + getTrumpOrder(card, trumpSuit);
  }
  if (followsLed) {
    return 500 + card.rank;
  }
  return 0;
}

export function compareCards(
  card1: CardData,
  card2: CardData,
  ledSuit: Suit,
  trumpSuit: Suit,
): number {
  return getCardPower(card1, ledSuit, trumpSuit) - getCardPower(card2, ledSuit, trumpSuit);
}
