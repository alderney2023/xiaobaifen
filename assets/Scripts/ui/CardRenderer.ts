import { _decorator, Component, Node, Graphics, Color, UITransform, Label, CCInteger } from 'cc';
import { CardData, Suit, Rank, SUIT_SYMBOLS, RANK_NAMES } from '../core/Constants';
const { ccclass, property } = _decorator;

@ccclass('CardRenderer')
export class CardRenderer extends Component {
  @property({ type: CCInteger })
  cardWidth: number = 80;

  @property({ type: CCInteger })
  cardHeight: number = 120;

  private cardData: CardData | null = null;
  private graphics: Graphics | null = null;
  private rankLabel: Label | null = null;
  private suitLabel: Label | null = null;
  private faceDown = false;

  onLoad(): void {
    const transform = this.node.getComponent(UITransform);
    if (transform) {
      transform.setContentSize(this.cardWidth, this.cardHeight);
    }
    this.createCardVisuals();
  }

  private createCardVisuals(): void {
    const g = this.node.addComponent(Graphics);
    this.graphics = g;

    const rankNode = new Node('rank');
    const rankTransform = rankNode.addComponent(UITransform);
    rankTransform.setContentSize(60, 40);
    rankNode.setPosition(0, 20);
    const rankLabel = rankNode.addComponent(Label);
    rankLabel.fontSize = 28;
    rankLabel.lineHeight = 32;
    rankLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
    rankLabel.verticalAlign = Label.VerticalAlign.CENTER;
    this.node.addChild(rankNode);
    this.rankLabel = rankLabel;

    const suitNode = new Node('suit');
    const suitTransform = suitNode.addComponent(UITransform);
    suitTransform.setContentSize(60, 30);
    suitNode.setPosition(0, -10);
    const suitLabel = suitNode.addComponent(Label);
    suitLabel.fontSize = 20;
    suitLabel.lineHeight = 24;
    suitLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
    suitLabel.verticalAlign = Label.VerticalAlign.CENTER;
    this.node.addChild(suitNode);
    this.suitLabel = suitLabel;

    this.updateVisuals();
  }

  setCard(card: CardData | null): void {
    this.cardData = card;
    this.faceDown = false;
    this.updateVisuals();
  }

  setFaceDown(down: boolean): void {
    this.faceDown = down;
    this.updateVisuals();
  }

  getCard(): CardData | null {
    return this.cardData;
  }

  private updateVisuals(): void {
    if (!this.graphics || !this.rankLabel || !this.suitLabel) return;

    this.graphics.clear();
    const w = this.cardWidth;
    const h = this.cardHeight;

    if (!this.cardData || this.faceDown) {
      if (this.faceDown) {
        this.graphics.fillColor = new Color(50, 50, 150);
      } else {
        this.graphics.fillColor = new Color(200, 200, 200);
      }
      this.graphics.roundRect(-w / 2, -h / 2, w, h, 8);
      this.graphics.fill();
      this.graphics.strokeColor = new Color(100, 100, 100);
      this.graphics.lineWidth = 1;
      this.graphics.stroke();
      this.rankLabel.string = this.faceDown ? '?' : '';
      this.suitLabel.string = '';
      return;
    }

    const card = this.cardData;
    this.graphics.fillColor = new Color(255, 255, 255);
    this.graphics.roundRect(-w / 2, -h / 2, w, h, 8);
    this.graphics.fill();
    this.graphics.strokeColor = new Color(180, 180, 180);
    this.graphics.lineWidth = 1;
    this.graphics.stroke();

    const isRed = card.suit === Suit.Heart || card.suit === Suit.Diamond;
    const textColor = isRed ? new Color(200, 30, 30) : new Color(30, 30, 30);

    if (card.suit === Suit.Joker) {
      this.rankLabel.string = card.rank === Rank.BigJoker ? '大王' : '小王';
      this.rankLabel.color = card.rank === Rank.BigJoker ? new Color(200, 30, 30) : new Color(30, 30, 30);
      this.suitLabel.string = 'J';
      this.suitLabel.color = textColor;
    } else {
      this.rankLabel.string = RANK_NAMES[card.rank];
      this.rankLabel.color = textColor;
      this.suitLabel.string = SUIT_SYMBOLS[card.suit];
      this.suitLabel.color = textColor;
    }
  }
}
