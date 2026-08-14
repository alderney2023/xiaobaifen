import { CardData, Suit, Rank } from './Constants';

export class Card {
  static create(suit: Suit, rank: Rank): CardData {
    return { suit, rank };
  }

  static toString(card: CardData): string {
    if (card.suit === Suit.Joker) {
      return card.rank === Rank.BigJoker ? '大王' : '小王';
    }
    const suitNames: Record<Suit, string> = {
      [Suit.Spade]: '♠',
      [Suit.Heart]: '♥',
      [Suit.Club]: '♣',
      [Suit.Diamond]: '♦',
      [Suit.Joker]: '',
    };
    const rankNames: Record<Rank, string> = {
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
      [Rank.SmallJoker]: '',
      [Rank.BigJoker]: '',
    };
    return `${suitNames[card.suit]}${rankNames[card.rank]}`;
  }

  static isRed(card: CardData): boolean {
    return card.suit === Suit.Heart || card.suit === Suit.Diamond;
  }

  static equals(a: CardData, b: CardData): boolean {
    return a.suit === b.suit && a.rank === b.rank;
  }
}
