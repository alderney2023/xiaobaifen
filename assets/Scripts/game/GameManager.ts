import {
  CardData,
  Suit,
  PlayerId,
  GameState,
  GamePhase,
  getCardPoints,
  isTrumpCard,
  getTrumpOrder,
} from '../core/Constants';
import { Deck } from '../core/Deck';
import { TrumpManager, TrumpResult } from './TrumpManager';
import { RoundManager, RoundResult } from './RoundManager';

export interface GameEventCallbacks {
  onTrumpRevealed: (trumpSuit: Suit, flippedCard: CardData) => void;
  onCardPlayed: (card: CardData, player: PlayerId, isLead: boolean) => void;
  onRoundComplete: (result: RoundResult, leadCard: CardData, responseCard: CardData) => void;
  onCardsDrawn: (playerCard: CardData | null, aiCard: CardData | null) => void;
  onTurnChanged: (player: PlayerId) => void;
  onGameOver: (playerScore: number, aiScore: number, winner: string) => void;
  onStateChanged: (state: GameState) => void;
}

export class GameManager {
  private state: GameState;
  private deck: Deck;
  private callbacks: GameEventCallbacks;
  private previousLoser: PlayerId | null = null;
  private roundLeadCard: CardData | null = null;
  private leadSuit: Suit | null = null;
  private waitingForResponse = false;

  constructor(callbacks: GameEventCallbacks) {
    this.callbacks = callbacks;
    this.state = this.createInitialState();
    this.deck = new Deck();
  }

  private createInitialState(): GameState {
    return {
      playerHand: [],
      aiHand: [],
      deck: [],
      trumpSuit: Suit.Spade,
      turnOrder: [],
      currentTurnIndex: 0,
      playerScore: 0,
      aiScore: 0,
      phase: GamePhase.WaitingToStart,
      roundCards: [],
      lastRoundWinner: null,
      firstPlayer: 0,
    };
  }

  getState(): GameState {
    return this.state;
  }

  startGame(): void {
    console.log('GameManager.startGame');
    this.deck.reset();
    this.deck.shuffle();

    const trumpResult: TrumpResult = TrumpManager.determineTrump(
      this.deck,
      this.previousLoser,
    );

    this.state.trumpSuit = trumpResult.trumpSuit;
    this.state.firstPlayer = trumpResult.firstPlayer;
    this.state.turnOrder = [PlayerId.Player, PlayerId.AI];
    this.state.currentTurnIndex = 0;
    if (this.state.firstPlayer === PlayerId.AI) {
      this.state.turnOrder = [PlayerId.AI, PlayerId.Player];
    }

    this.state.playerHand = this.deck.deal(5);
    this.state.aiHand = this.deck.deal(5);
    this.state.deck = [];

    this.state.phase = GamePhase.Playing;

    this.callbacks.onTrumpRevealed(trumpResult.trumpSuit, trumpResult.flippedCard);
    this.callbacks.onStateChanged(this.state);

    console.log('Trump suit:', this.state.trumpSuit, 'First player:', this.state.firstPlayer);
    console.log('Player hand:', this.state.playerHand.length, 'AI hand:', this.state.aiHand.length);

    if (this.getCurrentPlayer() === PlayerId.AI) {
      this.scheduleAITurn();
    } else {
      this.callbacks.onTurnChanged(PlayerId.Player);
    }
  }

  playerPlayCard(card: CardData): void {
    if (this.state.phase !== GamePhase.Playing) return;
    if (this.getCurrentPlayer() !== PlayerId.Player) return;

    const validPlays = this.getValidPlays();
    const isValid = validPlays.some(c => c.suit === card.suit && c.rank === card.rank);
    if (!isValid) return;

    this.executePlay(card, PlayerId.Player);
  }

  private getCurrentPlayer(): PlayerId {
    return this.state.turnOrder[this.state.currentTurnIndex];
  }

  getValidPlays(): CardData[] {
    if (!this.waitingForResponse && this.getCurrentPlayer() === PlayerId.Player) {
      return [...this.state.playerHand];
    }
    if (this.waitingForResponse && this.getCurrentPlayer() === PlayerId.Player) {
      const ledSuit = this.leadSuit;
      if (ledSuit === null) return [...this.state.playerHand];
      const sameSuitCards = this.state.playerHand.filter(c => {
        if (ledSuit === this.state.trumpSuit) {
          return isTrumpCard(c, this.state.trumpSuit);
        }
        return c.suit === ledSuit && !isTrumpCard(c, this.state.trumpSuit);
      });
      if (sameSuitCards.length > 0) return sameSuitCards;
      return [...this.state.playerHand];
    }
    return [];
  }

  private executePlay(card: CardData, player: PlayerId): void {
    const hand = player === PlayerId.Player ? this.state.playerHand : this.state.aiHand;
    const idx = hand.findIndex(c => c.suit === card.suit && c.rank === card.rank);
    if (idx === -1) return;
    hand.splice(idx, 1);

    this.state.roundCards.push({ card, player });
    console.log(`Player ${player} played ${card.suit}/${card.rank}`);
    this.callbacks.onCardPlayed(card, player, !this.waitingForResponse);

    if (!this.waitingForResponse) {
      if (card.suit === Suit.Joker || isTrumpCard(card, this.state.trumpSuit)) {
        this.leadSuit = this.state.trumpSuit;
      } else {
        this.leadSuit = card.suit;
      }
      this.roundLeadCard = card;
      this.waitingForResponse = true;
      this.advanceTurn();

      if (this.getCurrentPlayer() === PlayerId.AI) {
        this.scheduleAITurn();
      } else {
        this.callbacks.onTurnChanged(PlayerId.Player);
      }
    } else {
      const leadCard = this.roundLeadCard!;
      const responseCard = card;
      const actualLeadSuit = this.leadSuit ?? Suit.Spade;

      const leadPlayer = this.state.turnOrder[0];
      const result = RoundManager.playRound(
        leadCard,
        responseCard,
        actualLeadSuit,
        this.state.trumpSuit,
        leadPlayer,
      );

      if (result.winner === PlayerId.Player) {
        this.state.playerScore += result.points;
      } else {
        this.state.aiScore += result.points;
      }

      this.state.lastRoundWinner = result.winner;
      this.state.phase = GamePhase.RoundComplete;

      this.callbacks.onRoundComplete(result, leadCard, responseCard);
      this.state.roundCards = [];
      this.roundLeadCard = null;
      this.leadSuit = null;
      this.waitingForResponse = false;

      if (this.deck.remaining > 0) {
        const winnerCard = this.deck.draw();
        const loserCard = this.deck.draw();

        if (result.winner === PlayerId.Player) {
          if (winnerCard) this.state.playerHand.push(winnerCard);
          if (loserCard) this.state.aiHand.push(loserCard);
        } else {
          if (winnerCard) this.state.aiHand.push(winnerCard);
          if (loserCard) this.state.playerHand.push(loserCard);
        }

        this.callbacks.onCardsDrawn(
          result.winner === PlayerId.Player ? winnerCard : loserCard,
          result.winner === PlayerId.AI ? winnerCard : loserCard,
        );
      }

      this.state.turnOrder = [
        result.winner,
        result.winner === PlayerId.Player ? PlayerId.AI : PlayerId.Player,
      ];
      this.state.currentTurnIndex = 0;
      this.state.phase = GamePhase.Playing;
      this.callbacks.onStateChanged(this.state);

      if (this.state.playerHand.length === 0 && this.state.aiHand.length === 0) {
        this.endGame();
        return;
      }

      if (this.getCurrentPlayer() === PlayerId.AI) {
        this.scheduleAITurn();
      } else {
        this.callbacks.onTurnChanged(PlayerId.Player);
      }
    }
  }

  private advanceTurn(): void {
    this.state.currentTurnIndex =
      (this.state.currentTurnIndex + 1) % this.state.turnOrder.length;
  }

  private scheduleAITurn(): void {
    setTimeout(() => {
      this.aiPlayCard();
    }, 2000);
  }

  private aiChooseCard(): CardData {
    const hand = this.state.aiHand;

    if (!this.waitingForResponse) {
      return hand[Math.floor(Math.random() * hand.length)];
    }

    const ledSuit = this.leadSuit;
    const sameSuitCards = ledSuit !== null
      ? hand.filter(c => {
          if (ledSuit === this.state.trumpSuit) {
            return isTrumpCard(c, this.state.trumpSuit);
          }
          return c.suit === ledSuit && !isTrumpCard(c, this.state.trumpSuit);
        })
      : [];
    const leadCard = this.roundLeadCard!;
    const isLeadPoint = getCardPoints(leadCard) > 0;
    const isTrumpLed = ledSuit === this.state.trumpSuit;
    const betterThan = (a: CardData, b: CardData) =>
      isTrumpLed ? getTrumpOrder(a, this.state.trumpSuit) > getTrumpOrder(b, this.state.trumpSuit) : a.rank > b.rank;
    const lesserThan = (a: CardData, b: CardData) =>
      isTrumpLed ? getTrumpOrder(a, this.state.trumpSuit) < getTrumpOrder(b, this.state.trumpSuit) : a.rank < b.rank;

    if (sameSuitCards.length > 0) {
      if (isLeadPoint) {
        const beaters = sameSuitCards.filter(c => betterThan(c, leadCard));
        if (beaters.length > 0) {
          return beaters.reduce((a, b) => lesserThan(a, b) ? a : b);
        }
        const trumpCards = hand.filter(c => !isTrumpLed && c.suit !== ledSuit && isTrumpCard(c, this.state.trumpSuit));
        if (trumpCards.length > 0) {
          const pointTrump = trumpCards.filter(c => getCardPoints(c) > 0);
          if (pointTrump.length > 0) {
            return pointTrump.reduce((a, b) =>
              getTrumpOrder(a, this.state.trumpSuit) < getTrumpOrder(b, this.state.trumpSuit) ? a : b
            );
          }
          return trumpCards.reduce((a, b) =>
            getTrumpOrder(a, this.state.trumpSuit) < getTrumpOrder(b, this.state.trumpSuit) ? a : b
          );
        }
        return sameSuitCards.reduce((a, b) => lesserThan(a, b) ? a : b);
      }

      const pointCards = sameSuitCards.filter(c =>
        getCardPoints(c) > 0 && betterThan(c, leadCard)
      );
      if (pointCards.length > 0) {
        return pointCards.reduce((a, b) => lesserThan(a, b) ? a : b);
      }
      return sameSuitCards.reduce((a, b) => lesserThan(a, b) ? a : b);
    }

    if (isLeadPoint) {
      const trumpCards = hand.filter(c => isTrumpCard(c, this.state.trumpSuit));
      if (trumpCards.length > 0) {
        return trumpCards.reduce((a, b) =>
          getTrumpOrder(a, this.state.trumpSuit) < getTrumpOrder(b, this.state.trumpSuit) ? a : b
        );
      }
      return hand.reduce((a, b) => a.rank < b.rank ? a : b);
    }

    const trumpPointCards = hand.filter(c =>
      isTrumpCard(c, this.state.trumpSuit) && getCardPoints(c) > 0
    );
    if (trumpPointCards.length > 0) {
      return trumpPointCards.reduce((a, b) =>
        getTrumpOrder(a, this.state.trumpSuit) < getTrumpOrder(b, this.state.trumpSuit) ? a : b
      );
    }
    const nonTrump = hand.filter(c => !isTrumpCard(c, this.state.trumpSuit));
    if (nonTrump.length > 0) {
      return nonTrump.reduce((a, b) => a.rank < b.rank ? a : b);
    }
    return hand.reduce((a, b) => a.rank < b.rank ? a : b);
  }

  private aiPlayCard(): void {
    if (this.state.phase !== GamePhase.Playing) return;
    if (this.getCurrentPlayer() !== PlayerId.AI) return;

    const chosenCard = this.aiChooseCard();
    this.executePlay(chosenCard, PlayerId.AI);
  }

  private endGame(): void {
    this.state.phase = GamePhase.GameOver;
    let winner: string;
    if (this.state.playerScore > this.state.aiScore) {
      winner = '玩家';
    } else if (this.state.aiScore > this.state.playerScore) {
      winner = 'AI';
    } else {
      winner = '平局';
    }
    this.callbacks.onGameOver(this.state.playerScore, this.state.aiScore, winner);
  }
}
