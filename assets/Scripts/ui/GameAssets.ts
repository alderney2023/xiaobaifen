import { resources, SpriteFrame, AudioClip } from 'cc';
import { CardData, Suit } from '../core/Constants';

/**
 * 资源仓库：一次性预加载 resources 目录下的图片与音频。
 * 任何资源缺失都不会抛异常，只会回退到 Graphics 绘制 / 静音，
 * 保证即使资源没导入也能继续玩。
 */
const SUIT_KEY: Record<Suit, string> = {
  [Suit.Spade]: 'spade',
  [Suit.Heart]: 'heart',
  [Suit.Club]: 'club',
  [Suit.Diamond]: 'diamond',
  [Suit.Joker]: 'joker',
};

const IMAGE_KEYS: string[] = [];
for (const s of [Suit.Spade, Suit.Heart, Suit.Club, Suit.Diamond]) {
  for (let r = 3; r <= 15; r++) {
    IMAGE_KEYS.push(`card_${SUIT_KEY[s]}_${r}`);
  }
}
IMAGE_KEYS.push(
  'card_joker_16', 'card_joker_17', 'card_back', 'table_bg',
  'panel_score', 'panel_status', 'panel_result',
  'btn_normal', 'btn_pressed', 'badge_trump',
);

const AUDIO_KEYS = [
  'sfx_play', 'sfx_deal', 'sfx_win', 'sfx_lose',
  'sfx_victory', 'sfx_defeat', 'bgm',
];

export class GameAssets {
  private static frames: Map<string, SpriteFrame> = new Map();
  private static clips: Map<string, AudioClip> = new Map();
  private static isReady = false;
  static failedKeys: string[] = [];

  static get ready(): boolean {
    return this.isReady;
  }

  static get loadedCount(): number {
    return this.frames.size + this.clips.size;
  }

  static loadAll(onDone: (ok: boolean) => void): void {
    const total = IMAGE_KEYS.length + AUDIO_KEYS.length;
    let done = 0;
    this.failedKeys = [];
    const fail = (key: string, err: unknown): void => {
      const msg = err instanceof Error ? err.message : String(err);
      this.failedKeys.push(`${key}(${msg.slice(0, 60)})`);
      console.warn('[GameAssets] load failed:', key, err);
    };
    const tick = (): void => {
      done++;
      if (done >= total) {
        this.isReady = true;
        onDone(this.failedKeys.length === 0);
      }
    };

    for (const key of IMAGE_KEYS) {
      // Cocos 3.x: 图片主资源是 cc.ImageAsset，SpriteFrame 是子资源，路径须带 /spriteFrame
      resources.load(`images/${key}/spriteFrame`, SpriteFrame, (err, asset: SpriteFrame) => {
        if (!err && asset) this.frames.set(key, asset);
        else fail(`img:${key}`, err);
        tick();
      });
    }
    for (const key of AUDIO_KEYS) {
      resources.load(`audio/${key}`, AudioClip, (err, asset: AudioClip) => {
        if (!err && asset) this.clips.set(key, asset);
        else fail(`aud:${key}`, err);
        tick();
      });
    }
  }

  static cardKey(card: CardData): string {
    return `card_${SUIT_KEY[card.suit]}_${card.rank}`;
  }

  static frame(key: string): SpriteFrame | null {
    return this.frames.get(key) ?? null;
  }

  static cardFrame(card: CardData): SpriteFrame | null {
    return this.frames.get(this.cardKey(card)) ?? null;
  }

  static clip(key: string): AudioClip | null {
    return this.clips.get(key) ?? null;
  }
}
