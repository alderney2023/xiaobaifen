import { Node, AudioSource } from 'cc';
import { GameAssets } from '../ui/GameAssets';

/** 全局音效播放器：两条独立音轨，音效走 playOneShot，BGM 循环播放。 */
export class AudioManager {
  private static sfx: AudioSource | null = null;
  private static bgm: AudioSource | null = null;
  private static muted = false;

  static init(host: Node): void {
    if (this.sfx) return;
    const s = new Node('sfxSource');
    const b = new Node('bgmSource');
    host.addChild(s);
    host.addChild(b);
    this.sfx = s.addComponent(AudioSource);
    this.bgm = b.addComponent(AudioSource);
  }

  static play(name: string, volume = 1): void {
    if (this.muted || !this.sfx) return;
    const clip = GameAssets.clip(name);
    if (clip) this.sfx.playOneShot(clip, volume);
  }

  static playBGM(volume = 0.3): void {
    if (!this.bgm || this.bgm.playing || this.muted) return;
    const clip = GameAssets.clip('bgm');
    if (!clip) return;
    this.bgm.clip = clip;
    this.bgm.loop = true;
    this.bgm.volume = volume;
    this.bgm.play();
  }

  static stopBGM(): void {
    if (this.bgm) this.bgm.stop();
  }

  static setMuted(value: boolean): void {
    this.muted = value;
    if (this.bgm) this.bgm.volume = value ? 0 : 0.3;
    if (this.sfx) this.sfx.volume = value ? 0 : 1;
  }

  static get isMuted(): boolean {
    return this.muted;
  }
}
