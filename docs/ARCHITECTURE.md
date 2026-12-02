# 代码架构

## 概览

项目采用「纯逻辑 — 流程编排 — UI 渲染」三层结构，全部代码为 TypeScript，位于 `assets/Scripts`，按目录分为四个模块：

| 模块 | 目录 | 职责 |
| --- | --- | --- |
| core | `Scripts/core` | 卡牌数据、牌堆以及全部游戏规则判定，**不依赖任何引擎 API**，可独立单测 |
| game | `Scripts/game` | 对局流程编排：开局、翻牌定主、出牌跟牌、补牌、计分与胜负；`AudioManager` 负责音效与 BGM |
| ai | `Scripts/ai` | AI 出牌策略 |
| ui | `Scripts/ui` | Cocos Creator 渲染与交互，驱动 `GameManager`；`GameAssets` 预加载图片/音频并提供矢量回退 |

```
┌─────────┐  事件回调  ┌──────────┐   调用    ┌──────────┐
│  GameUI │ ───────▶  │GameManager│ ──────▶ │core 规则 │
│  (cc)   │  ◀─────── │  (流程)   │          │ 纯逻辑   │
└─────────┘           └──────────┘          └──────────┘
   │   ▲
   │   └ HandController / CardRenderer（手牌、牌面渲染）
```

## 模块职责

### core（无引擎依赖）

- **Constants.ts**
  - 枚举：`Suit`（花/王）、`Rank`（3~大王）、`PlayerId`、`GamePhase`。
  - 数据类型：`CardData`、`GameState`。
  - 规则函数：
    - `getCardPoints`：5→5 分、10→10 分、K→10 分，其余 0 分。
    - `isTrumpCard`：王、2、主花色的牌是否为主牌。
    - `getTrumpOrder`：主牌强弱排序（大王 > 小王 > 主2 > 副2 > 主A…主3）。
    - `getCardPower` / `compareCards`：单牌强度与比牌（主牌 > 同花色非主 > 其他）。
- **Card.ts**：牌的展示工具（`toString`、红黑判色、相等比较）。
- **Deck.ts**：构建 54 张牌（4 花色 × 13 点 + 大小王）、洗牌、`flipForTrump` 随机翻牌定主、发牌/抽牌。

### game（流程编排）

- **TrumpManager.ts**：`determineTrump(deck, previousLoser)` → 翻一张牌定主，首出方为上局输家（首局随机）。
- **RoundManager.ts**：`playRound(lead, response, leadSuit, trumpSuit, leadPlayer)` → 用 `compareCards` 比牌，`points` 为两张牌分值之和，返回赢家与得分。
- **GameManager.ts**：对局总控，持有 `state: GameState` 与 `Deck`。
  - `startGame`：重置/洗牌 → 定主 → 双方各发 5 张 → 设首出方 → 若 AI 先则调度 AI。
  - `playerPlayCard`：校验当前回合与合法性后执行 `executePlay`。
  - `getValidPlays`：按跟牌规则过滤可出的牌（供 UI 高亮）。
  - `executePlay`：出牌 → 首出时记录 leadSuit/leadCard → 响应时调用 `RoundManager` 结算 → 计分 → 补牌 → 下一个首出方 → 手牌空则 `endGame`。
  - `aiChooseCard` / `aiPlayCard`：内置 AI 贪心策略（见下），AI 回合延迟 2s 模拟思考。
  - 对外通过 `GameEventCallbacks` 抛出事件：翻牌、出牌、墩结算、补牌、换回合、游戏结束、状态变化。

### ai（AI 策略）

- **AIPlayer.ts**：独立的策略模块（领出先弃无分非主、跟牌优先小牌吃分博弈等）。
- 注意：**当前主流程未接入本类**，实际运行使用的是 `GameManager.aiChooseCard` 中的内置逻辑。两处策略均为启发式、无强化学习。

`GameManager` 内置 AI 行为要点：

- 跟主牌时按 `getTrumpOrder` 比较，跟旁门时按点数比较；
- 首出有分 → 设法用主牌/大牌赢下（尽量用最小能赢的杀牌）；
- 避让原则：首出无分时倾向垫小牌，仅在能赢时用带分牌去接。

### ui（Cocos 渲染层）

- **GameUI.ts**：在运行时用脚本创建全部 UI（全屏桌面背景、标题、主牌徽章、记分板、中间出牌区、双方手牌区、开始按钮、状态栏、结算面板），布局按 1280×720；实例化 `GameManager` 并绑定回调，负责弹出动画、浮动得分文字、胜负音效与刷新。
- **HandController.ts**：管理一手牌的节点布局（扇形排列，牌多时自动收紧间距）、交互开关、合法牌高亮（合法牌上移，非法牌缩小压暗）、出牌移除与补牌刷新。
- **CardRenderer.ts**：单张牌渲染，优先使用 `GameAssets` 提供的图片帧；资源缺失时回退 Graphics 矢量绘制。
- **GameAssets.ts**：预加载 `assets/resources` 下 62 张图片与 7 个音频，按 `{suit}_{rank}` 索引；加载失败不会中断游戏。
- **TutorialGuide.ts**：新手引导（A 方案），由 `GameUI` 持有，不触碰判定层。首次进入显示 3 页规则卡（目标 / 主牌 / 跟牌），看完写入 `localStorage` 并直接开局；首局在 `onTrumpRevealed` / `onTurnChanged` / `onRoundComplete` 三个回调上弹出情境气泡，每条每局仅一次且排队显示。清除 `localStorage` 的 `xbf_tutorial_v1` 可重新触发。

### game/AudioManager.ts

静态音频管理器，宿主节点下挂两条独立 `AudioSource`：音效轨用 `playOneShot`，BGM 轨循环播放。提供静音开关与 BGM 停止，场景销毁时由 `GameUI.onDestroy` 停止背景音乐。

## 数据流示例（一墩）

1. 首出方（如玩家）点击手牌 → `HandController` 触发 `GameUI` → `GameManager.playerPlayCard(card)`。
2. `executePlay` 记录 leadSuit / leadCard，`waitingForResponse = true`，轮换到 AI。
3. 2s 后 `aiPlayCard` 出牌 → `executePlay` 再次被调用，进入响应分支。
4. `RoundManager.playRound` 判胜负与得分 → 更新分数并触发 `onRoundComplete`。
5. 若牌堆未空：赢家先补 1 张、输家再补 1 张（`onCardsDrawn`）。
6. 赢家成为下墩首出方；若双方牌空则 `onGameOver` 结算。

## 关键规则常量对照

| 规则 | 代码位置 |
| --- | --- |
| 计分：5 / 10 / K（100 分/副） | `core/Constants.ts` `getCardPoints` |
| 常主：王、2、主花色 | `core/Constants.ts` `isTrumpCard` |
| 主牌排序：大王>小王>主2>副2>主A…主3 | `core/Constants.ts` `getTrumpOrder` |
| 强度：主牌 > 同花色旁门 > 其他 | `core/Constants.ts` `getCardPower` |
| 跟牌：主跟主、同色非主、无则任出 | `game/GameManager.ts` `getValidPlays` |
| 翻牌定主 / 首出方 | `game/TrumpManager.ts` |
| 墩结算与得分 | `game/RoundManager.ts` |
| 胜负与再来一局 | `game/GameManager.ts` `endGame` |

## 资产管线

`tools/generate_assets.py` 是唯一的资产来源，运行 `python tools/generate_assets.py` 可完整重建：

| 输出 | 数量 | 说明 |
| --- | --- | --- |
| `resources/images/card_*.png` | 54 | 4 花色 × 13 点数 + 大小王，计分牌带金色角标 |
| `resources/images/card_back.png` | 1 | 牌背 |
| `resources/images/table_bg.png` | 1 | 1280×720 牌桌背景 |
| `resources/images/panel_*.png` / `btn_*.png` / `badge_*.png` | 6 | UI 面板、按钮、主牌徽章 |
| `resources/audio/*.wav` | 7 | 出牌/发牌/赢/输/胜/负音效 + 16 秒循环 BGM |

资源全部通过 `GameAssets.loadAll` 异步加载，任何一项失败都会计数但不中断；`CardRenderer` 检测到对应帧缺失即走矢量回退。

## 扩展建议

- 若要把 `AIPlayer.ts` 接回主流程，可在 `GameManager` 中替换 `aiChooseCard` 的实现。
- 规则参数（牌数、跟牌/主牌逻辑）集中在 `core`，改动时注意同步 `docs/GAME_RULES.md`。