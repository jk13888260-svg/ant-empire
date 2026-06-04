// Color Bash · M1-P6 关卡数据（蚂蚁帝国主题，30 关递进）
// enemyWeights：9 类权重（worker/scout/tank/splitter/shielded/hunter/bomber/necro/queen），总和不必归一化
// difficultyCurve：5 段时间轴，每段 { tStart, tEnd, spawnInterval, eliteScout }
// 可选字段：boss / hazards / waves（后期关卡使用）

const LEVELS = [
  // ============ 第 1 段：前院教学（Lv.1-5，仅 worker + 渐入 scout）============
  {
    id: 1, name: 'Lv.1 · 前院教学', theme: 'frontyard', duration: 90, sandColor: '#d6b37a',
    enemyWeights: { worker: 1.0 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 15, spawnInterval: 1.8,  eliteScout: 0 },
      { tStart: 15, tEnd: 35, spawnInterval: 1.5,  eliteScout: 0 },
      { tStart: 35, tEnd: 60, spawnInterval: 1.3,  eliteScout: 0 },
      { tStart: 60, tEnd: 85, spawnInterval: 1.2,  eliteScout: 0 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '欢迎来到蚁巢入口，先熟悉操作。',
  },
  {
    id: 2, name: 'Lv.2 · 前院侦察', theme: 'frontyard', duration: 90, sandColor: '#d4ae72',
    enemyWeights: { worker: 0.95, scout: 0.05 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 12, spawnInterval: 1.5,  eliteScout: 0 },
      { tStart: 12, tEnd: 32, spawnInterval: 1.2,  eliteScout: 0.05 },
      { tStart: 32, tEnd: 60, spawnInterval: 1.0,  eliteScout: 0.10 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.85, eliteScout: 0.10 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '侦察兵蚁出现了，速度更快。',
  },
  {
    id: 3, name: 'Lv.3 · 前院密集', theme: 'frontyard', duration: 90, sandColor: '#d2a96a',
    enemyWeights: { worker: 0.85, scout: 0.15 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 1.3,  eliteScout: 0.05 },
      { tStart: 10, tEnd: 30, spawnInterval: 1.0,  eliteScout: 0.10 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.85, eliteScout: 0.15 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.70, eliteScout: 0.20 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '蚁群规模扩大。',
  },
  {
    id: 4, name: 'Lv.4 · 后院巡逻', theme: 'backyard', duration: 90, sandColor: '#c9a268',
    enemyWeights: { worker: 0.75, scout: 0.25 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 1.2,  eliteScout: 0.10 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.9,  eliteScout: 0.15 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.75, eliteScout: 0.20 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.60, eliteScout: 0.25 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '后院的工蚁更具组织性。',
  },
  {
    id: 5, name: 'Lv.5 · 后院围攻', theme: 'backyard', duration: 90, sandColor: '#bf9762',
    enemyWeights: { worker: 0.65, scout: 0.35 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 1.1,  eliteScout: 0.15 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.8,  eliteScout: 0.25 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.60, eliteScout: 0.30 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.45, eliteScout: 0.40 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '侦察兵潮即将袭来。',
  },

  // ============ 第 2 段：厨房 + tank（Lv.6-9，新增 tank）============
  {
    id: 6, name: 'Lv.6 · 厨房入侵', theme: 'kitchen', duration: 90, sandColor: '#e6dcc1',
    enemyWeights: { worker: 0.55, scout: 0.30, tank: 0.15 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 1.2,  eliteScout: 0.10 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.85, eliteScout: 0.20 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.65, eliteScout: 0.30 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.50, eliteScout: 0.35 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '坦克蚁出现，硬度高需多次射击。',
  },
  {
    id: 7, name: 'Lv.7 · 厨房交锋', theme: 'kitchen', duration: 90, sandColor: '#dbd1b6',
    enemyWeights: { worker: 0.50, scout: 0.30, tank: 0.20 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 1.1,  eliteScout: 0.15 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.80, eliteScout: 0.25 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.60, eliteScout: 0.35 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.45, eliteScout: 0.40 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '坦克密度上升。',
  },
  {
    id: 8, name: 'Lv.8 · 储物间', theme: 'storage', duration: 90, sandColor: '#c7b89a',
    enemyWeights: { worker: 0.45, scout: 0.30, tank: 0.25 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 1.0,  eliteScout: 0.20 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.75, eliteScout: 0.30 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.55, eliteScout: 0.40 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.40, eliteScout: 0.45 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '昏暗的储物间，蚁群逼近。',
  },
  {
    id: 9, name: 'Lv.9 · 储物间围攻', theme: 'storage', duration: 90, sandColor: '#bdae8e',
    enemyWeights: { worker: 0.40, scout: 0.30, tank: 0.30 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 0.95, eliteScout: 0.20 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.70, eliteScout: 0.30 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.50, eliteScout: 0.40 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.35, eliteScout: 0.50 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '坦克蚁主导，做好防守。',
  },

  // ============ Lv.10 小 Boss：兵长蚁后 ============
  {
    id: 10, name: 'Lv.10 · 🔱 兵长蚁后', theme: 'boss_kitchen', duration: 120, sandColor: '#a89270',
    enemyWeights: { worker: 0.6, scout: 0.4 },
    boss: { type: 'queen', hp: 200, name: '兵长蚁后', spawnAt: 5 },
    difficultyCurve: [
      { tStart: 0,   tEnd: 5,   spawnInterval: 999,  eliteScout: 0 },
      { tStart: 5,   tEnd: 30,  spawnInterval: 1.2,  eliteScout: 0.30 },
      { tStart: 30,  tEnd: 70,  spawnInterval: 0.85, eliteScout: 0.40 },
      { tStart: 70,  tEnd: 110, spawnInterval: 0.65, eliteScout: 0.50 },
      { tStart: 110, tEnd: 120, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '兵长蚁后降临！击杀她即可通关。',
  },

  // ============ 第 3 段：地窖 + splitter（Lv.11-15，新增 splitter）============
  {
    id: 11, name: 'Lv.11 · 地窖深处', theme: 'cellar', duration: 90, sandColor: '#7a6a52',
    enemyWeights: { worker: 0.40, scout: 0.25, tank: 0.20, splitter: 0.15 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 1.1,  eliteScout: 0.15 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.80, eliteScout: 0.25 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.60, eliteScout: 0.35 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.45, eliteScout: 0.40 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '母蚁分裂兵出现，击杀后会分裂。',
  },
  {
    id: 12, name: 'Lv.12 · 地窖蚁路', theme: 'cellar', duration: 90, sandColor: '#71614a',
    enemyWeights: { worker: 0.35, scout: 0.25, tank: 0.20, splitter: 0.20 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 1.0,  eliteScout: 0.20 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.70, eliteScout: 0.30 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.55, eliteScout: 0.40 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.40, eliteScout: 0.45 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '分裂兵密度提升。',
  },
  {
    id: 13, name: 'Lv.13 · 花园边缘', theme: 'garden', duration: 90, sandColor: '#8a9e6a',
    enemyWeights: { worker: 0.30, scout: 0.25, tank: 0.20, splitter: 0.25 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 1.0,  eliteScout: 0.20 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.65, eliteScout: 0.35 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.50, eliteScout: 0.40 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.38, eliteScout: 0.50 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '阳光下的花园，敌人却更凶。',
  },
  {
    id: 14, name: 'Lv.14 · 花园战场', theme: 'garden', duration: 90, sandColor: '#7d9162',
    enemyWeights: { worker: 0.25, scout: 0.25, tank: 0.25, splitter: 0.25 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 0.95, eliteScout: 0.25 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.60, eliteScout: 0.35 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.45, eliteScout: 0.45 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.35, eliteScout: 0.55 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '四类敌人均势，准备好节奏切换。',
  },
  {
    id: 15, name: 'Lv.15 · 花园围攻', theme: 'garden', duration: 90, sandColor: '#6e8556',
    enemyWeights: { worker: 0.20, scout: 0.20, tank: 0.30, splitter: 0.30 },
    difficultyCurve: [
      { tStart: 0,  tEnd: 10, spawnInterval: 0.90, eliteScout: 0.25 },
      { tStart: 10, tEnd: 30, spawnInterval: 0.55, eliteScout: 0.40 },
      { tStart: 30, tEnd: 60, spawnInterval: 0.40, eliteScout: 0.50 },
      { tStart: 60, tEnd: 85, spawnInterval: 0.30, eliteScout: 0.60 },
      { tStart: 85, tEnd: 90, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '坦克与分裂主导，火力优先。',
  },

  // ============ 第 4 段：野餐区 + shielded（Lv.16-19，新增 shielded）============
  {
    id: 16, name: 'Lv.16 · 野餐袭击', theme: 'picnic', duration: 100, sandColor: '#a8c878',
    enemyWeights: { worker: 0.20, scout: 0.20, tank: 0.20, splitter: 0.20, shielded: 0.20 },
    difficultyCurve: [
      { tStart: 0,   tEnd: 12,  spawnInterval: 1.0,  eliteScout: 0.20 },
      { tStart: 12,  tEnd: 35,  spawnInterval: 0.65, eliteScout: 0.35 },
      { tStart: 35,  tEnd: 70,  spawnInterval: 0.45, eliteScout: 0.45 },
      { tStart: 70,  tEnd: 95,  spawnInterval: 0.32, eliteScout: 0.55 },
      { tStart: 95,  tEnd: 100, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '甲壳兵蚁登场，先破盾再破甲。',
  },
  {
    id: 17, name: 'Lv.17 · 野餐战线', theme: 'picnic', duration: 100, sandColor: '#9bbb6c',
    enemyWeights: { worker: 0.18, scout: 0.20, tank: 0.22, splitter: 0.20, shielded: 0.20 },
    difficultyCurve: [
      { tStart: 0,   tEnd: 12,  spawnInterval: 0.95, eliteScout: 0.25 },
      { tStart: 12,  tEnd: 35,  spawnInterval: 0.60, eliteScout: 0.40 },
      { tStart: 35,  tEnd: 70,  spawnInterval: 0.40, eliteScout: 0.50 },
      { tStart: 70,  tEnd: 95,  spawnInterval: 0.30, eliteScout: 0.60 },
      { tStart: 95,  tEnd: 100, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '5 类敌人混合涌入。',
  },
  {
    id: 18, name: 'Lv.18 · 河岸前哨', theme: 'riverbank', duration: 100, sandColor: '#9ab6a8',
    enemyWeights: { worker: 0.15, scout: 0.20, tank: 0.25, splitter: 0.20, shielded: 0.20 },
    difficultyCurve: [
      { tStart: 0,   tEnd: 12,  spawnInterval: 0.90, eliteScout: 0.25 },
      { tStart: 12,  tEnd: 35,  spawnInterval: 0.55, eliteScout: 0.40 },
      { tStart: 35,  tEnd: 70,  spawnInterval: 0.38, eliteScout: 0.50 },
      { tStart: 70,  tEnd: 95,  spawnInterval: 0.28, eliteScout: 0.60 },
      { tStart: 95,  tEnd: 100, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '湿润的河岸，蚁群机动性更强。',
  },
  {
    id: 19, name: 'Lv.19 · 河岸围攻', theme: 'riverbank', duration: 100, sandColor: '#8caa9a',
    enemyWeights: { worker: 0.15, scout: 0.18, tank: 0.22, splitter: 0.20, shielded: 0.25 },
    difficultyCurve: [
      { tStart: 0,   tEnd: 12,  spawnInterval: 0.85, eliteScout: 0.30 },
      { tStart: 12,  tEnd: 35,  spawnInterval: 0.50, eliteScout: 0.45 },
      { tStart: 35,  tEnd: 70,  spawnInterval: 0.35, eliteScout: 0.55 },
      { tStart: 70,  tEnd: 95,  spawnInterval: 0.26, eliteScout: 0.65 },
      { tStart: 95,  tEnd: 100, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '甲壳兵主导，准备终战。',
  },

  // ============ Lv.20 中 Boss：蚁后 ============
  {
    id: 20, name: 'Lv.20 · 👑 蚁后降临', theme: 'boss_riverbank', duration: 120, sandColor: '#7a8a78',
    enemyWeights: { worker: 0.25, scout: 0.20, tank: 0.20, splitter: 0.20, shielded: 0.15 },
    boss: { type: 'queen', hp: 400, name: '蚁后', spawnAt: 5 },
    difficultyCurve: [
      { tStart: 0,   tEnd: 5,   spawnInterval: 999,  eliteScout: 0 },
      { tStart: 5,   tEnd: 30,  spawnInterval: 1.0,  eliteScout: 0.35 },
      { tStart: 30,  tEnd: 70,  spawnInterval: 0.70, eliteScout: 0.45 },
      { tStart: 70,  tEnd: 110, spawnInterval: 0.50, eliteScout: 0.55 },
      { tStart: 110, tEnd: 120, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '王国守护者出现！',
  },

  // ============ 第 5 段：沙漠 + hunter 远程（Lv.21-24）============
  {
    id: 21, name: 'Lv.21 · 沙漠猎手', theme: 'desert', duration: 100, sandColor: '#deb87a',
    enemyWeights: { worker: 0.18, scout: 0.18, tank: 0.18, splitter: 0.16, shielded: 0.15, hunter: 0.15 },
    difficultyCurve: [
      { tStart: 0,   tEnd: 12,  spawnInterval: 1.0,  eliteScout: 0.25 },
      { tStart: 12,  tEnd: 35,  spawnInterval: 0.60, eliteScout: 0.40 },
      { tStart: 35,  tEnd: 70,  spawnInterval: 0.42, eliteScout: 0.50 },
      { tStart: 70,  tEnd: 95,  spawnInterval: 0.32, eliteScout: 0.60 },
      { tStart: 95,  tEnd: 100, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '猎手蚁会远程射击酸液，注意躲避。',
  },
  {
    id: 22, name: 'Lv.22 · 沙漠毒雾', theme: 'desert', duration: 100, sandColor: '#d4ae6f',
    enemyWeights: { worker: 0.16, scout: 0.18, tank: 0.18, splitter: 0.16, shielded: 0.14, hunter: 0.18 },
    hazards: [{ type: 'fog', count: 2, spawnAt: 20, radius: 90 }],
    difficultyCurve: [
      { tStart: 0,   tEnd: 12,  spawnInterval: 0.95, eliteScout: 0.30 },
      { tStart: 12,  tEnd: 35,  spawnInterval: 0.55, eliteScout: 0.40 },
      { tStart: 35,  tEnd: 70,  spawnInterval: 0.38, eliteScout: 0.55 },
      { tStart: 70,  tEnd: 95,  spawnInterval: 0.30, eliteScout: 0.60 },
      { tStart: 95,  tEnd: 100, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '紫绿色毒雾区会持续扣血，绕开走。',
  },
  {
    id: 23, name: 'Lv.23 · 火山口', theme: 'volcano', duration: 100, sandColor: '#b86848',
    enemyWeights: { worker: 0.15, scout: 0.16, tank: 0.18, splitter: 0.15, shielded: 0.16, hunter: 0.20 },
    hazards: [{ type: 'fog', count: 3, spawnAt: 15, radius: 90 }],
    difficultyCurve: [
      { tStart: 0,   tEnd: 12,  spawnInterval: 0.90, eliteScout: 0.30 },
      { tStart: 12,  tEnd: 35,  spawnInterval: 0.50, eliteScout: 0.45 },
      { tStart: 35,  tEnd: 70,  spawnInterval: 0.35, eliteScout: 0.55 },
      { tStart: 70,  tEnd: 95,  spawnInterval: 0.28, eliteScout: 0.65 },
      { tStart: 95,  tEnd: 100, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '熔岩边缘，毒雾密布。',
  },
  {
    id: 24, name: 'Lv.24 · 火山蜂群', theme: 'volcano', duration: 100, sandColor: '#a85838',
    enemyWeights: { worker: 0.15, scout: 0.16, tank: 0.18, splitter: 0.15, shielded: 0.16, hunter: 0.20 },
    hazards: [{ type: 'fog', count: 3, spawnAt: 15, radius: 90 }],
    waves: [{ type: 'scout_swarm', at: 85, count: 15, interval: 0.15 }],
    difficultyCurve: [
      { tStart: 0,   tEnd: 12,  spawnInterval: 0.90, eliteScout: 0.30 },
      { tStart: 12,  tEnd: 35,  spawnInterval: 0.50, eliteScout: 0.45 },
      { tStart: 35,  tEnd: 70,  spawnInterval: 0.35, eliteScout: 0.55 },
      { tStart: 70,  tEnd: 85,  spawnInterval: 0.28, eliteScout: 0.65 },
      { tStart: 85,  tEnd: 100, spawnInterval: 999, eliteScout: 0 },
    ],
    introNote: '关末蜂群潮，火力满载。',
  },

  // ============ 第 6 段：雪原 + bomber（Lv.25-26）============
  {
    id: 25, name: 'Lv.25 · 雪原自爆兵', theme: 'snow', duration: 100, sandColor: '#d8e4ec',
    enemyWeights: { worker: 0.14, scout: 0.16, tank: 0.16, splitter: 0.14, shielded: 0.12, hunter: 0.13, bomber: 0.15 },
    hazards: [{ type: 'fog', count: 2, spawnAt: 20, radius: 90 }],
    difficultyCurve: [
      { tStart: 0,   tEnd: 12,  spawnInterval: 0.85, eliteScout: 0.30 },
      { tStart: 12,  tEnd: 35,  spawnInterval: 0.50, eliteScout: 0.45 },
      { tStart: 35,  tEnd: 70,  spawnInterval: 0.34, eliteScout: 0.55 },
      { tStart: 70,  tEnd: 95,  spawnInterval: 0.26, eliteScout: 0.65 },
      { tStart: 95,  tEnd: 100, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '自爆兵接触即爆，看到黄闪赶紧躲。',
  },
  {
    id: 26, name: 'Lv.26 · 雪原炸阵', theme: 'snow', duration: 100, sandColor: '#cad6e2',
    enemyWeights: { worker: 0.12, scout: 0.15, tank: 0.16, splitter: 0.13, shielded: 0.12, hunter: 0.13, bomber: 0.20 },
    hazards: [{ type: 'fog', count: 3, spawnAt: 15, radius: 90 }],
    difficultyCurve: [
      { tStart: 0,   tEnd: 12,  spawnInterval: 0.80, eliteScout: 0.30 },
      { tStart: 12,  tEnd: 35,  spawnInterval: 0.45, eliteScout: 0.50 },
      { tStart: 35,  tEnd: 70,  spawnInterval: 0.32, eliteScout: 0.60 },
      { tStart: 70,  tEnd: 95,  spawnInterval: 0.24, eliteScout: 0.65 },
      { tStart: 95,  tEnd: 100, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '炸阵规模升级。',
  },

  // ============ 第 7 段：蚁巢 + necro 召唤（Lv.27-29）============
  {
    id: 27, name: 'Lv.27 · 蚁巢死灵', theme: 'nest', duration: 110, sandColor: '#5e4a36',
    enemyWeights: { worker: 0.12, scout: 0.14, tank: 0.15, splitter: 0.13, shielded: 0.12, hunter: 0.13, bomber: 0.11, necro: 0.10 },
    hazards: [{ type: 'fog', count: 2, spawnAt: 20, radius: 90 }],
    difficultyCurve: [
      { tStart: 0,   tEnd: 14,  spawnInterval: 0.80, eliteScout: 0.30 },
      { tStart: 14,  tEnd: 38,  spawnInterval: 0.45, eliteScout: 0.50 },
      { tStart: 38,  tEnd: 78,  spawnInterval: 0.32, eliteScout: 0.60 },
      { tStart: 78,  tEnd: 105, spawnInterval: 0.24, eliteScout: 0.70 },
      { tStart: 105, tEnd: 110, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '死灵蚁会持续召唤小兵，优先击杀。',
  },
  {
    id: 28, name: 'Lv.28 · 蚁巢双蚁潮', theme: 'nest', duration: 110, sandColor: '#553f2c',
    enemyWeights: { worker: 0.12, scout: 0.14, tank: 0.15, splitter: 0.13, shielded: 0.12, hunter: 0.13, bomber: 0.11, necro: 0.10 },
    hazards: [{ type: 'fog', count: 3, spawnAt: 15, radius: 90 }],
    waves: [
      { type: 'scout_swarm', at: 50,  count: 12, interval: 0.15 },
      { type: 'scout_swarm', at: 95,  count: 18, interval: 0.12 },
    ],
    difficultyCurve: [
      { tStart: 0,   tEnd: 14,  spawnInterval: 0.75, eliteScout: 0.35 },
      { tStart: 14,  tEnd: 38,  spawnInterval: 0.42, eliteScout: 0.50 },
      { tStart: 38,  tEnd: 78,  spawnInterval: 0.30, eliteScout: 0.60 },
      { tStart: 78,  tEnd: 105, spawnInterval: 0.22, eliteScout: 0.70 },
      { tStart: 105, tEnd: 110, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '关中、关末两次蜂群潮，做好准备。',
  },
  {
    id: 29, name: 'Lv.29 · 终末走廊', theme: 'finale', duration: 110, sandColor: '#3a2a40',
    enemyWeights: { worker: 0.12, scout: 0.13, tank: 0.14, splitter: 0.12, shielded: 0.12, hunter: 0.13, bomber: 0.12, necro: 0.12 },
    hazards: [{ type: 'fog', count: 3, spawnAt: 12, radius: 100 }],
    waves: [{ type: 'scout_swarm', at: 95, count: 20, interval: 0.10 }],
    difficultyCurve: [
      { tStart: 0,   tEnd: 14,  spawnInterval: 0.70, eliteScout: 0.35 },
      { tStart: 14,  tEnd: 38,  spawnInterval: 0.40, eliteScout: 0.55 },
      { tStart: 38,  tEnd: 78,  spawnInterval: 0.28, eliteScout: 0.65 },
      { tStart: 78,  tEnd: 105, spawnInterval: 0.20, eliteScout: 0.75 },
      { tStart: 105, tEnd: 110, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '8 类敌人全要素登场，决战之前的考验。',
  },

  // ============ Lv.30 终极 Boss：蚁神 ============
  {
    id: 30, name: 'Lv.30 · 🔥 蚁神决战', theme: 'boss_finale', duration: 150, sandColor: '#2a1a35',
    enemyWeights: { worker: 0.12, scout: 0.14, tank: 0.13, splitter: 0.12, shielded: 0.12, hunter: 0.13, bomber: 0.12, necro: 0.12 },
    boss: { type: 'queen', hp: 800, name: '蚁神', spawnAt: 5 },
    hazards: [{ type: 'fog', count: 3, spawnAt: 20, radius: 100 }],
    waves: [
      { type: 'scout_swarm', at: 60,  count: 15, interval: 0.12 },
      { type: 'scout_swarm', at: 130, count: 20, interval: 0.10 },
    ],
    difficultyCurve: [
      { tStart: 0,   tEnd: 5,   spawnInterval: 999,  eliteScout: 0 },
      { tStart: 5,   tEnd: 30,  spawnInterval: 0.85, eliteScout: 0.40 },
      { tStart: 30,  tEnd: 80,  spawnInterval: 0.50, eliteScout: 0.55 },
      { tStart: 80,  tEnd: 140, spawnInterval: 0.30, eliteScout: 0.70 },
      { tStart: 140, tEnd: 150, spawnInterval: 999,  eliteScout: 0 },
    ],
    introNote: '蚁神苏醒，王国命运在此一战！',
  },
];

// 兼容旧接口（道具/障碍说明，转型期保留空对象）
const PROP_INFO = {};
const OBSTACLE_INFO = {};
