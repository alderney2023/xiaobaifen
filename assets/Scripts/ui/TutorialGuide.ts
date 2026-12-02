import {
  Node, UITransform, Graphics, Label, Color, UIOpacity, tween, Tween, sys,
} from 'cc';

/**
 * 新手引导（A 方案）：
 * - 首次进入显示 3 页规则卡，看完后写入 localStorage，之后不再出现；
 * - 首局在关键节点弹情境气泡，每个提示点每局只弹一次。
 * 仅由 GameUI 持有，不改动 GameManager 判定层。
 */
export class TutorialGuide {
  private static readonly KEY = 'xbf_tutorial_v1';

  private readonly host: Node;
  /** 是否在首局显示气泡：只取构造时刻的值，避免看完规则卡后气泡被一起关掉 */
  private readonly hintsEnabled: boolean;
  private bubble: Node | null = null;
  private bubbleLabel: Label | null = null;
  private fade: Tween<UIOpacity> | null = null;
  private shownIds = new Set<string>();
  private queue: { text: string; seconds: number }[] = [];
  private introNode: Node | null = null;

  constructor(host: Node) {
    this.host = host;
    this.hintsEnabled = sys.localStorage.getItem(TutorialGuide.KEY) !== '1';
  }

  static get shouldShowIntro(): boolean {
    return sys.localStorage.getItem(this.KEY) !== '1';
  }

  static markIntroDone(): void {
    sys.localStorage.setItem(this.KEY, '1');
  }

  /** 每局开局时重置气泡记录 */
  resetRound(): void {
    this.shownIds.clear();
    this.queue.length = 0;
    if (this.fade) this.fade.stop();
    this.hideBubble();
  }

  hideBubble(): void {
    if (this.bubble) this.bubble.active = false;
  }

  private ensureBubble(): void {
    if (this.bubble) return;
    const n = new Node('tutorialBubble');
    n.addComponent(UITransform).setContentSize(720, 64);
    const g = n.addComponent(Graphics);
    g.fillColor = new Color(12, 36, 28, 238);
    g.roundRect(-360, -32, 720, 64, 12);
    g.fill();
    g.strokeColor = new Color(226, 178, 78, 255);
    g.lineWidth = 2;
    g.stroke();

    const txt = new Node('txt');
    txt.addComponent(UITransform).setContentSize(700, 60);
    const label = txt.addComponent(Label);
    label.fontSize = 21;
    label.lineHeight = 30;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.color = new Color(255, 240, 200);
    n.addChild(txt);

    n.setPosition(0, -72);
    n.addComponent(UIOpacity);
    this.host.addChild(n);
    this.bubble = n;
    this.bubbleLabel = label;
  }

  /** 情境提示：同一 id 每局只弹一次；多条提示排队依次显示，互不覆盖 */
  showOnce(id: string, text: string, seconds = 2.8): void {
    if (!this.hintsEnabled || this.shownIds.has(id)) return;
    this.shownIds.add(id);
    this.queue.push({ text, seconds });
    if (this.bubble && this.bubble.active) return;
    this.showNext();
  }

  private showNext(): void {
    const item = this.queue.shift();
    if (!item) return;
    this.ensureBubble();
    if (!this.bubble || !this.bubbleLabel) return;
    this.bubbleLabel.string = item.text;
    this.bubble.active = true;
    const op = this.bubble.getComponent(UIOpacity)!;
    if (this.fade) this.fade.stop();
    op.opacity = 0;
    this.fade = tween(op)
      .to(0.2, { opacity: 255 })
      .delay(item.seconds)
      .to(0.3, { opacity: 0 })
      .call(() => {
        this.hideBubble();
        this.showNext();
      })
      .start();
  }

  /** 首次规则卡：3 页；点完写 localStorage 后回调（回调里直接开局） */
  showIntro(onDone: () => void): void {
    if (this.introNode) return;
    const layer = new Node('tutorialIntro');
    layer.addComponent(UITransform).setContentSize(1280, 720);
    const shade = layer.addComponent(Graphics);
    shade.fillColor = new Color(0, 0, 0, 210);
    shade.rect(-640, -360, 1280, 720);
    shade.fill();
    this.host.addChild(layer);
    this.introNode = layer;

    const panel = new Node('panel');
    panel.addComponent(UITransform).setContentSize(760, 440);
    const pg = panel.addComponent(Graphics);
    pg.fillColor = new Color(14, 48, 36, 252);
    pg.roundRect(-380, -220, 760, 440, 18);
    pg.fill();
    pg.strokeColor = new Color(226, 178, 78, 255);
    pg.lineWidth = 2;
    pg.stroke();
    layer.addChild(panel);

    const title = new Node('title');
    title.addComponent(UITransform).setContentSize(700, 60);
    title.setPosition(0, 150);
    const tl = title.addComponent(Label);
    tl.fontSize = 32;
    tl.lineHeight = 60;
    tl.horizontalAlign = Label.HorizontalAlign.CENTER;
    tl.color = new Color(255, 218, 110);
    panel.addChild(title);

    const body = new Node('body');
    body.addComponent(UITransform).setContentSize(690, 220);
    body.setPosition(0, 20);
    const bl = body.addComponent(Label);
    bl.fontSize = 24;
    bl.lineHeight = 40;
    bl.horizontalAlign = Label.HorizontalAlign.CENTER;
    bl.verticalAlign = Label.VerticalAlign.CENTER;
    bl.color = new Color(255, 245, 215);
    panel.addChild(body);

    const hint = new Node('hint');
    hint.addComponent(UITransform).setContentSize(690, 30);
    hint.setPosition(0, -128);
    const hl = hint.addComponent(Label);
    hl.string = '点击按钮继续';
    hl.fontSize = 16;
    hl.lineHeight = 30;
    hl.horizontalAlign = Label.HorizontalAlign.CENTER;
    hl.color = new Color(190, 190, 175);
    panel.addChild(hint);

    const btn = new Node('next');
    btn.addComponent(UITransform).setContentSize(220, 58);
    btn.setPosition(0, -170);
    const bg = btn.addComponent(Graphics);
    bg.fillColor = new Color(150, 48, 40, 255);
    bg.roundRect(-110, -29, 220, 58, 10);
    bg.fill();
    bg.strokeColor = new Color(226, 178, 78, 255);
    bg.lineWidth = 2;
    bg.stroke();
    const bl2 = new Node('label');
    bl2.addComponent(UITransform).setContentSize(210, 54);
    const nl = bl2.addComponent(Label);
    nl.fontSize = 26;
    nl.lineHeight = 54;
    nl.horizontalAlign = Label.HorizontalAlign.CENTER;
    nl.verticalAlign = Label.VerticalAlign.CENTER;
    nl.color = new Color(255, 240, 200);
    btn.addChild(bl2);
    panel.addChild(btn);

    const pages: [string, string][] = [
      ['目标 · 抢 100 分', '5 = 5 分    10 = 10 分    K = 10 分\n全副牌共 100 分\n赢下这一墩，就拿走两张牌的分数\n分数高的一方获胜'],
      ['主牌 · 翻牌决定', '开局翻出一张牌，它的花色就是本局主牌\n主牌 + 大小王 + 四张 2 永远压过普通牌\n左上角徽章会一直显示当前主牌'],
      ['跟牌 · 必须跟', '对手出普通花色 → 你有同花色就必须跟\n只有没有同花色时，才能出别的牌\n轮到你时，高亮抬起的牌就是合法牌'],
    ];
    let idx = 0;
    const render = (): void => {
      tl.string = pages[idx][0];
      bl.string = pages[idx][1];
      nl.string = idx === pages.length - 1 ? '开始游戏' : '下一页';
      hl.string = idx === pages.length - 1 ? '准备发牌' : `第 ${idx + 1} / ${pages.length} 页`;
    };
    render();
    btn.on(Node.EventType.TOUCH_END, () => {
      idx++;
      if (idx >= pages.length) {
        TutorialGuide.markIntroDone();
        layer.destroy();
        this.introNode = null;
        onDone();
      } else {
        render();
      }
    });
  }
}
