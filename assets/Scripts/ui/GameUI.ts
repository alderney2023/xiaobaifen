import { _decorator, Component, Node, UITransform, Label, Color, Graphics } from 'cc';
import { CardData, Suit, Rank, PlayerId, SUIT_NAMES, RANK_NAMES } from '../core/Constants';
import { GameManager, GameEventCallbacks } from '../game/GameManager';
import { RoundResult } from '../game/RoundManager';
import { CardRenderer } from './CardRenderer';
import { HandController } from './HandController';
const { ccclass } = _decorator;

@ccclass('GameUI')
export class GameUI extends Component {
  private gameManager: GameManager | null = null;
  private playerHandCtrl: HandController | null = null;
  private aiHandCtrl: HandController | null = null;
  private playerScoreLabel: Label | null = null;
  private aiScoreLabel: Label | null = null;
  private trumpLabel: Label | null = null;
  private statusLabel: Label | null = null;
  private centerCard1: CardRenderer | null = null;
  private centerCard2: CardRenderer | null = null;
  private startBtnNode: Node | null = null;
  private startBtnLabel: Node | null = null;
  private gameOverNode: Node | null = null;
  private roundTimer: ReturnType<typeof setTimeout> | null = null;

  onLoad(): void {
    this.createBackground();
    this.createScoreBoard();
    this.createCenterCards();
    this.createPlayerHand();
    this.createAIHand();
    this.createStartButton();
    this.createStatusLabel();
    this.createGameOverNode();

    const callbacks: GameEventCallbacks = {
      onTrumpRevealed: (suit, card) => this.onTrumpRevealed(suit, card),
      onCardPlayed: (card, player, isLead) => this.onCardPlayed(card, player, isLead),
      onRoundComplete: (result, lead, resp) => this.onRoundComplete(result, lead, resp),
      onCardsDrawn: (p, a) => this.onCardsDrawn(p, a),
      onTurnChanged: (player) => this.onTurnChanged(player),
      onGameOver: (ps, as, w) => this.onGameOver(ps, as, w),
      onStateChanged: (state) => this.onStateChanged(state),
    };
    this.gameManager = new GameManager(callbacks);
    this.startBtnNode!.active = true;
    if (this.startBtnLabel) this.startBtnLabel.active = true;
  }

  private rect(node: Node, w: number, h: number, color: Color, r?: number): void {
    const g = node.addComponent(Graphics);
    g.fillColor = color;
    if (r) g.roundRect(-w / 2, -h / 2, w, h, r);
    else g.rect(-w / 2, -h / 2, w, h);
    g.fill();
  }

  private cardName(c: CardData): string {
    if (c.rank === 16) return '小王';
    if (c.rank === 17) return '大王';
    return SUIT_NAMES[c.suit] + RANK_NAMES[c.rank];
  }

  private createBackground(): void {
    const bg = new Node('bg');
    bg.addComponent(UITransform);
    this.rect(bg, 800, 600, new Color(20, 120, 30));
    this.node.addChild(bg);
  }

  private createScoreBoard(): void {
    const n = new Node('sb');
    n.addComponent(UITransform);
    n.setPosition(280, 250);
    this.node.addChild(n);

    this.playerScoreLabel = this.createLabel('玩家: 0分', 18, 160, 24, 280, 274, undefined, true);
    this.aiScoreLabel = this.createLabel('AI: 0分', 18, 160, 24, 280, 250, undefined, true);
    this.trumpLabel = this.createLabel('主牌: -', 18, 160, 24, 280, 226, undefined, true);
  }

  private createCenterCards(): void {
    const n = new Node('center');
    n.addComponent(UITransform);
    n.setPosition(0, 20);
    this.node.addChild(n);

    const c1 = new Node('cc1');
    c1.setPosition(-55, 0);
    this.centerCard1 = c1.addComponent(CardRenderer);
    n.addChild(c1);

    const c2 = new Node('cc2');
    c2.setPosition(55, 0);
    this.centerCard2 = c2.addComponent(CardRenderer);
    n.addChild(c2);
  }

  private createPlayerHand(): void {
    const n = new Node('ph');
    n.addComponent(UITransform);
    n.setPosition(0, -220);
    const ctrl = n.addComponent(HandController);
    ctrl.setOwner(PlayerId.Player);
    ctrl.setOnCardClick((card) => this.gameManager?.playerPlayCard(card));
    this.node.addChild(n);
    this.playerHandCtrl = ctrl;
  }

  private createAIHand(): void {
    const n = new Node('ah');
    n.addComponent(UITransform);
    n.setPosition(0, 220);
    const ctrl = n.addComponent(HandController);
    ctrl.setOwner(PlayerId.AI);
    this.node.addChild(n);
    this.aiHandCtrl = ctrl;
  }

  private createStartButton(): void {
    this.startBtnNode = new Node('btn');
    this.startBtnNode.addComponent(UITransform).setContentSize(160, 50);
    this.startBtnNode.setPosition(0, -80);
    this.rect(this.startBtnNode, 160, 50, new Color(60, 60, 200), 8);

    const lbl = new Node('lbl');
    lbl.addComponent(UITransform).setContentSize(160, 50);
    const l = lbl.addComponent(Label);
    l.string = '开始游戏';
    l.fontSize = 24;
    l.lineHeight = 50;
    l.horizontalAlign = Label.HorizontalAlign.CENTER;
    l.verticalAlign = Label.VerticalAlign.CENTER;
    l.color = new Color(255, 255, 255);
    this.startBtnNode.addChild(lbl);
    this.startBtnLabel = lbl;

    this.startBtnNode.on(Node.EventType.TOUCH_END, () => {
      this.startBtnNode!.active = false;
      this.gameManager?.startGame();
    });
    this.node.addChild(this.startBtnNode);
    this.startBtnNode.active = false;
  }

  private createLabel(text: string, size: number, w: number, h: number, x: number, y: number, color?: Color, left?: boolean): Label {
    const n = new Node('l');
    n.addComponent(UITransform).setContentSize(w, h);
    n.setPosition(x, y);
    const l = n.addComponent(Label);
    l.string = text;
    l.fontSize = size;
    l.lineHeight = h;
    l.horizontalAlign = left ? Label.HorizontalAlign.LEFT : Label.HorizontalAlign.CENTER;
    l.verticalAlign = Label.VerticalAlign.CENTER;
    l.color = color ?? new Color(255, 255, 255);
    this.node.addChild(n);
    return l;
  }

  private createStatusLabel(): void {
    this.statusLabel = this.createLabel('', 22, 500, 30, 0, -60, new Color(255, 255, 200));
  }

  private createGameOverNode(): void {
    const n = new Node('go');
    n.addComponent(UITransform);
    n.setPosition(0, 0);
    this.node.addChild(n);
    this.gameOverNode = n;
    this.gameOverNode.active = false;
  }

  private setStatus(text: string): void {
    if (this.statusLabel) this.statusLabel.string = text;
  }

  private onTrumpRevealed(trumpSuit: Suit, card: CardData): void {
    if (this.trumpLabel) this.trumpLabel.string = `主牌: ${SUIT_NAMES[trumpSuit]}`;
    this.setStatus(`翻牌: ${this.cardName(card)}，主牌为 ${SUIT_NAMES[trumpSuit]}`);
  }

  private onCardPlayed(card: CardData, player: PlayerId, isLead: boolean): void {
    const who = player === PlayerId.Player ? '玩家' : 'AI';
    if (player === PlayerId.Player) {
      this.playerHandCtrl?.removeCard(card);
    } else {
      this.aiHandCtrl?.removeCard(card);
    }
    if (isLead) {
      this.centerCard1?.setCard(card);
      this.setStatus(`${who}出了 ${this.cardName(card)}`);
    } else {
      this.centerCard2?.setCard(card);
      this.setStatus(`${who}出了 ${this.cardName(card)}`);
    }
  }

  private onRoundComplete(result: RoundResult, lead: CardData, resp: CardData): void {
    this.centerCard1?.setCard(lead);
    this.centerCard2?.setCard(resp);
    const name = result.winner === PlayerId.Player ? '玩家' : 'AI';
    this.setStatus(`本轮 ${name} 赢，得 ${result.points} 分`);
    this.playerScoreLabel!.string = `玩家: ${this.gameManager?.getState().playerScore ?? 0}分`;
    this.aiScoreLabel!.string = `AI: ${this.gameManager?.getState().aiScore ?? 0}分`;
    if (this.roundTimer) clearTimeout(this.roundTimer);
    this.roundTimer = setTimeout(() => {
      this.centerCard1?.setCard(null);
      this.centerCard2?.setCard(null);
    }, 2000);
  }

  private onCardsDrawn(_p: CardData | null, _a: CardData | null): void {
    this.refreshHands();
  }

  private onTurnChanged(player: PlayerId): void {
    if (player === PlayerId.Player) {
      const valid = this.gameManager?.getValidPlays() ?? [];
      this.playerHandCtrl?.setValidCards(valid);
      this.playerHandCtrl?.setInteractive(true);
      this.setStatus('轮到你出牌');
    } else {
      this.setStatus('AI 思考中...');
      this.playerHandCtrl?.setInteractive(false);
    }
  }

  private onGameOver(playerScore: number, aiScore: number, winner: string): void {
    if (this.roundTimer) clearTimeout(this.roundTimer);
    this.centerCard1?.setCard(null);
    this.centerCard2?.setCard(null);

    for (const child of this.gameOverNode!.children) {
      child.removeFromParent();
    }

    const bg = new Node('bg');
    bg.addComponent(UITransform).setContentSize(400, 200);
    this.rect(bg, 400, 200, new Color(0, 0, 0, 0));
    this.gameOverNode!.addChild(bg);

    const winText = winner === '平局' ? '平局！' : `${winner} 获胜！`;
    const tl = new Node('tl');
    tl.addComponent(UITransform).setContentSize(400, 40);
    tl.setPosition(0, 40);
    const tlbl = tl.addComponent(Label);
    tlbl.string = `游戏结束！${winText}`;
    tlbl.fontSize = 28;
    tlbl.lineHeight = 40;
    tlbl.horizontalAlign = Label.HorizontalAlign.CENTER;
    tlbl.verticalAlign = Label.VerticalAlign.CENTER;
    tlbl.color = new Color(255, 200, 50);
    this.gameOverNode!.addChild(tl);

    const sl = new Node('sl');
    sl.addComponent(UITransform).setContentSize(400, 30);
    sl.setPosition(0, 0);
    const slbl = sl.addComponent(Label);
    slbl.string = `玩家: ${playerScore}分  |  AI: ${aiScore}分`;
    slbl.fontSize = 22;
    slbl.lineHeight = 30;
    slbl.horizontalAlign = Label.HorizontalAlign.CENTER;
    slbl.verticalAlign = Label.VerticalAlign.CENTER;
    slbl.color = new Color(255, 255, 255);
    this.gameOverNode!.addChild(sl);

    const restartBtn = new Node('rb');
    restartBtn.addComponent(UITransform).setContentSize(160, 45);
    restartBtn.setPosition(0, -50);
    this.rect(restartBtn, 160, 45, new Color(60, 200, 60), 8);
    const rlbl = restartBtn.addComponent(Label);
    rlbl.string = '再来一局';
    rlbl.fontSize = 22;
    rlbl.lineHeight = 45;
    rlbl.horizontalAlign = Label.HorizontalAlign.CENTER;
    rlbl.verticalAlign = Label.VerticalAlign.CENTER;
    rlbl.color = new Color(255, 255, 255);
    restartBtn.on(Node.EventType.TOUCH_END, () => {
      this.gameOverNode!.active = false;
      this.gameManager?.startGame();
    });
    this.gameOverNode!.addChild(restartBtn);

    this.gameOverNode!.active = true;
    this.setStatus('');
  }

  private onStateChanged(_state: any): void {
    this.refreshHands();
  }

  private sortCards(cards: CardData[], trumpSuit: Suit): CardData[] {
    const key = (c: CardData): number => {
      if (c.rank === Rank.BigJoker) return 200;
      if (c.rank === Rank.SmallJoker) return 190;
      if (c.rank === Rank.Two && c.suit === trumpSuit) return 180;
      if (c.rank === Rank.Two) return 170;
      if (c.suit === trumpSuit) return 100 + c.rank;
      return c.suit * 20 + c.rank;
    };
    return cards.sort((a, b) => key(b) - key(a));
  }

  private refreshHands(): void {
    const state = this.gameManager?.getState();
    if (!state) return;
    this.playerHandCtrl?.setHand(this.sortCards([...state.playerHand], state.trumpSuit));
    this.aiHandCtrl?.setHand(this.sortCards([...state.aiHand], state.trumpSuit));
  }
}
