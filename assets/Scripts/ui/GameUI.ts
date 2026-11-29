import {
  _decorator, Component, Node, UITransform, Label, Color, Graphics, Sprite, Vec3, tween, UIOpacity,
} from 'cc';
import {
  CardData, Suit, Rank, PlayerId, SUIT_NAMES, SUIT_SYMBOLS, RANK_NAMES,
} from '../core/Constants';
import { GameManager, GameEventCallbacks } from '../game/GameManager';
import { RoundResult } from '../game/RoundManager';
import { AudioManager } from '../game/AudioManager';
import { CardRenderer } from './CardRenderer';
import { HandController } from './HandController';
import { GameAssets } from './GameAssets';
const { ccclass } = _decorator;

/** 1280x720 布局下的完整游戏界面：图片资源 + 动画 + 音效 */
@ccclass('GameUI')
export class GameUI extends Component {
  private gameManager: GameManager | null = null;
  private playerHandCtrl: HandController | null = null;
  private aiHandCtrl: HandController | null = null;

  private playerScoreLabel: Label | null = null;
  private aiScoreLabel: Label | null = null;
  private trumpLabel: Label | null = null;
  private statusLabel: Label | null = null;
  private loadLabel: Label | null = null;
  private centerCard1: CardRenderer | null = null;
  private centerCard2: CardRenderer | null = null;

  private startBtnNode: Node | null = null;
  private gameOverNode: Node | null = null;
  private roundTimer: ReturnType<typeof setTimeout> | null = null;

  private bgSprite: Sprite | null = null;
  private bgGraphics: Graphics | null = null;
  private scorePanelSprite: Sprite | null = null;
  private statusPanelSprite: Sprite | null = null;
  private trumpBadgeSprite: Sprite | null = null;
  private startBtnSprite: Sprite | null = null;
  private resultPanelSprite: Sprite | null = null;

  onLoad(): void {
    const steps: string[] = [];
    const mark = (s: string): void => { steps.push(s); };
    try {
      mark('bg'); this.createBackground();
      mark('title'); this.createTitle();
      mark('trump'); this.createTrumpBadge();
      mark('score'); this.createScoreBoard();
      mark('center'); this.createCenterCards();
      mark('playerHand'); this.createPlayerHand();
      mark('aiHand'); this.createAIHand();
      mark('status'); this.createStatusPanel();
      mark('loadLabel'); this.createLoadLabel();
      mark('startBtn'); this.createStartButton();
      mark('gameOver'); this.createGameOverNode();
      mark('audio'); AudioManager.init(this.node);

      GameAssets.loadAll((ok) => {
        try {
          this.applyImages();
          if (this.loadLabel) this.loadLabel.node.active = false;
          if (this.startBtnNode) this.startBtnNode.active = true;
          if (ok) AudioManager.playBGM(0.28);
          else {
            this.setStatus(`资源加载失败 ${GameAssets.failedKeys.length} 项（详见屏幕上方）`);
            this.showLoadFailures(GameAssets.failedKeys);
          }
        } catch (e) {
          this.showDiagnostic('loadAll callback', steps, e as Error);
        }
      });
      mark('waitLoad');
    } catch (e) {
      this.showDiagnostic('onLoad', steps, e as Error);
      return;
    }

    const callbacks: GameEventCallbacks = {
      onTrumpRevealed: (suit, card) => this.onTrumpRevealed(suit, card),
      onCardPlayed: (card, player, isLead) => this.onCardPlayed(card, player, isLead),
      onRoundComplete: (result, lead, resp) => this.onRoundComplete(result, lead, resp),
      onCardsDrawn: (_p, _a) => this.refreshHands(),
      onTurnChanged: (player) => this.onTurnChanged(player),
      onGameOver: (ps, as, w) => this.onGameOver(ps, as, w),
      onStateChanged: () => this.refreshHands(),
    };
    this.gameManager = new GameManager(callbacks);
  }

  onDestroy(): void {
    if (this.roundTimer) clearTimeout(this.roundTimer);
    AudioManager.stopBGM();
  }

  /** 运行时诊断：把异常和已完成步骤画到屏幕上，替代黑屏。定位后删除。 */
  private showDiagnostic(where: string, steps: string[], err: Error): void {
    console.error('[GameUI diagnostic]', where, steps.join(' > '), err);
    const layer = new Node('__diagnostic');
    layer.addComponent(UITransform).setContentSize(1280, 720);
    this.node.addChild(layer);

    const g = layer.addComponent(Graphics);
    g.fillColor = new Color(20, 20, 28, 255);
    g.rect(-640, -360, 1280, 720);
    g.fill();

    const msg = `${where}: ${err && err.message ? err.message : String(err)}`;
    const stack = err && err.stack ? err.stack.split('\n').slice(0, 6).join('\n') : '';
    this.makeLabel('运行错误（请把这段文字发给我）', 30, 1100, 60, 0, 250,
      new Color(255, 120, 120), layer);
    this.makeLabel(msg, 22, 1100, 90, 0, 160, new Color(255, 220, 120), layer);
    this.makeLabel('已完成: ' + steps.join(' > '), 18, 1100, 60, 0, 70,
      new Color(180, 230, 255), layer);
    this.makeLabel(stack, 14, 1120, 240, 0, -120, new Color(200, 200, 200), layer);
  }

  /** 临时诊断：把加载失败的资源 key 列到屏幕上。定位后删除。 */
  private showLoadFailures(keys: string[]): void {
    const layer = new Node('__loadFailed');
    layer.addComponent(UITransform).setContentSize(1280, 720);
    this.node.addChild(layer);
    const g = layer.addComponent(Graphics);
    g.fillColor = new Color(24, 18, 18, 235);
    g.rect(-640, -360, 1280, 720);
    g.fill();
    this.makeLabel(`资源加载失败 ${keys.length} 项（请把这段发给我）`, 28, 1160, 60, 0, 260,
      new Color(255, 140, 140), layer);
    const groups: Record<string, number> = { img: 0, aud: 0 };
    for (const k of keys) {
      if (k.startsWith('img:')) groups.img++;
      else if (k.startsWith('aud:')) groups.aud++;
    }
    this.makeLabel(`图片失败: ${groups.img} / 62    音频失败: ${groups.aud} / 7`,
      22, 1160, 50, 0, 200, new Color(255, 220, 120), layer);
    const sample = keys.slice(0, 8).join('\n');
    this.makeLabel(sample, 18, 1160, 260, 0, 30, new Color(200, 230, 255), layer);
  }

  // ---------------- 通用构件 ----------------

  private makeLabel(
    text: string, fontSize: number, w: number, h: number, x: number, y: number,
    color: Color, parent?: Node,
  ): Label {
    const n = new Node('lbl');
    n.addComponent(UITransform).setContentSize(w, h);
    n.setPosition(x, y);
    const l = n.addComponent(Label);
    l.string = text;
    l.fontSize = fontSize;
    l.lineHeight = h;
    l.horizontalAlign = Label.HorizontalAlign.CENTER;
    l.verticalAlign = Label.VerticalAlign.CENTER;
    l.color = color;
    (parent ?? this.node).addChild(n);
    return l;
  }

  private makePanel(parent: Node, name: string, w: number, h: number, x: number, y: number): Sprite {
    const n = new Node(name);
    n.addComponent(UITransform).setContentSize(w, h);
    n.setPosition(x, y);
    const sp = n.addComponent(Sprite);
    sp.sizeMode = Sprite.SizeMode.CUSTOM;
    parent.addChild(n);
    return sp;
  }

  private applyImages(): void {
    const bind = (sp: Sprite | null, key: string): void => {
      if (!sp) return;
      const frame = GameAssets.frame(key);
      if (frame) sp.spriteFrame = frame;
    };
    const bg = GameAssets.frame('table_bg');
    if (bg && this.bgSprite) {
      this.bgSprite.spriteFrame = bg;
      if (this.bgGraphics) this.bgGraphics.enabled = false;
    }
    bind(this.scorePanelSprite, 'panel_score');
    bind(this.statusPanelSprite, 'panel_status');
    bind(this.trumpBadgeSprite, 'badge_trump');
    bind(this.startBtnSprite, 'btn_normal');
  }

  private popNode(node: Node): void {
    node.setScale(new Vec3(0.6, 0.6, 1));
    tween(node).to(0.24, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
  }

  private showFloatingText(text: string, color: Color): void {
    const n = new Node('float');
    n.addComponent(UITransform).setContentSize(460, 54);
    n.setPosition(120, 130);
    const l = n.addComponent(Label);
    l.string = text;
    l.fontSize = 34;
    l.lineHeight = 54;
    l.horizontalAlign = Label.HorizontalAlign.CENTER;
    l.verticalAlign = Label.VerticalAlign.CENTER;
    l.color = color;
    const op = n.addComponent(UIOpacity);
    this.node.addChild(n);
    tween(n).to(0.9, { position: new Vec3(120, 195, 0) }, { easing: 'sineOut' }).start();
    tween(op).to(0.9, { opacity: 0 }).call(() => n.destroy()).start();
  }

  private cardName(c: CardData): string {
    if (c.rank === Rank.BigJoker) return '大王';
    if (c.rank === Rank.SmallJoker) return '小王';
    return SUIT_NAMES[c.suit] + RANK_NAMES[c.rank];
  }

  // ---------------- 场景搭建 ----------------

  private createBackground(): void {
    const bg = new Node('bg');
    bg.addComponent(UITransform).setContentSize(1280, 720);
    this.node.addChild(bg);

    // 矢量底色层（子节点，避免与 Sprite 同节点冲突）
    const base = new Node('base');
    base.addComponent(UITransform).setContentSize(1280, 720);
    const g = base.addComponent(Graphics);
    g.fillColor = new Color(12, 74, 50);
    g.rect(-640, -360, 1280, 720);
    g.fill();
    bg.addChild(base);
    this.bgGraphics = g;

    // 图片层：单独节点，独占 UIRenderer
    const img = new Node('image');
    img.addComponent(UITransform).setContentSize(1280, 720);
    this.bgSprite = img.addComponent(Sprite);
    this.bgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
    bg.addChild(img);
  }

  private createTitle(): void {
    this.makeLabel('小 百 分', 30, 220, 42, -485, 205, new Color(238, 200, 118));
  }

  private createTrumpBadge(): void {
    const sp = this.makePanel(this.node, 'trumpBadge', 230, 54, -485, 268);
    this.trumpBadgeSprite = sp;
    this.trumpLabel = this.makeLabel('主牌: -', 22, 220, 48, 0, 0, new Color(255, 236, 180), sp.node);
  }

  private createScoreBoard(): void {
    const sp = this.makePanel(this.node, 'scorePanel', 300, 168, 480, 250);
    this.scorePanelSprite = sp;
    this.playerScoreLabel = this.makeLabel('玩家  0 分', 26, 280, 44, 0, 38, new Color(255, 226, 150), sp.node);
    this.aiScoreLabel = this.makeLabel('对手  0 分', 26, 280, 44, 0, -10, new Color(220, 230, 240), sp.node);
    this.makeLabel('本局得分', 17, 280, 30, 0, 66, new Color(210, 190, 140), sp.node);
  }

  private createCenterCards(): void {
    const n = new Node('center');
    n.addComponent(UITransform).setContentSize(400, 200);
    n.setPosition(0, 30);
    this.node.addChild(n);

    const c1 = new Node('cc1');
    c1.setPosition(-88, 0);
    this.centerCard1 = c1.addComponent(CardRenderer);
    n.addChild(c1);

    const c2 = new Node('cc2');
    c2.setPosition(88, 0);
    this.centerCard2 = c2.addComponent(CardRenderer);
    n.addChild(c2);

    c1.active = false;
    c2.active = false;
  }

  private createPlayerHand(): void {
    const n = new Node('ph');
    n.addComponent(UITransform).setContentSize(900, 200);
    n.setPosition(0, -258);
    const ctrl = n.addComponent(HandController);
    ctrl.setOwner(PlayerId.Player);
    ctrl.setOnCardClick((card) => this.gameManager?.playerPlayCard(card));
    this.node.addChild(n);
    this.playerHandCtrl = ctrl;
  }

  private createAIHand(): void {
    const n = new Node('ah');
    n.addComponent(UITransform).setContentSize(900, 200);
    n.setPosition(0, 252);
    const ctrl = n.addComponent(HandController);
    ctrl.setOwner(PlayerId.AI);
    this.node.addChild(n);
    this.aiHandCtrl = ctrl;
  }

  private createStatusPanel(): void {
    const sp = this.makePanel(this.node, 'statusPanel', 760, 62, 0, -128);
    this.statusPanelSprite = sp;
    this.statusLabel = this.makeLabel('', 24, 740, 56, 0, 0, new Color(255, 244, 205), sp.node);
  }

  private createLoadLabel(): void {
    this.loadLabel = this.makeLabel('正在准备牌桌…', 28, 500, 60, 0, -10, new Color(255, 235, 180));
  }

  private createStartButton(): void {
    const n = new Node('startBtn');
    n.addComponent(UITransform).setContentSize(240, 66);
    n.setPosition(0, -10);
    const sp = n.addComponent(Sprite);
    sp.sizeMode = Sprite.SizeMode.CUSTOM;
    this.startBtnSprite = sp;
    this.makeLabel('开始游戏', 30, 230, 60, 0, 0, new Color(255, 240, 200), n);
    n.on(Node.EventType.TOUCH_END, () => {
      tween(n).to(0.07, { scale: new Vec3(0.93, 0.93, 1) })
        .to(0.07, { scale: new Vec3(1, 1, 1) }).start();
      n.active = false;
      AudioManager.play('sfx_deal', 0.8);
      this.gameManager?.startGame();
    });
    this.node.addChild(n);
    this.startBtnNode = n;
    n.active = false;
  }

  private createGameOverNode(): void {
    const n = new Node('gameOver');
    n.addComponent(UITransform).setContentSize(1280, 720);
    this.node.addChild(n);
    this.gameOverNode = n;
    n.active = false;
  }

  private setStatus(text: string): void {
    if (this.statusLabel) this.statusLabel.string = text;
  }

  // ---------------- 事件回调 ----------------

  private onTrumpRevealed(suit: Suit, card: CardData): void {
    const symbol = suit === Suit.Joker ? '★' : SUIT_SYMBOLS[suit];
    if (this.trumpLabel) this.trumpLabel.string = `主牌 ${symbol} ${SUIT_NAMES[suit]}`;
    this.setStatus(`翻出 ${this.cardName(card)}　本局主牌：${SUIT_NAMES[suit]}`);
  }

  private onCardPlayed(card: CardData, player: PlayerId, isLead: boolean): void {
    if (player === PlayerId.Player) this.playerHandCtrl?.removeCard(card);
    else this.aiHandCtrl?.removeCard(card);

    const target = isLead ? this.centerCard1 : this.centerCard2;
    target?.setCard(card);
    if (target) {
      target.node.active = true;
      this.popNode(target.node);
    }

    const who = player === PlayerId.Player ? '你' : '对手';
    this.setStatus(`${who}打出 ${this.cardName(card)}`);
    AudioManager.play('sfx_play', 0.85);
  }

  private onRoundComplete(result: RoundResult, lead: CardData, resp: CardData): void {
    this.centerCard1?.setCard(lead);
    this.centerCard2?.setCard(resp);

    const state = this.gameManager?.getState();
    if (this.playerScoreLabel) this.playerScoreLabel.string = `玩家  ${state?.playerScore ?? 0} 分`;
    if (this.aiScoreLabel) this.aiScoreLabel.string = `对手  ${state?.aiScore ?? 0} 分`;

    const won = result.winner === PlayerId.Player;
    const who = won ? '你' : '对手';
    this.setStatus(`本墩 ${who}赢下，得 ${result.points} 分`);
    this.showFloatingText(`${who} +${result.points}`, won
      ? new Color(255, 222, 120) : new Color(180, 210, 255));
    AudioManager.play(won ? 'sfx_win' : 'sfx_lose', 0.8);

    if (this.roundTimer) clearTimeout(this.roundTimer);
    this.roundTimer = setTimeout(() => {
      if (this.centerCard1) this.centerCard1.node.active = false;
      if (this.centerCard2) this.centerCard2.node.active = false;
    }, 1900);
  }

  private onTurnChanged(player: PlayerId): void {
    if (player === PlayerId.Player) {
      const valid = this.gameManager?.getValidPlays() ?? [];
      this.playerHandCtrl?.setValidCards(valid);
      this.playerHandCtrl?.setInteractive(true);
      this.setStatus('轮到你出牌 · 点击高亮的牌');
    } else {
      this.playerHandCtrl?.setInteractive(false);
      this.setStatus('对手思考中…');
    }
  }

  private onGameOver(playerScore: number, aiScore: number, winner: string): void {
    if (this.roundTimer) clearTimeout(this.roundTimer);
    if (this.centerCard1) this.centerCard1.node.active = false;
    if (this.centerCard2) this.centerCard2.node.active = false;
    this.playerHandCtrl?.setInteractive(false);

    const root = this.gameOverNode!;
    for (const child of root.children.slice()) {
      child.removeFromParent();
      child.destroy();
    }

    const panel = this.makePanel(root, 'resultPanel', 600, 330, 0, 0);
    const frame = GameAssets.frame('panel_result');
    if (frame) panel.spriteFrame = frame;
    this.resultPanelSprite = panel;

    const win = winner === '玩家';
    const title = winner === '平局' ? '平 局' : (win ? '你 赢 了 ！' : '对手获胜');
    this.makeLabel(title, 42, 560, 64, 0, 96,
      winner === '平局' ? new Color(230, 220, 180)
        : (win ? new Color(255, 218, 110) : new Color(190, 214, 245)), panel.node);
    this.makeLabel(`玩家 ${playerScore}  :  ${aiScore} 对手`, 30, 560, 54, 0, 22,
      new Color(255, 245, 215), panel.node);
    this.makeLabel(`全副牌 100 分 · 得分高者胜`, 18, 560, 34, 0, -26,
      new Color(205, 195, 160), panel.node);

    const btn = new Node('restart');
    btn.addComponent(UITransform).setContentSize(240, 66);
    btn.setPosition(0, -92);
    const bs = btn.addComponent(Sprite);
    bs.sizeMode = Sprite.SizeMode.CUSTOM;
    const bf = GameAssets.frame('btn_normal');
    if (bf) bs.spriteFrame = bf;
    this.makeLabel('再来一局', 28, 230, 60, 0, 0, new Color(255, 240, 200), btn);
    btn.on(Node.EventType.TOUCH_END, () => {
      tween(btn).to(0.07, { scale: new Vec3(0.93, 0.93, 1) })
        .to(0.07, { scale: new Vec3(1, 1, 1) }).start();
      root.active = false;
      AudioManager.play('sfx_deal', 0.8);
      this.gameManager?.startGame();
    });
    panel.node.addChild(btn);

    root.active = true;
    this.setStatus('');
    AudioManager.play(win ? 'sfx_victory' : (winner === '平局' ? 'sfx_win' : 'sfx_defeat'), 0.9);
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
