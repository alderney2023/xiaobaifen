import { CardData, Suit, Rank } from './Constants';

export class Deck {
  private cards: CardData[] = [];

  constructor() {
    this.initialize();
  }

  private initialize(): void {
    this.cards = [];
    const suits = [Suit.Spade, Suit.Heart, Suit.Club, Suit.Diamond];
    const ranks = [
      Rank.Three, Rank.Four, Rank.Five, Rank.Six, Rank.Seven,
      Rank.Eight, Rank.Nine, Rank.Ten, Rank.Jack, Rank.Queen,
      Rank.King, Rank.Ace, Rank.Two,
    ];

    for (const suit of suits) {
      for (const rank of ranks) {
        this.cards.push({ suit, rank });
      }
    }

    this.cards.push({ suit: Suit.Joker, rank: Rank.SmallJoker });
    this.cards.push({ suit: Suit.Joker, rank: Rank.BigJoker });
  }

  shuffle(): void {
    for (let i = this.cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
    }
  }

  flipForTrump(): { card: CardData; index: number } {
    const idx = Math.floor(Math.random() * this.cards.length);
    return { card: this.cards[idx], index: idx };
  }

  draw(): CardData | null {
    return this.cards.length > 0 ? this.cards.shift()! : null;
  }

  deal(count: number): CardData[] {
    const hand: CardData[] = [];
    for (let i = 0; i < count; i++) {
      const card = this.draw();
      if (card) hand.push(card);
    }
    return hand;
  }

  get remaining(): number {
    return this.cards.length;
  }

  reset(): void {
    this.initialize();
  }
}
