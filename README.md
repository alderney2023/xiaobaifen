# 小百分 (xiaobaifen)

「小百分」是一款基于 **Cocos Creator 3.8.8** 开发的两人单机扑克牌游戏，玩法是「百分/打百分」的简化版：一副 54 张牌，5 / 10 / K 计分，全副牌共 100 分，玩家与 AI 轮流出牌赢墩吃分，最终分高者胜。

## 快速开始

1. 安装 [Cocos Creator 3.8.x](https://www.cocos.com/creator)（本项目使用 3.8.8）。
2. 用 Cocos Dashboard 打开本目录 `E:\Tao\game_dev\xiaobaifen` 作为项目。
3. 打开场景 `assets/Scenes/Game.scene`，点击编辑器预览即可运行。

## 游戏规则

完整规则见 [docs/GAME_RULES.md](docs/GAME_RULES.md)，核心要点：

- 随机翻牌定主，王与 2 为常主，主牌花色压旁门。
- 每墩首出 + 跟牌各一张，必须跟牌（主牌/同花色），赢墩方得分并成为下墩首出。
- 双方各先发 5 张，每墩后从牌堆补牌（赢家先补）。
- 手牌打光即结算总分，分高者胜，平局则再来。

## 项目结构

```
assets/
├── Scenes/
│   └── Game.scene          # 唯一游戏场景（UI 由代码动态创建）
└── Scripts/
    ├── core/               # 纯逻辑：牌、牌堆、常量与规则
    │   ├── Card.ts         #   牌的展示工具（名称、颜色等）
    │   ├── Deck.ts         #   54 张牌的构建、洗牌、发牌
    │   ├── Constants.ts    #   花色/点数/计分/主牌/比牌等核心规则
    ├── game/               # 游戏流程
    │   ├── GameManager.ts  #   总控：开局、出牌、跟牌、补牌、胜负
    │   ├── RoundManager.ts #   单墩结算
    │   └── TrumpManager.ts #   翻牌定主
    ├── ai/
    │   └── AIPlayer.ts     #   AI 策略（独立模块，当前流程使用 GameManager 内置 AI）
    └── ui/                 # UI 层
        ├── GameUI.ts       #   场景搭建与事件绑定
        ├── HandController.ts # 手牌布局/交互/高亮
        └── CardRenderer.ts #   单张牌渲染
docs/
├── GAME_RULES.md           # 游戏规则（必读）
└── ARCHITECTURE.md         # 代码架构说明
```

> 代码分层：`core`（无引擎依赖的纯逻辑）→ `game`（流程编排）→ `ui`（Cocos 渲染与交互），`ai` 提供可替换的 AI 策略。

## 说明

- UI 全部由脚本在运行时创建，场景文件本身只挂载 `GameUI`。
- 项目内的 `library/`、`temp/`、`profiles/` 等为编辑器生成物，已在 `.gitignore` 中忽略。
- AI 采用内置贪心策略（`GameManager.aiChooseCard`）；`AIPlayer.ts` 为独立的策略实现，暂未接入主流程。
