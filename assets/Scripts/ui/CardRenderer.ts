import {
  _decorator, Component, Node, Graphics, Color, UITransform, Label, CCInteger, Sprite,
} from 'cc';
import { CardData, Suit, Rank, SUIT_SYMBOLS, RANK_NAMES } from '../core/Constants';
import { GameAssets } from './GameAssets';
const { ccclass, property } = _decorator;

/**
 * 单张牌渲染：优先使用生成的图片资源；资源缺失时回退到矢量绘制。
 * 注意：Cocos 3.x 一个节点只能有一个 UIRenderer，因此 Sprite 与 Graphics
 * 必须放在不同节点上，否则后加的组件会被拒绝。
 */
@ccclass('CardRenderer')
export class CardRenderer extends Component {
  @property({ type: CCInteger })
  cardWidth: number = 100;

  @property({ type: CCInteger })
  cardHeight: number = 150;

  private cardData: CardData | null = null;
  private graphics: Graphics | null = null;
  private sprite: Sprite | null = null;
  private rankLabel: Label | null = null;
  private suitLabel: Label | null = null;
  private fallbackNode: Node | null = null;
  private faceDown = false;

  onLoad(): void {
    let transform = this.node.getComponent(UITransform);
    if (!transform) transform = this.node.addComponent(UITransform);
    transform.setContentSize(this.cardWidth, this.cardHeight);

    // 图片层：独占本节点的 UIRenderer
    this.sprite = this.node.addComponent(Sprite);
    this.sprite.sizeMode = Sprite.SizeMode.CUSTOM;

    // 矢量回退层：单独子节点，避免与 Sprite 冲突
    const fb = new Node('fallback');
    fb.addComponent(UITransform).setContentSize(this.cardWidth, this.cardHeight);
    const g = fb.addComponent(Graphics);
    this.node.addChild(fb);
    this.graphics = g;
    this.fallbackNode = fb;

    const rankNode = new Node('rank');
    rankNode.addComponent(UITransform).setContentSize(60, 40);
    rankNode.setPosition(0, 24);
    const rankLabel = rankNode.addComponent(Label);
    rankLabel.fontSize = 30;
    rankLabel.lineHeight = 34;
    rankLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
    rankLabel.verticalAlign = Label.VerticalAlign.CENTER;
    fb.addChild(rankNode);
    this.rankLabel = rankLabel;

    const suitNode = new Node('suit');
    suitNode.addComponent(UITransform).setContentSize(60, 34);
    suitNode.setPosition(0, -12);
    const suitLabel = suitNode.addComponent(Label);
    suitLabel.fontSize = 26;
    suitLabel.lineHeight = 30;
    suitLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
    suitLabel.verticalAlign = Label.VerticalAlign.CENTER;
    fb.addChild(suitNode);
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
    if (!this.graphics || !this.rankLabel || !this.suitLabel || !this.fallbackNode) return;

    const key = this.faceDown
      ? 'card_back'
      : (this.cardData ? GameAssets.cardKey(this.cardData) : null);
    const frame = key ? GameAssets.frame(key) : null;

    if (frame && this.sprite) {
      this.sprite.spriteFrame = frame;
      this.sprite.enabled = true;
      this.fallbackNode.active = false;
      return;
    }

    if (this.sprite) {
      this.sprite.spriteFrame = null;
      this.sprite.enabled = false;
    }
    this.fallbackNode.active = true;
    this.drawFallback();
  }

  /** 资源未加载时的矢量回退绘制 */
  private drawFallback(): void {
    const g = this.graphics!;
    g.clear();
    const w = this.cardWidth;
    const h = this.cardHeight;

    if (!this.cardData || this.faceDown) {
      g.fillColor = this.faceDown ? new Color(24, 48, 96) : new Color(210, 210, 210);
      g.roundRect(-w / 2, -h / 2, w, h, 9);
      g.fill();
      g.strokeColor = new Color(226, 178, 78);
      g.lineWidth = 2;
      g.stroke();
      this.rankLabel!.string = this.faceDown ? '百分' : '';
      this.suitLabel!.string = '';
      return;
    }

    const card = this.cardData;
    g.fillColor = new Color(255, 255, 255);
    g.roundRect(-w / 2, -h / 2, w, h, 9);
    g.fill();
    g.strokeColor = new Color(180, 180, 180);
    g.lineWidth = 1;
    g.stroke();

    const isRed = card.suit === Suit.Heart || card.suit === Suit.Diamond;
    const textColor = isRed ? new Color(198, 42, 48) : new Color(28, 34, 44);

    if (card.suit === Suit.Joker) {
      this.rankLabel!.string = card.rank === Rank.BigJoker ? '大王' : '小王';
      this.rankLabel!.color = card.rank === Rank.BigJoker
        ? new Color(198, 42, 48) : new Color(40, 90, 170);
      this.suitLabel!.string = 'JOKER';
      this.suitLabel!.color = textColor;
    } else {
      this.rankLabel!.string = RANK_NAMES[card.rank];
      this.rankLabel!.color = textColor;
      this.suitLabel!.string = SUIT_SYMBOLS[card.suit];
      this.suitLabel!.color = textColor;
    }
  }
}
