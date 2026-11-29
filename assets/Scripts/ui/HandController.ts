import { _decorator, Component, Node, Vec3, UIOpacity } from 'cc';
import { CardData, PlayerId } from '../core/Constants';
import { CardRenderer } from './CardRenderer';
const { ccclass } = _decorator;

const CARD_SPACING = 78;
const FAN_ANGLE = 12;

function cardKey(c: CardData): string {
  return `${c.suit}_${c.rank}`;
}

/** 手牌区：扇形布局、合法牌高亮、非法牌压暗。牌数多时自动收紧间距。 */
@ccclass('HandController')
export class HandController extends Component {
  private cards: Node[] = [];
  private isInteractive = false;
  private owner: PlayerId = PlayerId.Player;
  private onCardClickCallback: ((card: CardData) => void) | null = null;
  private validCards: Set<string> = new Set();

  setOwner(owner: PlayerId): void {
    this.owner = owner;
  }

  setInteractive(interactive: boolean): void {
    this.isInteractive = interactive;
    this.updateCardAppearance();
  }

  setValidCards(cards: CardData[]): void {
    this.validCards = new Set(cards.map(cardKey));
    this.updateCardAppearance();
  }

  setOnCardClick(callback: (card: CardData) => void): void {
    this.onCardClickCallback = callback;
  }

  setHand(cards: CardData[]): void {
    this.clearHand();

    for (let i = 0; i < cards.length; i++) {
      const cardNode = new Node(`card_${i}`);
      const renderer = cardNode.addComponent(CardRenderer);

      if (this.owner === PlayerId.Player) {
        renderer.setCard(cards[i]);
      } else {
        renderer.setFaceDown(true);
      }

      this.node.addChild(cardNode);
      this.cards.push(cardNode);

      const cdata = cards[i];
      cardNode.on(Node.EventType.TOUCH_END, () => {
        if (!this.isInteractive) return;
        if (this.validCards.size > 0 && !this.validCards.has(cardKey(cdata))) return;
        if (this.onCardClickCallback) this.onCardClickCallback(cdata);
      });
    }

    this.layoutCards();
    this.updateCardAppearance();
  }

  private clearHand(): void {
    for (const node of this.cards) {
      node.removeFromParent();
      node.destroy();
    }
    this.cards = [];
    this.validCards.clear();
  }

  private layoutCards(): void {
    const count = this.cards.length;
    const spacing = count > 1 ? Math.min(CARD_SPACING, 760 / (count - 1)) : 0;
    const totalWidth = (count - 1) * spacing;
    const startX = -totalWidth / 2;

    for (let i = 0; i < count; i++) {
      const x = startX + i * spacing;
      this.cards[i].setPosition(new Vec3(x, 0, 0));
      if (this.owner === PlayerId.Player && count > 1) {
        const angle = FAN_ANGLE * (i / (count - 1) - 0.5);
        this.cards[i].setRotationFromEuler(0, 0, angle);
      }
    }
  }

  private updateCardAppearance(): void {
    for (const cardNode of this.cards) {
      if (this.owner !== PlayerId.Player) continue;
      const renderer = cardNode.getComponent(CardRenderer);
      const c = renderer?.getCard();
      const isValid = !c || this.validCards.size === 0 || this.validCards.has(cardKey(c));

      const scale = isValid ? 1.0 : 0.88;
      cardNode.setScale(new Vec3(scale, scale, 1));

      let opacity = cardNode.getComponent(UIOpacity);
      if (!opacity) opacity = cardNode.addComponent(UIOpacity);
      opacity.opacity = isValid ? 255 : 105;

      const yOffset = this.validCards.size > 0 ? (isValid ? 14 : -12) : 0;
      const pos = cardNode.getPosition();
      cardNode.setPosition(new Vec3(pos.x, yOffset, 0));
    }
  }

  removeCard(card: CardData): void {
    const key = cardKey(card);
    for (let i = 0; i < this.cards.length; i++) {
      const renderer = this.cards[i].getComponent(CardRenderer);
      const c = renderer?.getCard();
      if (c && cardKey(c) === key) {
        const removed = this.cards.splice(i, 1)[0];
        removed.removeFromParent();
        removed.destroy();
        break;
      }
    }
    this.validCards.clear();
    this.layoutCards();
  }
}
