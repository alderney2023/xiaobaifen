# -*- coding: utf-8 -*-
"""
小百分 · 游戏资产生成器
用法: python tools/generate_assets.py
依赖: pip install Pillow

生成内容:
  assets/resources/images/  54 张牌面 + 牌背 + 1280x720 桌面背景 + UI 图片
  assets/resources/audio/   出牌/赢墩/输墩/发牌/胜利/失败音效 + 循环 BGM

命名规则与 Constants.ts 的 Rank/Suit 数值一一对应，便于代码拼接路径:
  card_{suit}_{rank}.png   suit: spade/heart/club/diamond/joker
  joker: rank 16 = 小王, 17 = 大王
"""
import os
import math
import random
import struct
import wave
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'assets', 'resources')
IMG_DIR = os.path.join(RES, 'images')
AUD_DIR = os.path.join(RES, 'audio')
os.makedirs(IMG_DIR, exist_ok=True)
os.makedirs(AUD_DIR, exist_ok=True)

FONT_BOLD = 'C:/Windows/Fonts/msyhbd.ttc'
FONT_REG = 'C:/Windows/Fonts/simhei.ttf'
FONT_LATIN = 'C:/Windows/Fonts/arialbd.ttf'

SUIT_FILE = {0: 'spade', 1: 'heart', 2: 'club', 3: 'diamond'}
RANKS = list(range(3, 16))  # 3..2
RANK_TEXT = {11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2'}

RED = (198, 42, 48)
BLACK = (28, 34, 44)
GOLD = (226, 178, 78)

S = 4                 # 超采样倍数，保证抗锯齿
CW, CH = 120, 180     # 单张牌最终尺寸


def font(size, bold=True, latin=False, chinese=False):
    size = int(size * S)
    path = FONT_LATIN if latin else (FONT_BOLD if bold else FONT_REG)
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def rrect(d, box, r, fill=None, outline=None, width=1, scale=S):
    """在超采样画布上画圆角矩形。scale=S 用于牌面（4倍画布），scale=1 用于原尺寸面板。"""
    d.rounded_rectangle(
        tuple(int(v * scale) for v in box), radius=int(r * scale),
        fill=fill, outline=outline, width=max(1, int(width * scale)),
    )


def heart_points(cx, cy, w, h):
    pts = []
    for i in range(73):
        t = 2 * math.pi * i / 72
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((cx * S + x * w * S / 32, cy * S - y * h * S / 29))
    return pts


def draw_suit(d, suit, cx, cy, w, h, color):
    """在超采样坐标系下绘制花色图形，cx/cy/w/h 为最终坐标系数值"""
    c = tuple(color)
    if suit == 1:  # 红心
        d.polygon(heart_points(cx, cy, w, h), fill=c)
    elif suit == 0:  # 黑桃：倒心 + 柄
        pts = []
        for i in range(73):
            t = 2 * math.pi * i / 72
            x = 16 * math.sin(t) ** 3
            y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
            pts.append((cx * S + x * w * S / 32, cy * S + y * h * S / 29))
        d.polygon(pts, fill=c)
        d.polygon([
            (cx * S - w * S * 0.13, cy * S + h * S * 0.35),
            (cx * S + w * S * 0.13, cy * S + h * S * 0.35),
            (cx * S + w * S * 0.30, cy * S + h * S * 0.60),
            (cx * S - w * S * 0.30, cy * S + h * S * 0.60),
        ], fill=c)
    elif suit == 3:  # 方块
        d.polygon([
            (cx * S, cy * S - h * S / 2),
            (cx * S + w * S / 2, cy * S),
            (cx * S, cy * S + h * S / 2),
            (cx * S - w * S / 2, cy * S),
        ], fill=c)
    elif suit == 2:  # 梅花
        r = w * S * 0.29
        for ox, oy in [(-r * 0.9, -r * 0.25), (r * 0.9, -r * 0.25), (0, -r * 1.25)]:
            d.ellipse([cx * S + ox - r, cy * S + oy - r, cx * S + ox + r, cy * S + oy + r], fill=c)
        d.polygon([
            (cx * S - r * 0.30, cy * S),
            (cx * S + r * 0.30, cy * S),
            (cx * S + r * 0.85, cy * S + h * S * 0.55),
            (cx * S - r * 0.85, cy * S + h * S * 0.55),
        ], fill=c)


def draw_corner(d, text, suit, color, x, y, scale=1.0, flip=False):
    """绘制左上/右下角标。flip=True 用于右下角倒置标记"""
    fs = font(26 * scale, bold=True, latin=text.isascii())
    sx = x * S
    sy = y * S
    if flip:
        layer = Image.new('RGBA', (CW * S, CH * S), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        ld.text((sx, sy), text, font=fs, fill=color)
        if suit != 4:
            draw_suit(ld, suit, x + 3, y + 34, 12 * scale, 14 * scale, color)
        layer = layer.rotate(180, center=(CW * S / 2, CH * S / 2))
        return layer
    d.text((sx, sy), text, font=fs, fill=color)
    if suit != 4:
        draw_suit(d, suit, x + 3, y + 34, 12 * scale, 14 * scale, color)
    return None


SUIT_CHAR = {0: '\u2660', 1: '\u2665', 2: '\u2663', 3: '\u2666', 4: ''}


def make_card(suit, rank, points=0, joker=None):
    img = Image.new('RGBA', (CW * S, CH * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # 阴影 + 白底 + 双层描边
    rrect(d, (3, 5, CW - 2, CH - 2), 9, fill=(0, 0, 0, 55))
    rrect(d, (2, 2, CW - 2, CH - 3), 9, fill=(255, 255, 255, 255), outline=(196, 196, 196, 255), width=1)
    rrect(d, (6, 6, CW - 6, CH - 7), 6, fill=None, outline=(232, 232, 232, 255), width=1)

    if joker is not None:
        col = RED if joker == 'big' else (40, 90, 170)
        # 中央皇冠
        d.polygon([
            (28 * S, 108 * S), (36 * S, 78 * S), (48 * S, 94 * S),
            (60 * S, 72 * S), (72 * S, 94 * S), (84 * S, 78 * S), (92 * S, 108 * S),
        ], fill=(*GOLD, 255))
        d.rectangle([28 * S, 108 * S, 92 * S, 115 * S], fill=(*GOLD, 255))
        d.ellipse([58 * S, 62 * S, 62 * S, 66 * S], fill=(220, 40, 50, 255))
        d.text((60 * S, 122 * S), 'JOKER', font=font(17, latin=True), fill=(*col, 255), anchor='mm')
        d.text((60 * S, 146 * S), '大 王' if joker == 'big' else '小 王',
               font=font(18, chinese=True), fill=(*col, 255), anchor='mm')
        draw_corner(d, '大' if joker == 'big' else '小', 4, (*col, 255), 10, 8)
        flipped = draw_corner(d, 'J', 4, (*col, 255), 10, 8, flip=True)
        if flipped:
            img = Image.alpha_composite(img, flipped)
    else:
        col = RED if suit in (1, 3) else BLACK
        text = RANK_TEXT.get(rank, str(rank))
        draw_corner(d, text, suit, (*col, 255), 10, 8)

        # 中央主图案：所有点数统一为大花色，J/Q/K 保持一致的简洁风格
        draw_suit(d, suit, 60, 92, 46, 58, col)
        if rank >= 10:
            draw_suit(d, suit, 60, 92, 30, 38, (255, 255, 255, 210))

        flipped = draw_corner(d, text, suit, (*col, 255), 10, 8, flip=True)
        if flipped:
            img = Image.alpha_composite(img, flipped)

        # 计分角标：5 / 10 / K 各带分标，帮助玩家快速识别
        if points > 0:
            d.ellipse([96 * S, 10 * S, 114 * S, 28 * S], fill=(*GOLD, 255), outline=(150, 105, 30, 255), width=1 * S)
            d.text((105 * S, 19 * S), str(points), font=font(11, latin=True), fill=(60, 35, 10, 255), anchor='mm')

    return img.resize((CW, CH), Image.LANCZOS)


def make_card_back():
    img = Image.new('RGBA', (CW * S, CH * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rrect(d, (2, 2, CW - 2, CH - 3), 9, fill=(24, 48, 96, 255), outline=(238, 208, 128, 255), width=2)
    rrect(d, (8, 8, CW - 8, CH - 9), 6, fill=None, outline=(196, 160, 84, 255), width=1)
    # 菱形网格
    for i in range(-CH, CW + CH, 16):
        d.line([(i * S, 0), (i * S + CH * S, CH * S)], fill=(210, 175, 100, 45), width=1 * S)
        d.line([(i * S, CH * S), (i * S + CH * S, 0)], fill=(210, 175, 100, 45), width=1 * S)
    rrect(d, (10, 10, CW - 10, CH - 11), 6, fill=(16, 38, 80, 120), outline=(238, 208, 128, 255), width=1)
    # 中央徽章
    d.ellipse([30 * S, 62 * S, 90 * S, 122 * S], fill=(150, 32, 42, 255), outline=(*GOLD, 255), width=2 * S)
    d.ellipse([36 * S, 68 * S, 84 * S, 116 * S], fill=None, outline=(238, 208, 128, 180), width=1 * S)
    d.text((60 * S, 88 * S), '百分', font=font(21, chinese=True), fill=(255, 238, 190, 255), anchor='mm')
    d.text((60 * S, 108 * S), 'XIAO BAI FEN', font=font(8, latin=True), fill=(238, 208, 128, 255), anchor='mm')
    return img.resize((CW, CH), Image.LANCZOS)


def make_table_bg(w=1280, h=720):
    # 木框底
    img = Image.new('RGB', (w, h), (92, 52, 30))
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / h
        d.line([(0, y), (w, y)], fill=(int(96 - 22 * t), int(54 - 14 * t), int(30 - 8 * t)))
    random.seed(7)
    for _ in range(260):
        y = random.randint(0, h - 1)
        x0 = random.randint(0, w - 90)
        d.line([(x0, y), (x0 + random.randint(30, 130), y)], fill=(120, 72, 40), width=1)

    # 毛毡区域：低分辨率径向渐变放大，避免逐像素开销
    sw, sh = 160, 90
    glow = Image.new('L', (sw, sh))
    gp = glow.load()
    for y in range(sh):
        for x in range(sw):
            dx = (x - sw / 2) / (sw / 2)
            dy = (y - sh / 2) / (sh / 2)
            dist = min(1.0, math.sqrt(dx * dx + dy * dy) / 1.25)
            gp[x, y] = int(255 * (1 - dist * 0.78))
    glow = glow.resize((w, h), Image.BICUBIC)
    felt = Image.composite(
        Image.new('RGB', (w, h), (34, 122, 82)),
        Image.new('RGB', (w, h), (9, 62, 43)), glow,
    )
    # 轻微布纹噪点
    noise = Image.effect_noise((w, h), 9).convert('L')
    felt = Image.blend(felt, Image.composite(
        Image.new('RGB', (w, h), (46, 134, 92)),
        Image.new('RGB', (w, h), (8, 58, 40)), noise,
    ), 0.16)
    img.paste(felt.resize((w - 68, h - 68), Image.BICUBIC), (34, 34))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([34, 34, w - 35, h - 35], radius=26, outline=(210, 172, 92), width=3)
    d.rounded_rectangle([44, 44, w - 45, h - 45], radius=20, outline=(12, 48, 34), width=3)

    # 中央圆形装饰
    overlay = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.ellipse([w / 2 - 250, h / 2 - 190, w / 2 + 250, h / 2 + 190], outline=(226, 190, 110, 60), width=3)
    od.ellipse([w / 2 - 238, h / 2 - 178, w / 2 + 238, h / 2 + 178], outline=(226, 190, 110, 28), width=1)
    # 四角暗角
    for cx, cy in [(0, 0), (w, 0), (0, h), (w, h)]:
        for r in range(300, 0, -12):
            a = int(28 * (1 - r / 300))
            od.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(0, 0, 0, max(0, a)))
    img = Image.alpha_composite(img.convert('RGBA'), overlay)
    return img.convert('RGB')


def make_panel(w, h, alpha=205):
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rrect(d, (2, 2, w - 3, h - 3), 14, fill=(8, 24, 20, alpha), outline=(226, 178, 78, 235), width=2, scale=1)
    rrect(d, (8, 8, w - 9, h - 9), 10, fill=None, outline=(226, 178, 78, 90), width=1, scale=1)
    for x, y in [(16, 16), (w - 16, 16), (16, h - 16), (w - 16, h - 16)]:
        d.ellipse([x - 3, y - 3, x + 3, y + 3], fill=(*GOLD, 230))
    return img


def make_button(w, h, pressed=False):
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    top = (122, 34, 40) if not pressed else (72, 20, 26)
    bottom = (176, 62, 46) if not pressed else (112, 36, 32)
    for y in range(4, h - 4):
        t = y / h
        d.line([(6, y), (w - 7, y)], fill=tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3)) + (255,))
    rmask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(rmask).rounded_rectangle([2, 2, w - 3, h - 3], radius=12, fill=255)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(img, (0, 0), rmask)
    d = ImageDraw.Draw(out)
    d.rounded_rectangle([2, 2, w - 3, h - 3], radius=12, outline=(*GOLD, 245), width=2)
    d.rounded_rectangle([7, 6, w - 8, h // 2], radius=8, outline=(255, 220, 160, 70), width=1)
    return out


def make_badge(w, h, color=(18, 72, 52)):
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rrect(d, (2, 2, w - 3, h - 3), 10, fill=(*color, 225), outline=(*GOLD, 220), width=2, scale=1)
    return img


# ---------------- 图像生成 ----------------
def gen_images():
    count = 0
    for suit, sname in SUIT_FILE.items():
        for rank in RANKS:
            pts = 5 if rank == 5 else (10 if rank in (10, 13) else 0)
            make_card(suit, rank, pts).save(os.path.join(IMG_DIR, f'card_{sname}_{rank}.png'))
            count += 1
    for rank, name in [(16, 'small'), (17, 'big')]:
        make_card(4, rank, 0, joker=name).save(os.path.join(IMG_DIR, f'card_joker_{rank}.png'))
        count += 1
    make_card_back().save(os.path.join(IMG_DIR, 'card_back.png'))
    make_table_bg().save(os.path.join(IMG_DIR, 'table_bg.png'), quality=95)
    # 尺寸与 GameUI.ts 中节点 UITransform 严格对齐，避免拉伸导致边框变形
    make_panel(300, 168).save(os.path.join(IMG_DIR, 'panel_score.png'))
    make_panel(760, 62).save(os.path.join(IMG_DIR, 'panel_status.png'))
    make_panel(600, 330).save(os.path.join(IMG_DIR, 'panel_result.png'))
    make_button(240, 66).save(os.path.join(IMG_DIR, 'btn_normal.png'))
    make_button(240, 66, pressed=True).save(os.path.join(IMG_DIR, 'btn_pressed.png'))
    make_badge(230, 54).save(os.path.join(IMG_DIR, 'badge_trump.png'))
    print(f'[images] {count} cards + back + table + UI panels generated')


# ---------------- 音频生成 ----------------
RATE = 22050


def write_wav(name, samples):
    path = os.path.join(AUD_DIR, name)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        frames = b''.join(struct.pack('<h', max(-32767, min(32767, int(s * 32767)))) for s in samples)
        w.writeframes(frames)
    return path


def fade(samples, n=800):
    if len(samples) < n * 2:
        return samples
    for i in range(n):
        samples[i] *= i / n
        samples[-1 - i] *= i / n
    return samples


def tone(freq, dur, amp=0.3, decay=0.0, harm=0.25):
    n = int(dur * RATE)
    out = []
    for i in range(n):
        t = i / RATE
        env = math.exp(-decay * t) if decay else 1.0
        out.append(amp * env * (
            math.sin(2 * math.pi * freq * t) + harm * math.sin(4 * math.pi * freq * t)
        ))
    return out


def sfx_play():
    n = int(0.10 * RATE)
    out = []
    for i in range(n):
        t = i / RATE
        env = math.exp(-t * 42)
        out.append((random.uniform(-1, 1) * 0.32 + math.sin(2 * math.pi * 150 * t) * 0.45) * env)
    return fade(out, 120)


def sfx_deal():
    n = int(0.22 * RATE)
    out = []
    for i in range(n):
        t = i / RATE
        env = math.exp(-t * 14) * (1 if (i // 900) % 2 else 0.5)
        out.append(random.uniform(-1, 1) * 0.22 * env)
    return fade(out, 220)


def seq(notes, note_dur=0.13, amp=0.26):
    out = []
    for freq in notes:
        seg = tone(freq, note_dur, amp=amp, decay=3.2, harm=0.18)
        out.extend(seg)
        out.extend([0.0] * int(0.012 * RATE))
    return fade(out, 200)


def gen_audio():
    write_wav('sfx_play.wav', sfx_play())
    write_wav('sfx_deal.wav', sfx_deal())
    write_wav('sfx_win.wav', seq([523.25, 659.25, 783.99]))
    write_wav('sfx_lose.wav', seq([392.0, 311.13], note_dur=0.17, amp=0.22))
    write_wav('sfx_victory.wav', seq([523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5], note_dur=0.16, amp=0.28))
    write_wav('sfx_defeat.wav', seq([311.13, 261.63, 220.0], note_dur=0.22, amp=0.22))

    # BGM: C - Am - F - G 循环，含柔和pad与八分音符旋律
    dur = 16.0
    n = int(dur * RATE)
    chords = [
        [261.63, 329.63, 392.00],
        [220.00, 261.63, 329.63],
        [174.61, 220.00, 261.63],
        [196.00, 246.94, 293.66],
    ]
    melody = [523.25, 659.25, 783.99, 659.25, 523.25, 440.00, 523.25, 659.25,
              349.23, 440.00, 523.25, 440.00, 392.00, 493.88, 587.33, 493.88]
    out = []
    for i in range(n):
        t = i / RATE
        ch = chords[int(t / 2) % 4]
        pad = sum(math.sin(2 * math.pi * f * t + 0.3 * k) for k, f in enumerate(ch)) * 0.035
        mi = int(t / 0.5) % len(melody)
        local = (t % 0.5) / 0.5
        env = math.sin(math.pi * local) * 0.85
        lead = math.sin(2 * math.pi * melody[mi] * t) * 0.075 * env
        out.append((pad + lead) * 0.9)
    write_wav('bgm.wav', fade(out, 900))
    print('[audio] 6 sfx + bgm generated')


if __name__ == '__main__':
    random.seed(20261129)
    gen_images()
    gen_audio()
    print('DONE ->', RES)
