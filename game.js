// Color Bash · M1-P1.5 临时自动升级 stub
// 在 P1 基础上加：每 N 杀自动升级武器（射速/伤害/弹数/射程/暴击）
// 目的：补回旧版「魂斗罗武器加强爽感」；M1-P3 接入正式升级牌库时整段删除
// （但保留 weapon.level/projectiles/critRate/critMul 字段 + fireWeapon 散射逻辑）

'use strict';

// ============ 工具 ============
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ============ Canvas ============
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ============ 常量 ============
const PLAYER_R = 18;
const PLAYER_BASE_SPEED = 180;        // PRD A.2 BASE_MOVE
const PLAYER_MAX_HP = 6;               // PRD A.5 上限 = 1 + 永久强化最多 +5
const INVINCIBLE_TIME = 0.8;           // PRD A.5/B.6 角色级无敌帧
const KNOCKBACK_FORCE = 260;
const ARENA_RATIO = 3;                 // PRD B.4 简化方案：3 × 屏幕矩形

// 虚拟摇杆
const STICK_RADIUS = 60;               // 摇杆"杆"最大伸出半径
const STICK_DEAD = 8;                  // 死区（避免触发漂移）

// === M1-P3 经验珠 ===
const MAGNET_RANGE_BASE = 120;         // 玩家自动吸珠范围（像素，可被 Magnet 牌增大）
const EXP_GEM_RADIUS = 7;
const EXP_GEM_PULL_SPEED = 280;        // 飞向玩家的速度 px/s
const EXP_GEM_TIMEOUT = 8.0;          // 超过此秒数强制飞向玩家
const EXP_VALUES = { worker: 1, scout: 1, tank: 3, splitter: 2, shielded: 3, hunter: 2, bomber: 1, necro: 4, queen: 20 }; // mini 也=1

// === M1-P3 升级牌库 ===
// apply(state) 直接修改 state，不返回值
const CARD_POOL = [
  { id: 'rate',      icon: '⚡', name: '射速提升',  desc: '开火间隔 ×0.85',        apply: s => { if (s.weapons[0]) s.weapons[0].interval *= 0.85; } },
  { id: 'damage',    icon: '💥', name: '伤害强化',  desc: '子弹伤害 ×1.25',        apply: s => { if (s.weapons[0]) s.weapons[0].damage *= 1.25; } },
  { id: 'multishot', icon: '⊕', name: '多弹道',    desc: '+1 弹道（最多 4 条）',   apply: s => { if (s.weapons[0] && s.weapons[0].projectiles < 4) s.weapons[0].projectiles += 1; } },
  { id: 'crit',      icon: '★', name: '暴击',      desc: '暴击率 +10%（上限 50%）', apply: s => { if (s.weapons[0]) { s.weapons[0].critRate = Math.min(0.5, (s.weapons[0].critRate || 0) + 0.1); if ((s.weapons[0].critMul || 1) < 1.5) s.weapons[0].critMul = 1.5; } } },
  { id: 'magnet',    icon: '🧲', name: '磁力扩展',  desc: '吸珠范围 +40',           apply: s => { s.magnetRange += 40; } },
  { id: 'speed',     icon: '👟', name: '疾行',      desc: '移动速度 ×1.15',         apply: s => { s.player.speed *= 1.15; } },
  { id: 'pierce',    icon: '◎', name: '穿透',      desc: '子弹额外穿透 1 只敌人',   apply: s => { if (s.weapons[0]) s.weapons[0].pierce = (s.weapons[0].pierce || 0) + 1; } },
];

// 敌人数值表（M1-P2：5 类）
const ENEMY_TYPES = {
  worker:   { radius: 16, speed: 80,  hp: 2, contactDmg: 1 },
  scout:    { radius: 14, speed: 130, hp: 1, contactDmg: 1 },
  tank:     { radius: 22, speed: 45,  hp: 8, contactDmg: 2 },           // 慢速肉盾，接触伤害 ×2
  splitter: { radius: 18, speed: 70,  hp: 3, contactDmg: 1 },           // 死亡后分裂出 2 只随机 mini
  shielded: { radius: 20, speed: 60,  hp: 3, contactDmg: 1, shield: 2 },// 先扣蓝盾（2 pt），再扣红血（3 pt）
  // M1-P6.2 新敌人
  hunter:   { radius: 16, speed: 70,  hp: 2, contactDmg: 1, range: 250, fireInterval: 2.0, keepDist: 220 },     // 远程射酸液
  bomber:   { radius: 19, speed: 95,  hp: 1, contactDmg: 0, fuse: 0.5, blastR: 60, blastDmg: 3 },               // 接触自爆
  necro:    { radius: 17, speed: 60,  hp: 4, contactDmg: 1, summonInterval: 5 },                                // 召唤 mini worker
  queen:    { radius: 60, speed: 30,  hp: 200, contactDmg: 3, shield: 5, isBoss: true },                        // Boss：3 阶段
};

// 蚂蚁美术配置（按图：黑蚁=玩家 / 棕红家蚁 / 橘色侦察蚁）
const ANT_LOOK = {
  player: {
    body:      '#1c1c1c',    // 主体黑
    bodyDark:  '#0a0a0a',    // 阴影黑
    head:      '#0a0a0a',
    highlight: 'rgba(255,255,255,0.42)',
    eye:       '#ffd54a',
    eyeGlow:   true,
    mandibles: true,
  },
  worker: {
    body:      '#8b3a2e',    // 棕红 #8B3A2E（图给定）
    bodyDark:  '#5a261d',
    head:      '#6a2a20',
    highlight: 'rgba(255,200,160,0.32)',
    eye:       '#2a0808',
    eyeGlow:   false,
    mandibles: false,
  },
  scout: {
    body:      '#ff8c2a',
    bodyDark:  '#cc6a1a',
    head:      '#b85410',
    highlight: 'rgba(255,230,190,0.40)',
    eye:       '#2a0808',
    eyeGlow:   false,
    mandibles: false,
  },
  tank: {
    body:      '#3a5f2e',    // 深绿，士兵蚁
    bodyDark:  '#243d1c',
    head:      '#2a4a20',
    highlight: 'rgba(180,230,150,0.30)',
    eye:       '#ff4444',
    eyeGlow:   false,
    mandibles: true,
  },
  splitter: {
    body:      '#7a2a8b',    // 深紫，母蚁
    bodyDark:  '#4a1a5b',
    head:      '#5a1a6b',
    highlight: 'rgba(220,170,240,0.35)',
    eye:       '#ffaa00',
    eyeGlow:   false,
    mandibles: false,
  },
  shielded: {
    body:      '#2a4a8b',    // 深蓝，甲虫
    bodyDark:  '#1a2a5b',
    head:      '#1a3a7b',
    highlight: 'rgba(160,200,255,0.38)',
    eye:       '#00eeff',
    eyeGlow:   true,
    mandibles: false,
  },
  // M1-P6.2 新敌人配色
  hunter: {
    body:      '#5a2a8b',    // 紫黑，远程射手
    bodyDark:  '#3a1a5b',
    head:      '#4a1a7b',
    highlight: 'rgba(200,160,240,0.38)',
    eye:       '#ff3030',
    eyeGlow:   true,
    mandibles: false,
  },
  bomber: {
    body:      '#ffcc00',    // 明黄，接近爆炸
    bodyDark:  '#cc9900',
    head:      '#1a1a1a',
    highlight: 'rgba(255,255,200,0.50)',
    eye:       '#ff0000',
    eyeGlow:   true,
    mandibles: true,
  },
  necro: {
    body:      '#aaaaaa',    // 灰白，死灵
    bodyDark:  '#777777',
    head:      '#888888',
    highlight: 'rgba(220,200,255,0.45)',
    eye:       '#aa66ff',
    eyeGlow:   true,
    mandibles: false,
  },
  queen: {
    body:      '#cc8a3a',    // 金紫渐变，蚁后
    bodyDark:  '#7a4a1a',
    head:      '#8a3a7a',
    highlight: 'rgba(255,220,150,0.50)',
    eye:       '#ffd700',
    eyeGlow:   true,
    mandibles: true,
  },
};

// 关卡状态机
const PHASE = { IDLE: 'IDLE', PLAYING: 'PLAYING', WIN: 'WIN', LOSE: 'LOSE' };
const SPAWN_HALF_DIAG_FACTOR = 1.15; // 出生半径 = 屏幕半对角线 × 此因子（敌人从屏外出现）

// 武器（M1-P4 扩展为 3 把）
const BULLET_SPEED = 480;
const BULLET_R = 5;
const NORMAL_FIRE_INTERVAL = 0.6;
const NORMAL_DMG = 1;
const NORMAL_RANGE = 300;       // M1-P5 调参：缩短射程让敌人能突入近战环带
const BULLET_LIFE = 1.4;               // 超时回收，避免穿屏久留

// WEAPON_UPGRADE_TABLE 已于 M1-P3 删除，由升级牌库替代

// ============ M1-P2 对象池 ============
class Pool {
  constructor(create) { this._create = create; this._free = []; }
  acquire()    { return this._free.length ? this._free.pop() : this._create(); }
  release(obj) { this._free.push(obj); }
}
const enemyPool = new Pool(() => ({}));

// ============ M1-P5.6 资产加载管线 ============
// 2026-06-03 实测后回退：sprite 美术（player/worker/scout/bullet）整体生动度低于原 drawAntBody 几何画法
// ASSETS 清空 → loadAssets 无事可做 → sprites.X 全部 undefined → drawAntPlayer/drawAntEnemy/drawAcidBullets
// 内部已有的 sprite 分支会跳过、走 drawAntBody fallback 路径。PNG 文件保留磁盘待后续重做或丢弃。
const ASSETS = {};
const sprites = {};
let assetsReady = false;
function loadAssets() {
  const promises = Object.entries(ASSETS).map(([k, src]) => new Promise(resolve => {
    const img = new Image();
    img.onload  = () => { sprites[k] = img; resolve(); };
    img.onerror = () => { sprites[k] = null; console.warn('[asset] missing:', src); resolve(); };
    img.src = src;
  }));
  return Promise.all(promises).then(() => { assetsReady = true; });
}

// drawSprite：size 是 sprite 长边，按 img 原始宽高比算另一边（避免把箭压成方形）
// 可选 dxOff/dyOff/scale 用于程序动效（bob/lunge/呼吸）
function drawSprite(img, wx, wy, size, ang = 0, dxOff = 0, dyOff = 0, scale = 1) {
  if (!img) return false;
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const ratio = iw / ih;
  let dw, dh;
  if (ratio >= 1) { dw = size * scale; dh = (size / ratio) * scale; }
  else            { dh = size * scale; dw = (size * ratio) * scale; }
  const sx = worldToScreenX(wx) + dxOff;
  const sy = worldToScreenY(wy) + dyOff;
  const rect = canvas.getBoundingClientRect();
  const maxDim = Math.max(dw, dh);
  if (sx < -maxDim || sx > rect.width + maxDim || sy < -maxDim || sy > rect.height + maxDim) return true;
  if (ang) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  } else {
    ctx.drawImage(img, sx - dw / 2, sy - dh / 2, dw, dh);
  }
  return true;
}

// ============ 全局状态 ============
const state = {
  level: null,
  levelIdx: 0,
  player: {
    x: 0, y: 0,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    speed: PLAYER_BASE_SPEED,
    invincibleUntil: -10,
    lastHurtAt: -10,
    angle: -Math.PI / 2,
  },
  camera: { x: 0, y: 0 },              // 摄像机世界坐标 = 玩家位置
  arena: { w: 0, h: 0 },               // 由 resize 根据屏幕计算
  enemies: [],                         // M1-P0 临时测试敌；M1-P2 重构为对象池
  bullets: [],                         // M1-P1 接入
  enemyBullets: [],                    // M1-P6.2 敌方远程弹（hunter / queen 弹幕）
  boss: null,                          // M1-P6.2 当前 Boss 引用（queen 类型）
  envHazards: [],                      // M1-P6.4 环境危害区（毒雾等）
  weapons: [],                         // M1-P1 接入
  exp: 0,                              // 当前经验值
  lv: 1,                               // 玩家关内等级（每次升级 +1）
  magnetRange: MAGNET_RANGE_BASE,      // 吸珠范围（Magnet 牌会增大）
  expGems: [],
  particles: [],
  flags: { paused: false, gameOver: null },
  time: 0,
  // === M1-P5 关卡状态机 ===
  phase: PHASE.IDLE,                   // IDLE → PLAYING → WIN/LOSE
  elapsed: 0,                          // 关卡内累计时长（秒）
  spawnAcc: 0,                         // 刷怪计时器累积
  kills: 0,                            // 关内击杀总数（结算用，与 killCount 同步但不被升级表消耗）
  maxCombo: 0,                         // 关内最大连击数
  tookDamage: false,                   // 是否掉过血（用于 A/B 评级）
  // === P6 打击反馈套装（保留不动） ===
  combo: { count: 0, lastKillTime: -10 },
  floats: [],
  shake: { amp: 0, t: 0, dur: 0 },
  hitStopUntil: 0,
  chunks: [],
  // === 输入：虚拟摇杆 ===
  stick: {
    active: false,
    originX: 0, originY: 0,             // 屏幕坐标
    pointerX: 0, pointerY: 0,
    dx: 0, dy: 0,                       // 偏移向量（pointer - origin）
  },
};
let nextId = 1;

// ============ 坐标系转换 ============
// 世界坐标 → 屏幕坐标
function worldToScreenX(wx) {
  const rect = canvas.getBoundingClientRect();
  return wx - state.camera.x + rect.width / 2;
}
function worldToScreenY(wy) {
  const rect = canvas.getBoundingClientRect();
  return wy - state.camera.y + rect.height / 2;
}

// ============ 关卡加载 ============
function loadLevel(idx) {
  const L = LEVELS[idx];
  if (!L) return;
  state.level = L;
  state.levelIdx = idx;
  state.enemies = [];
  state.bullets = [];
  state.enemyBullets = [];
  state.boss = null;                 // 当前 Boss 引用（P6.3 用，P6.2 暂时只读）
  state._bossSpawned = false;        // Boss 关一次性 spawn 标志
  state.envHazards = [];             // M1-P6.4 毒雾区
  state._hazardsSpawned = [];        // 已生成的危害组索引（防重复）
  state.player.lastFogTickAt = -10;  // 上次毒雾扣血时间
  state.activeWaves = [];            // M1-P6.5 当前活跃敌潮
  state._wavesTriggered = [];        // 已触发的 wave 索引
  state.weapons = [createWeapon('normal_bullet')];
  state.exp = 0;
  state.lv = 1;
  state.magnetRange = MAGNET_RANGE_BASE;
  state.expGems = [];
  state.particles = [];
  state.flags.gameOver = null;
  state.flags.paused = false;
  state.time = 0;
  // 状态机重置
  state.phase = PHASE.PLAYING;
  state.elapsed = 0;
  state.spawnAcc = 0;
  state.kills = 0;
  state.maxCombo = 0;
  state.tookDamage = false;
  // 玩家重置到原点
  state.player.x = 0;
  state.player.y = 0;
  state.player.hp = state.player.maxHp;
  state.player.speed = PLAYER_BASE_SPEED;
  state.player.invincibleUntil = -10;
  state.player.lastHurtAt = -10;
  state.player.angle = -Math.PI / 2;
  state.camera.x = 0;
  state.camera.y = 0;
  // 摇杆重置
  state.stick.active = false;
  state.stick.dx = 0;
  state.stick.dy = 0;
  // P6 反馈状态每关清零
  state.combo = { count: 0, lastKillTime: -10 };
  state.floats = [];
  state.shake = { amp: 0, t: 0, dur: 0 };
  state.hitStopUntil = 0;
  state.chunks = [];

  document.getElementById('level-name').textContent = L.name || `LEVEL ${L.id}`;
  closeDialogs();
  resize();
}

// 按 enemyWeights 做带权随机（eliteBonus 叠加 scout 权重）
function pickEnemyType(weights, eliteBonus) {
  const w = Object.assign({}, weights);
  if (eliteBonus && w.scout !== undefined) w.scout = (w.scout || 0) + eliteBonus;
  let total = 0;
  for (const v of Object.values(w)) total += v;
  let r = Math.random() * total;
  for (const [type, weight] of Object.entries(w)) {
    r -= weight;
    if (r <= 0) return type;
  }
  return Object.keys(w)[0];
}

// 在屏外随机角度生成 1 只敌人，使用 enemyPool
function spawnEnemyFromRing(eliteScoutBonus) {
  const L = state.level;
  const type = pickEnemyType(L.enemyWeights, eliteScoutBonus || 0);
  spawnEnemy(type, null, null);  // null = 屏外随机位置
}

function spawnEnemy(type, wx, wy, extraFields) {
  const T = ENEMY_TYPES[type];
  if (!T) return;

  if (wx === null) {
    const rect = canvas.getBoundingClientRect();
    const halfDiag = Math.hypot(rect.width / 2, rect.height / 2);
    const R = halfDiag * SPAWN_HALF_DIAG_FACTOR;
    const a = Math.random() * Math.PI * 2;
    wx = state.player.x + Math.cos(a) * R;
    wy = state.player.y + Math.sin(a) * R;
  }

  const e = enemyPool.acquire();
  e._dead      = false;
  e.id         = nextId++;
  e.type       = type;
  e.x          = wx;
  e.y          = wy;
  e.speed      = T.speed;
  e.contactDmg = T.contactDmg;
  e.hp         = T.hp;
  e.maxHp      = T.hp;
  e.shield     = T.shield || 0;
  e.maxShield  = T.shield || 0;
  e.kvx        = 0;
  e.kvy        = 0;
  e.radius     = T.radius;
  e.hitFlash   = 0;
  e.legPhase   = Math.random() * Math.PI * 2;
  e.isMini     = false;
  // M1-P6.2 新敌人字段
  e.fireCool      = T.fireInterval || 0;
  e.summonCool    = T.summonInterval || 0;
  e.atkCool       = T.isBoss ? 2 : 0;
  e.fuseStarted   = false;
  e.fuseT         = 0;
  e.flashOn       = false;
  e.skipChase     = false;          // hunter/bomber 自管移动
  e.isBoss        = !!T.isBoss;
  if (extraFields) Object.assign(e, extraFields);
  state.enemies.push(e);
  return e;
}

// ============ M1-P6.2 新敌人特殊行为 ============

// hunter：远程射酸液。进入 keepDist 后停止逼近（保持距离），进入 range 后定时开火
function tickHunter(e, dt) {
  const dx = state.player.x - e.x;
  const dy = state.player.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  // 自管移动：在 keepDist 之外才追，否则停下并轻微后撤
  if (d > e.keepDist + 20) {
    e.x += (dx / d) * e.speed * dt;
    e.y += (dy / d) * e.speed * dt;
  } else if (d < e.keepDist - 30) {
    // 离太近反向退
    e.x -= (dx / d) * e.speed * 0.6 * dt;
    e.y -= (dy / d) * e.speed * 0.6 * dt;
  }
  e.skipChase = true;  // 让主循环跳过默认追击
  // 射程内开火
  e.fireCool -= dt;
  if (d <= e.range && e.fireCool <= 0) {
    e.fireCool = e.fireInterval;
    fireHunterBullet(e);
  }
}

function fireHunterBullet(e) {
  const dx = state.player.x - e.x;
  const dy = state.player.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  state.enemyBullets.push({
    x: e.x, y: e.y,
    vx: (dx / d) * 200,
    vy: (dy / d) * 200,
    damage: 1,
    life: 2.5,
    radius: 6,
    color: '#aa66ff',
    _dead: false,
  });
}

// bomber：进入引信距离后停下，0.5s 黄闪后自爆
function tickBomber(e, dt) {
  const dx = state.player.x - e.x;
  const dy = state.player.y - e.y;
  const d = Math.hypot(dx, dy);
  if (!e.fuseStarted) {
    if (d < e.radius + PLAYER_R + 6) {
      e.fuseStarted = true;
      e.fuseT = ENEMY_TYPES.bomber.fuse;
      e.skipChase = true;
    }
    return;
  }
  // 引信中：闪烁 + 倒计时
  e.fuseT -= dt;
  e.flashOn = (Math.floor(e.fuseT * 10) % 2) === 0;
  if (e.fuseT <= 0) {
    explodeAt(e.x, e.y, ENEMY_TYPES.bomber.blastR, ENEMY_TYPES.bomber.blastDmg, '#ff8800');
    e._dead = true;
  }
}

// necro：每 summonInterval 秒召唤 1 只 mini worker
function tickNecro(e, dt) {
  e.summonCool -= dt;
  if (e.summonCool <= 0) {
    e.summonCool = ENEMY_TYPES.necro.summonInterval;
    const ang = Math.random() * Math.PI * 2;
    const dist = e.radius + 14;
    spawnEnemy('worker', e.x + Math.cos(ang) * dist, e.y + Math.sin(ang) * dist, {
      isMini: true,
      hp: 1, maxHp: 1, radius: 12, speed: 90,
    });
    // 召唤特效：紫色粒子环
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8;
      state.particles.push({
        x: e.x, y: e.y,
        vx: Math.cos(a) * 80, vy: Math.sin(a) * 80,
        color: '#aa66ff', t: 0, dur: 0.4,
      });
    }
  }
}

// queen Boss：3 阶段切换
function tickQueen(e, dt) {
  const hpPct = e.hp / e.maxHp;
  e.atkCool -= dt;
  if (e.atkCool <= 0) {
    if (hpPct > 0.66) {
      // Phase A：每 4s 召唤 1 只 worker
      e.atkCool = 4;
      const ang = Math.random() * Math.PI * 2;
      spawnEnemy('worker', e.x + Math.cos(ang) * (e.radius + 20), e.y + Math.sin(ang) * (e.radius + 20), {
        isMini: true, hp: 2, maxHp: 2,
      });
    } else if (hpPct > 0.33) {
      // Phase B：每 3s 8 方向弹幕
      e.atkCool = 3;
      fireQueenBurst(e, 8);
    } else {
      // Phase C：冲撞模式（提高速度，短间隔小弹幕）
      e.atkCool = 2;
      e.speed = 75;
      fireQueenBurst(e, 4);
    }
  }
}

function fireQueenBurst(e, n) {
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.1;
    state.enemyBullets.push({
      x: e.x, y: e.y,
      vx: Math.cos(a) * 180,
      vy: Math.sin(a) * 180,
      damage: 1,
      life: 3.0,
      radius: 7,
      color: '#ff66cc',
      _dead: false,
    });
  }
}

// 范围伤害：对所有敌人（穿盾扣盾，否则扣 hp，归零触发 onEnemyKilled）+ 玩家走无敌帧
function explodeAt(wx, wy, radius, dmg, color) {
  color = color || '#ff8c2a';
  // 视觉
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16;
    state.particles.push({
      x: wx, y: wy,
      vx: Math.cos(a) * 240, vy: Math.sin(a) * 240,
      color, t: 0, dur: 0.45,
    });
  }
  triggerShake(10, 0.25);
  // 范围伤害
  const r2 = radius * radius;
  for (const e of state.enemies) {
    if (e._dead) continue;
    const dx = e.x - wx, dy = e.y - wy;
    const reach = (radius + e.radius);
    if (dx * dx + dy * dy < reach * reach) {
      if (e.shield > 0) {
        e.shield = Math.max(0, e.shield - dmg);
      } else {
        e.hp -= dmg;
        if (e.hp <= 0) onEnemyKilled(e);
      }
    }
  }
  // 玩家
  if (state.time >= state.player.invincibleUntil) {
    const dx = state.player.x - wx, dy = state.player.y - wy;
    const reach = radius + PLAYER_R;
    if (dx * dx + dy * dy < reach * reach) {
      state.player.hp = Math.max(0, state.player.hp - dmg);
      state.player.invincibleUntil = state.time + INVINCIBLE_TIME;
      state.player.lastHurtAt = state.time;
      state.tookDamage = true;
      addFloat(state.player.x, state.player.y - 30, `-${dmg}`, '#ff5a5f', 20);
      spawnHitParticles(state.player.x, state.player.y, '#ff5a5f');
    }
  }
}

// ============ M1-P6.4 环境危害区（毒雾）============

// 到时间生成关卡配置的雾区（一次性，按 hazards[].spawnAt）
function tickHazardSpawn() {
  const L = state.level;
  if (!L || !L.hazards) return;
  L.hazards.forEach((h, i) => {
    if (state._hazardsSpawned.indexOf(i) !== -1) return;
    if (state.elapsed < (h.spawnAt || 0)) return;
    state._hazardsSpawned.push(i);
    const count = h.count || 1;
    const radius = h.radius || 80;
    const halfW = state.arena.w / 2;
    const halfH = state.arena.h / 2;
    for (let k = 0; k < count; k++) {
      // 在 arena 内随机位置（避开玩家出生点 200r）
      let x, y, attempts = 0;
      do {
        x = (Math.random() - 0.5) * (halfW * 1.6);
        y = (Math.random() - 0.5) * (halfH * 1.6);
        attempts++;
      } while (Math.hypot(x - state.player.x, y - state.player.y) < 200 && attempts < 8);
      state.envHazards.push({
        x, y, radius,
        type: h.type || 'fog',
        age: 0,
      });
    }
  });
}

// 玩家在雾内每秒扣 1 hp（绕过普通无敌帧，但 fog 自身 1s cooldown）
function tickEnvHazards(dt) {
  for (const h of state.envHazards) h.age += dt;
  if (state.envHazards.length === 0) return;
  if (state.time - state.player.lastFogTickAt < 1.0) return;
  for (const h of state.envHazards) {
    const dx = state.player.x - h.x;
    const dy = state.player.y - h.y;
    const r = h.radius + PLAYER_R * 0.5;
    if (dx * dx + dy * dy < r * r) {
      state.player.lastFogTickAt = state.time;
      state.player.hp = Math.max(0, state.player.hp - 1);
      state.player.lastHurtAt = state.time;
      state.tookDamage = true;
      addFloat(state.player.x, state.player.y - 30, '☠ -1', '#aa66ff', 18);
      triggerShake(3, 0.08);
      break;
    }
  }
}

// 紫绿色半透明圆 + 1Hz pulse 透明度
function drawEnvHazards() {
  if (state.envHazards.length === 0) return;
  const rect = canvas.getBoundingClientRect();
  for (const h of state.envHazards) {
    const cx = worldToScreenX(h.x);
    const cy = worldToScreenY(h.y);
    const r = h.radius;
    if (cx + r < 0 || cx - r > rect.width || cy + r < 0 || cy - r > rect.height) continue;
    // pulse：1Hz 呼吸
    const pulse = 0.5 + 0.18 * Math.sin(h.age * Math.PI * 2);
    // 外圈雾
    const grad = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
    grad.addColorStop(0,   `rgba(170, 102, 255, ${0.35 * pulse})`);
    grad.addColorStop(0.6, `rgba(110, 180, 80, ${0.30 * pulse})`);
    grad.addColorStop(1,   'rgba(80, 60, 120, 0.05)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    // 边缘虚线圈（警示）
    ctx.strokeStyle = `rgba(180, 80, 220, ${0.6 * pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// ============ M1-P6.5 敌潮机制（waves）============

// 到 at 时刻把关卡 waves 推入活跃列表 + 屏幕中央飞字提示
function tickWaveTrigger() {
  const L = state.level;
  if (!L || !L.waves) return;
  L.waves.forEach((w, i) => {
    if (state._wavesTriggered.indexOf(i) !== -1) return;
    if (state.elapsed < (w.at || 0)) return;
    state._wavesTriggered.push(i);
    state.activeWaves.push({
      type: w.type || 'scout_swarm',
      remaining: w.count || 10,
      interval: w.interval || 0.15,
      cool: 0,
    });
    // 屏幕中央巨大飞字（用 player 当前位置，飞字层会跟随显示）
    addFloat(state.player.x, state.player.y - 80, '🐜 蚁潮来袭！', '#ffd54a', 32);
    triggerShake(8, 0.3);
  });
}

// 推进活跃敌潮：到 cool 触发 spawn，直到 remaining 归 0
function tickActiveWaves(dt) {
  for (const w of state.activeWaves) {
    w.cool -= dt;
    while (w.cool <= 0 && w.remaining > 0) {
      w.cool += w.interval;
      // 目前只支持 scout_swarm（围绕玩家随机角度刷 scout）
      spawnEnemyFromRing(0.3);
      w.remaining--;
    }
  }
  state.activeWaves = state.activeWaves.filter(w => w.remaining > 0);
}

// ============ M1-P6.5 localStorage 进度持久化 ============
const STORAGE_KEY = 'antEmpire_progress';

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { maxLevel: 1, bestGrade: {} };
    const p = JSON.parse(raw);
    return { maxLevel: p.maxLevel || 1, bestGrade: p.bestGrade || {} };
  } catch (e) {
    return { maxLevel: 1, bestGrade: {} };
  }
}

function saveProgress(levelId, grade) {
  try {
    const p = loadProgress();
    if (levelId + 1 > p.maxLevel) p.maxLevel = levelId + 1;
    if (grade && (!p.bestGrade[levelId] || gradeRank(grade) > gradeRank(p.bestGrade[levelId]))) {
      p.bestGrade[levelId] = grade;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch (e) {
    console.warn('[storage] save failed:', e);
  }
}

function gradeRank(g) { return { A: 3, B: 2, C: 1 }[g] || 0; }

// 推进敌弹 + 命中玩家 + 屏外/超时剔除
function tickEnemyBullets(dt) {
  for (const b of state.enemyBullets) {
    if (b._dead) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0) { b._dead = true; continue; }
    // 命中玩家（走无敌帧）
    if (state.time >= state.player.invincibleUntil) {
      const dx = b.x - state.player.x;
      const dy = b.y - state.player.y;
      const r = b.radius + PLAYER_R;
      if (dx * dx + dy * dy < r * r) {
        state.player.hp = Math.max(0, state.player.hp - b.damage);
        state.player.invincibleUntil = state.time + INVINCIBLE_TIME;
        state.player.lastHurtAt = state.time;
        state.tookDamage = true;
        addFloat(state.player.x, state.player.y - 30, `-${b.damage}`, '#ff5a5f', 18);
        triggerShake(5, 0.12);
        spawnHitParticles(state.player.x, state.player.y, b.color);
        b._dead = true;
      }
    }
  }
  state.enemyBullets = state.enemyBullets.filter(b => !b._dead);
}

// 按 difficultyCurve 分段，根据 elapsed 推进 spawn
function tickSpawn(dt) {
  const L = state.level;
  if (!L || !L.difficultyCurve) return;
  // M1-P6.2 Boss 关：到 spawnAt 时刻召唤 Boss（一次性）
  if (L.boss && !state.boss && !state._bossSpawned && state.elapsed >= (L.boss.spawnAt || 0)) {
    state._bossSpawned = true;
    const cx = state.player.x;
    const cy = state.player.y - 280;          // Boss 出场在玩家上方
    const boss = spawnEnemy(L.boss.type || 'queen', cx, cy, {
      hp: L.boss.hp || 200,
      maxHp: L.boss.hp || 200,
      bossName: L.boss.name || 'Boss',
    });
    state.boss = boss;
    // 入场反馈
    triggerShake(15, 0.5);
    addFloat(cx, cy - 80, `⚠ ${L.boss.name || 'BOSS'} ⚠`, '#ff3030', 28);
  }
  const t = state.elapsed;
  // 找到当前阶段
  const seg = L.difficultyCurve.find(s => t >= s.tStart && t < s.tEnd);
  if (!seg) return;
  if (seg.spawnInterval >= 999) return;          // 静默段
  state.spawnAcc += dt;
  while (state.spawnAcc >= seg.spawnInterval) {
    state.spawnAcc -= seg.spawnInterval;
    spawnEnemyFromRing(seg.eliteScout);
  }
}

// ============ 武器系统（M1-P1 单武器 normal_bullet） ============
function createWeapon(id) {
  if (id === 'normal_bullet') {
    return {
      id: 'normal_bullet',
      level: 1,
      cool: 0,
      interval: NORMAL_FIRE_INTERVAL,
      range: NORMAL_RANGE,
      damage: NORMAL_DMG,
      projectiles: 1,                  // 同时发射的弹道数（散射）
      spreadDeg: 0,                    // 散射夹角度数
      critRate: 0,                     // 0~1
      critMul: 1,                      // 暴击倍率
      targeting: 'nearest',
    };
  }
  return null;
}

// M1-P5.6：多目标锁敌——返回最多 n 个最近不同敌人（不足时用最近敌人重复填充）
function pickTargets(w, n) {
  if (w.targeting !== 'nearest') return [];
  const range2 = w.range * w.range;
  const cands = [];
  for (const e of state.enemies) {
    const dx = e.x - state.player.x;
    const dy = e.y - state.player.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < range2) cands.push({ e, d2 });
  }
  if (cands.length === 0) return [];
  cands.sort((a, b) => a.d2 - b.d2);
  const out = [];
  for (let i = 0; i < n; i++) out.push(cands[Math.min(i, cands.length - 1)].e);
  return out;
}

// M1-P5.6：每颗子弹独立锁敌；同目标多发时第 2 颗起加 ±2° 抖动避免完全重叠
function fireWeapon(w, targets) {
  if (!targets || targets.length === 0) return;
  // 记录最近一次开火朝向，给 sprite 攻击前冲动效用
  const t0 = targets[0];
  state.player.lastShotAt = state.time;
  state.player.lastShotAng = Math.atan2(t0.y - state.player.y, t0.x - state.player.x);
  const seen = new Set();
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const dx = target.x - state.player.x;
    const dy = target.y - state.player.y;
    let ang = Math.atan2(dy, dx);
    if (seen.has(target)) ang += (Math.random() - 0.5) * (4 * Math.PI / 180);
    seen.add(target);
    state.bullets.push({
      id: nextId++,
      x: state.player.x, y: state.player.y,
      vx: Math.cos(ang) * BULLET_SPEED,
      vy: Math.sin(ang) * BULLET_SPEED,
      damage: w.damage,
      critRate: w.critRate || 0,
      critMul: w.critMul || 1,
      pierce: w.pierce || 0,       // 还能穿透的次数
      hitIds: null,                 // 已命中的敌人 id 集合（pierce > 0 时初始化）
      radius: BULLET_R,
      life: BULLET_LIFE,
      weaponId: w.id,
    });
  }
}

function onEnemyKilled(e) {
  e._dead = true;

  // 碎块颜色按类型
  const CHUNK_COLOR = { scout: '#d2691e', tank: '#3a7a28', splitter: '#7a2a8b', shielded: '#2a5aaa',
                        hunter: '#5a2a8b', bomber: '#ffcc00', necro: '#888888', queen: '#cc8a3a' };
  spawnChunks(e.x, e.y, CHUNK_COLOR[e.type] || '#8b3a1f');
  spawnHitParticles(e.x, e.y, '#ffa55a');

  // M1-P6.2 Boss 击杀：清除 boss 引用 + 大爽屏震 + 中央飞字
  if (e.isBoss) {
    state.boss = null;
    triggerShake(20, 0.6);
    triggerHitStop(0.18);
    addFloat(e.x, e.y - 60, 'BOSS DOWN!', '#ffd54a', 32);
    // 16 颗金色粒子环
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16;
      state.particles.push({
        x: e.x, y: e.y,
        vx: Math.cos(a) * 280, vy: Math.sin(a) * 280,
        color: '#ffd700', t: 0, dur: 0.6,
      });
    }
  }

  // splitter 分裂：生成 2 只随机 mini（非 mini 才能分裂，防止无限递归）
  if (e.type === 'splitter' && !e.isMini) {
    const miniTypes = ['worker', 'scout'];
    for (let i = 0; i < 2; i++) {
      const mType = miniTypes[Math.floor(Math.random() * 2)];
      const T = ENEMY_TYPES[mType];
      const ang = (Math.PI * i) + Math.random() * 0.5;
      spawnEnemy(mType, e.x + Math.cos(ang) * e.radius, e.y + Math.sin(ang) * e.radius, {
        hp: Math.max(1, Math.ceil(T.hp * 0.5)),
        maxHp: Math.max(1, Math.ceil(T.hp * 0.5)),
        radius: T.radius * 0.65,
        speed: T.speed * 1.1,
        isMini: true,
      });
    }
  }

  const c = addCombo();
  if (c > state.maxCombo) state.maxCombo = c;
  triggerShake(4, 0.1);
  state.kills += 1;

  // 掉经验珠
  const expVal = EXP_VALUES[e.type] || 1;
  spawnExpGem(e.x, e.y, expVal);
}

// ============ M1-P3 经验珠 + 升级牌库 ============
function expNeed(lv) { return Math.ceil(18 * Math.pow(1.38, lv - 1)); }

function spawnExpGem(x, y, value) {
  state.expGems.push({ x, y, value, vx: 0, vy: 0, age: 0, pulling: false });
}

function updateExpGems(dt) {
  const px = state.player.x, py = state.player.y;
  const mr2 = state.magnetRange * state.magnetRange;
  for (const g of state.expGems) {
    g.age += dt;
    const dx = px - g.x, dy = py - g.y;
    const d2 = dx * dx + dy * dy;
    if (!g.pulling && (d2 < mr2 || g.age >= EXP_GEM_TIMEOUT)) g.pulling = true;
    if (g.pulling) {
      const d = Math.sqrt(d2) || 1;
      const spd = EXP_GEM_PULL_SPEED * (1 + g.age * 0.15);
      g.x += (dx / d) * spd * dt;
      g.y += (dy / d) * spd * dt;
    }
    // 触碰玩家
    if (d2 < (PLAYER_R + EXP_GEM_RADIUS) * (PLAYER_R + EXP_GEM_RADIUS)) {
      g._dead = true;
      state.exp += g.value;
      checkLevelUp();
    }
  }
  state.expGems = state.expGems.filter(g => !g._dead);
}

function checkLevelUp() {
  while (state.exp >= expNeed(state.lv)) {
    state.exp -= expNeed(state.lv);
    state.lv += 1;
    const choices = rollChoices(3);
    showLevelUp(choices);
    return; // 等玩家选完再检查下一级
  }
}

function rollChoices(n) {
  const total = CARD_POOL.reduce((s, c) => s + 1, 0);
  const pool = [...CARD_POOL];
  const picked = [];
  while (picked.length < n && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

let _levelupTimer = null; // 防止多个计时器叠加

function showLevelUp(choices) {
  // 游戏不暂停，底部卡片滑出，玩家继续跑位
  if (_levelupTimer) clearInterval(_levelupTimer);

  const dlg = document.getElementById('dialog-levelup');
  const cardsEl = dlg.querySelector('#levelup-cards');
  cardsEl.innerHTML = '';

  // 倒计时条
  let timerBar = dlg.querySelector('.levelup-timer');
  if (!timerBar) {
    const wrap = document.createElement('div');
    wrap.className = 'levelup-timer-wrap';
    timerBar = document.createElement('div');
    timerBar.className = 'levelup-timer';
    wrap.appendChild(timerBar);
    dlg.querySelector('.dialog-content').insertBefore(wrap, dlg.querySelector('.dialog-title'));
  }
  timerBar.style.width = '100%';

  const AUTO_SECS = 10;
  let elapsed = 0;

  function pickCard(card) {
    if (_levelupTimer) { clearInterval(_levelupTimer); _levelupTimer = null; }
    card.apply(state);
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      state.particles.push({ x: state.player.x, y: state.player.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, color: '#ffd54a', t: 0, dur: 0.4 });
    }
    addFloat(state.player.x, state.player.y - 60, `${card.icon} ${card.name}`, '#ffd54a', 18);
    dlg.classList.add('hidden');
    checkLevelUp();
  }

  choices.forEach(card => {
    const btn = document.createElement('button');
    btn.className = 'levelup-card';
    btn.innerHTML = `<span class="lc-icon">${card.icon}</span><span class="lc-name">${card.name}</span><span class="lc-desc">${card.desc}</span>`;
    btn.addEventListener('click', () => pickCard(card), { once: true });
    cardsEl.appendChild(btn);
  });

  _levelupTimer = setInterval(() => {
    elapsed += 0.1;
    timerBar.style.width = `${Math.max(0, (1 - elapsed / AUTO_SECS) * 100)}%`;
    if (elapsed >= AUTO_SECS) {
      pickCard(choices[Math.floor(Math.random() * choices.length)]);
    }
  }, 100);
  dlg.classList.remove('hidden');
}

// ============ 自适应尺寸 ============
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // arena 大小 = 3 × 屏幕
  state.arena.w = rect.width * ARENA_RATIO;
  state.arena.h = rect.height * ARENA_RATIO;
}
window.addEventListener('resize', resize);

// ============ 主循环 ============
let lastT = 0;
function loop(t) {
  const dt = Math.min((t - lastT) / 1000, 1 / 30);
  lastT = t;
  if (!state.flags.paused && !state.flags.gameOver) {
    if (state.time >= state.hitStopUntil) {
      update(dt);
    } else {
      // hit-stop 期间冻结物理，仅推进时间避免锁死
      state.time += dt;
      tickFeedback(dt);
    }
  }
  draw();
  requestAnimationFrame(loop);
}

// 反馈层独立推进（hit-stop 期间也走，保证视觉不卡）
function tickFeedback(dt) {
  for (const f of state.floats) f.t += dt;
  state.floats = state.floats.filter(f => f.t < f.dur);
  for (const ck of state.chunks) {
    ck.t += dt;
    ck.x += ck.vx * dt;
    ck.y += ck.vy * dt;
    ck.vy += 480 * dt;
    ck.rot += ck.vrot * dt;
  }
  state.chunks = state.chunks.filter(ck => ck.t < ck.dur);
  if (state.shake.t < state.shake.dur) state.shake.t += dt;
}

// ============ 更新 ============
function update(dt) {
  state.time += dt;
  if (state.phase === PHASE.PLAYING) state.elapsed += dt;

  // 1. 玩家移动（摇杆向量 → 速度）
  const sdx = state.stick.dx, sdy = state.stick.dy;
  const sMag = Math.hypot(sdx, sdy);
  if (sMag > STICK_DEAD) {
    const norm = 1 / sMag;
    const power = Math.min(1, sMag / STICK_RADIUS);
    const spd = state.player.speed || PLAYER_BASE_SPEED;
    const vx = sdx * norm * power * spd;
    const vy = sdy * norm * power * spd;
    state.player.x += vx * dt;
    state.player.y += vy * dt;
    state.player.vx = vx;
    state.player.vy = vy;
    state.player.angle = Math.atan2(sdy, sdx);
  } else {
    state.player.vx = 0;
    state.player.vy = 0;
  }

  // 2. clampToArena（玩家不出战场边界）
  const halfW = state.arena.w / 2 - PLAYER_R;
  const halfH = state.arena.h / 2 - PLAYER_R;
  state.player.x = clamp(state.player.x, -halfW, halfW);
  state.player.y = clamp(state.player.y, -halfH, halfH);

  // 3. 摄像机完全跟随玩家
  state.camera.x = state.player.x;
  state.camera.y = state.player.y;

  // 4. 推进敌人（朝玩家追击 + 击退残余 + 受击高亮衰减）
  // M1-P6.2：skipChase 标志的敌人由 tickHunter/tickBomber 自管移动
  for (const e of state.enemies) {
    e.kvx *= 0.85;
    e.kvy *= 0.85;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.skipChase) {
      e.x += e.kvx * dt;
      e.y += e.kvy * dt;
      continue;
    }
    const dx = state.player.x - e.x;
    const dy = state.player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    e.x += (dx / d * e.speed + e.kvx) * dt;
    e.y += (dy / d * e.speed + e.kvy) * dt;
  }

  // 4.4a M1-P6.2 敌人特殊行为（hunter 远程 / bomber 自爆 / necro 召唤 / queen Boss）
  for (const e of state.enemies) {
    if (e._dead) continue;
    if (e.type === 'hunter')      tickHunter(e, dt);
    else if (e.type === 'bomber') tickBomber(e, dt);
    else if (e.type === 'necro')  tickNecro(e, dt);
    else if (e.type === 'queen')  tickQueen(e, dt);
  }

  // 4.4b 推进敌弹 + 命中玩家
  tickEnemyBullets(dt);

  // 4.4c M1-P6.4 毒雾环境
  if (state.phase === PHASE.PLAYING) {
    tickHazardSpawn();
    tickEnvHazards(dt);
  }

  // 4.4d M1-P6.5 敌潮（waves）
  if (state.phase === PHASE.PLAYING) {
    tickWaveTrigger();
    tickActiveWaves(dt);
  }

  // 4.5 武器开火（M1-P5.6：多目标锁敌）
  for (const w of state.weapons) {
    w.cool -= dt;
    if (w.cool <= 0) {
      const n = Math.max(1, w.projectiles | 0);
      const targets = pickTargets(w, n);
      if (targets.length > 0) {
        fireWeapon(w, targets);
        w.cool = w.interval;
      } else {
        w.cool = 0.05;                  // 没目标时短轮询
      }
    }
  }

  // 4.6 推进子弹 + 命中检测
  for (const b of state.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0) { b._dead = true; continue; }
    for (const e of state.enemies) {
      if (e._dead) continue;
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const r = b.radius + e.radius;
      if (dx * dx + dy * dy < r * r) {
        // pierce：跳过已命中的敌人
        if (b.pierce > 0) {
          if (!b.hitIds) b.hitIds = new Set();
          if (b.hitIds.has(e.id)) continue;
          b.hitIds.add(e.id);
        }
        const isCrit = b.critRate > 0 && Math.random() < b.critRate;
        const dmg = isCrit ? b.damage * b.critMul : b.damage;
        e.hitFlash = 0.08;
        e.kvx += b.vx * 0.15;
        e.kvy += b.vy * 0.15;
        if (e.shield > 0) {
          e.shield = Math.max(0, e.shield - dmg);
          spawnHitParticles(e.x, e.y, '#4a9eff');
          addFloat(e.x, e.y - 8, '🛡', '#4a9eff', 12);
        } else {
          e.hp -= dmg;
          spawnHitParticles(e.x, e.y, isCrit ? '#ff5a5f' : '#ffd54a');
          if (isCrit) addFloat(e.x, e.y - 8, `${dmg.toFixed(1)}!`, '#ff5a5f', 14);
          if (e.hp <= 0) onEnemyKilled(e);
        }
        if (b.pierce > 0) {
          b.pierce -= 1;           // 消耗一次穿透
        } else {
          b._dead = true;
          break;
        }
      }
    }
  }
  state.bullets = state.bullets.filter(b => !b._dead);
  state.enemies = state.enemies.filter(e => {
    if (e._dead) { enemyPool.release(e); return false; }
    return true;
  });

  // 4.7 难度曲线驱动刷怪
  if (state.phase === PHASE.PLAYING) tickSpawn(dt);

  // 4.8 经验珠推进（吸引 + 收集 + 升级判断）
  updateExpGems(dt);

  // 5. 接触检测（角色级无敌帧）
  if (state.time >= state.player.invincibleUntil) {
    for (const e of state.enemies) {
      const dx = e.x - state.player.x;
      const dy = e.y - state.player.y;
      const r = e.radius + PLAYER_R;
      if (dx * dx + dy * dy < r * r) {
        // 扣血
        state.player.hp = Math.max(0, state.player.hp - e.contactDmg);
        state.player.invincibleUntil = state.time + INVINCIBLE_TIME;
        state.player.lastHurtAt = state.time;
        state.tookDamage = true;
        // 击退该敌人（远离玩家方向）
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        e.kvx = (dx / dist) * KNOCKBACK_FORCE;
        e.kvy = (dy / dist) * KNOCKBACK_FORCE;
        // 反馈
        addFloat(state.player.x, state.player.y - 30, `-${e.contactDmg}`, '#ff5a5f', 18);
        triggerShake(6, 0.15);
        triggerHitStop(0.04);
        spawnHitParticles(state.player.x, state.player.y, '#ff5a5f');
        break;  // 一帧只触发一次（无敌帧已生效）
      }
    }
  }

  // 6. 推进粒子
  for (const p of state.particles) p.t += dt / p.dur;
  state.particles = state.particles.filter(p => p.t < 1);

  // 7. 推进反馈层
  tickFeedback(dt);

  // 8. 失败检测
  if (state.player.hp <= 0 && state.phase === PHASE.PLAYING) {
    state.phase = PHASE.LOSE;
    state.flags.gameOver = 'lose';
    showFail();
  }

  // 9. 通关检测：
  //   - 普通关：到时间 + 残敌清光
  //   - Boss 关（level.boss 非空）：Boss 已 spawn 且被击杀（state.boss === null && _bossSpawned === true）
  if (state.phase === PHASE.PLAYING && state.level) {
    const isBossLevel = !!state.level.boss;
    if (isBossLevel) {
      if (state._bossSpawned && state.boss === null) {
        state.phase = PHASE.WIN;
        state.flags.gameOver = 'win';
        showWin();
      }
    } else if (state.elapsed >= state.level.duration && state.enemies.length === 0) {
      state.phase = PHASE.WIN;
      state.flags.gameOver = 'win';
      showWin();
    }
  }
}

// ============ P6 打击反馈层（全保留） ============
function addFloat(x, y, text, color, size) {
  // 同位置 0.1s 内只允许 1 个飞字（防挤画面）
  for (const f of state.floats) {
    if (f.t < 0.1 && Math.abs(f.x - x) < 30 && Math.abs(f.y - y) < 30) return;
  }
  if (state.floats.length >= 20) state.floats.shift();
  state.floats.push({
    x, y, text,
    color: color || '#fff',
    size: size || 14,
    vy: -60,
    t: 0, dur: 0.85,
  });
}

function triggerShake(amp, dur) {
  if (amp > state.shake.amp || state.shake.t >= state.shake.dur) {
    state.shake.amp = amp;
    state.shake.dur = dur;
    state.shake.t = 0;
  }
}

function triggerHitStop(sec) {
  const until = state.time + sec;
  if (until > state.hitStopUntil) state.hitStopUntil = until;
}

function addCombo() {
  if (state.time - state.combo.lastKillTime > 3) state.combo.count = 0;
  state.combo.count += 1;
  state.combo.lastKillTime = state.time;
  return state.combo.count;
}

function spawnChunks(x, y, color) {
  const n = 4 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 180;
    state.chunks.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 80,
      color: color || '#a8c878',
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 12,
      size: 4 + Math.random() * 4,
      t: 0, dur: 0.7,
    });
  }
}

function spawnHitParticles(x, y, color) {
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * 100,
      vy: Math.sin(a) * 100,
      color,
      t: 0, dur: 0.35,
    });
  }
}

// ============ 输入：虚拟摇杆 ============
// 屏幕任意位置按下 → 摇杆出现在该处；拖拽 = 方向 + 力度
function getPointer(e) {
  const rect = canvas.getBoundingClientRect();
  const t = e.touches && e.touches[0]
    ? e.touches[0]
    : (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0] : e);
  return { x: t.clientX - rect.left, y: t.clientY - rect.top };
}

function onPointerDown(e) {
  if (state.flags.gameOver) return;
  const p = getPointer(e);
  state.stick.active = true;
  state.stick.originX = p.x;
  state.stick.originY = p.y;
  state.stick.pointerX = p.x;
  state.stick.pointerY = p.y;
  state.stick.dx = 0;
  state.stick.dy = 0;
  if (e.cancelable) e.preventDefault();
}

function onPointerMove(e) {
  if (!state.stick.active) return;
  const p = getPointer(e);
  state.stick.pointerX = p.x;
  state.stick.pointerY = p.y;
  state.stick.dx = p.x - state.stick.originX;
  state.stick.dy = p.y - state.stick.originY;
  if (e.cancelable) e.preventDefault();
}

function onPointerUp(e) {
  if (!state.stick.active) return; // 摇杆未激活时让事件自然冒泡，避免吃掉升级卡 click
  state.stick.active = false;
  state.stick.dx = 0;
  state.stick.dy = 0;
  if (e && e.cancelable) e.preventDefault();
}

canvas.addEventListener('touchstart', onPointerDown, { passive: false });
canvas.addEventListener('mousedown', onPointerDown);
window.addEventListener('touchmove', onPointerMove, { passive: false });
window.addEventListener('touchend', onPointerUp, { passive: false });
window.addEventListener('touchcancel', onPointerUp, { passive: false });
window.addEventListener('mousemove', onPointerMove);
window.addEventListener('mouseup', onPointerUp);

// ============ 渲染 ============
function draw() {
  const rect = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);

  // 屏震偏移
  let sx = 0, sy = 0;
  if (state.shake.t < state.shake.dur) {
    const k = 1 - state.shake.t / state.shake.dur;
    sx = (Math.random() - 0.5) * 2 * state.shake.amp * k;
    sy = (Math.random() - 0.5) * 2 * state.shake.amp * k;
  }
  ctx.save();
  ctx.translate(sx, sy);

  drawSandBackground();
  drawEnvHazards();
  drawExpGems();
  for (const e of state.enemies) drawAntEnemy(e);
  drawAcidBullets();
  drawEnemyBullets();
  drawParticles();
  drawChunks();
  drawAntPlayer();

  ctx.restore();

  // HUD 不参与屏震
  drawHpHUD();
  drawExpHUD();
  drawTimerHUD();
  drawBossHUD();
  drawComboHUD();
  drawFloats();
  drawStick();
}

// === M1-P5 关卡时间 HUD（顶部居中进度条 + 倒计时）===
function drawTimerHUD() {
  if (!state.level || state.phase !== PHASE.PLAYING) return;
  const rect = canvas.getBoundingClientRect();
  const dur = state.level.duration;
  const remain = Math.max(0, dur - state.elapsed);
  const progress = clamp(state.elapsed / dur, 0, 1);

  // 进度条
  const bw = Math.min(220, rect.width - 40);
  const bh = 6;
  const bx = (rect.width - bw) / 2;
  const by = 14;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, bx - 2, by - 2, bw + 4, bh + 4, 4);
  ctx.fill();
  ctx.fillStyle = progress < 0.65 ? '#ffd54a' : (progress < 0.9 ? '#ff9933' : '#ff5a5f');
  ctx.fillRect(bx, by, bw * progress, bh);

  // 倒计时文字 ⏱ m:ss（M1-P5.6 加时钟图标）
  const mm = Math.floor(remain / 60);
  const ss = Math.floor(remain % 60);
  const txt = `⏱ ${mm}:${ss < 10 ? '0' : ''}${ss}`;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(txt, rect.width / 2, by + bh + 4);
  ctx.fillStyle = '#fff';
  ctx.fillText(txt, rect.width / 2, by + bh + 4);
}

// === M1-P6.3 Boss 血条 HUD（顶部，关键战斗反馈）===
function drawBossHUD() {
  const boss = state.boss;
  if (!boss || boss._dead) return;
  if (state.phase !== PHASE.PLAYING) return;
  const rect = canvas.getBoundingClientRect();

  const bw = Math.min(440, rect.width - 32);
  const bh = 12;
  const bx = (rect.width - bw) / 2;
  const by = 38;                        // Timer 进度条下方留 8px

  // 阶段提示（A/B/C 按 hp 段切换）
  const hpPct = boss.hp / boss.maxHp;
  let phaseLabel = '';
  if (hpPct > 0.66)      phaseLabel = '召唤期';
  else if (hpPct > 0.33) phaseLabel = '弹幕期';
  else                   phaseLabel = '狂暴期';

  // 名字 + 阶段（白字黑描边）
  const name = boss.bossName || 'BOSS';
  const headerY = by - 4;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  const headerTxt = `⚔ ${name} · ${phaseLabel}`;
  ctx.strokeText(headerTxt, rect.width / 2, headerY);
  ctx.fillStyle = hpPct > 0.33 ? '#fff' : '#ffaa44';
  ctx.fillText(headerTxt, rect.width / 2, headerY);

  // 血条背景
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, bx - 2, by - 2, bw + 4, bh + 4, 4);
  ctx.fill();

  // 血条主色（按阶段切色）
  const hpColor = hpPct > 0.66 ? '#ff5a5f' : (hpPct > 0.33 ? '#ff9933' : '#ffd700');
  ctx.fillStyle = hpColor;
  ctx.fillRect(bx, by, bw * hpPct, bh);

  // 内描边（高光效果）
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

  // 盾条（如果有 shield）
  if (boss.maxShield > 0) {
    const sy = by + bh + 2;
    const shp = boss.shield / boss.maxShield;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(bx, sy, bw, 4);
    ctx.fillStyle = boss.shield > 0 ? '#4a9eff' : 'rgba(74,158,255,0.25)';
    ctx.fillRect(bx, sy, bw * shp, 4);
  }

  // 数字血量（中央叠在条上）
  ctx.font = 'bold 11px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2;
  const hpTxt = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(hpTxt, rect.width / 2, by + bh / 2);
  ctx.fillStyle = '#fff';
  ctx.fillText(hpTxt, rect.width / 2, by + bh / 2);
}

// === M1-P5 蚂蚁皮肤：沙地背景（按关卡 sandColor + 哈希散布石子）===
function hashRand(a, b) {
  // 简单确定性伪随机：相同 (a,b) 永远返回相同值
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function drawSandBackground() {
  const rect = canvas.getBoundingClientRect();
  const sw = rect.width, sh = rect.height;
  const sandColor = (state.level && state.level.sandColor) || '#d6b37a';

  // fallback：纯色 + 网格 + 哈希石子
  ctx.fillStyle = sandColor;
  ctx.fillRect(0, 0, sw, sh);

  // 半透明深色网格作为运动参考（不抢戏）
  const GRID = 80;
  ctx.strokeStyle = 'rgba(0,0,0,0.05)';
  ctx.lineWidth = 1;
  const startWX = Math.floor((state.camera.x - sw / 2) / GRID) * GRID;
  const endWX = state.camera.x + sw / 2;
  const startWY = Math.floor((state.camera.y - sh / 2) / GRID) * GRID;
  const endWY = state.camera.y + sh / 2;
  for (let wx = startWX; wx <= endWX; wx += GRID) {
    const x = worldToScreenX(wx);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, sh);
    ctx.stroke();
  }
  for (let wy = startWY; wy <= endWY; wy += GRID) {
    const y = worldToScreenY(wy);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(sw, y);
    ctx.stroke();
  }

  // 哈希散布小石子（每 200 网格 1 个候选位，可视范围内绘制）
  const STONE_GRID = 200;
  const stoneStartX = Math.floor((state.camera.x - sw / 2 - STONE_GRID) / STONE_GRID);
  const stoneEndX   = Math.floor((state.camera.x + sw / 2 + STONE_GRID) / STONE_GRID);
  const stoneStartY = Math.floor((state.camera.y - sh / 2 - STONE_GRID) / STONE_GRID);
  const stoneEndY   = Math.floor((state.camera.y + sh / 2 + STONE_GRID) / STONE_GRID);
  for (let gx = stoneStartX; gx <= stoneEndX; gx++) {
    for (let gy = stoneStartY; gy <= stoneEndY; gy++) {
      const r1 = hashRand(gx, gy);
      if (r1 > 0.7) continue;                                  // 30% 网格有石子
      const ox = (hashRand(gx + 0.1, gy) - 0.5) * STONE_GRID;
      const oy = (hashRand(gx, gy + 0.1) - 0.5) * STONE_GRID;
      const wx = gx * STONE_GRID + ox;
      const wy = gy * STONE_GRID + oy;
      const sx = worldToScreenX(wx);
      const sy = worldToScreenY(wy);
      if (sx < -10 || sx > sw + 10 || sy < -10 || sy > sh + 10) continue;
      const sz = 3 + r1 * 8;
      // 石子阴影
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(sx + 1, sy + 2, sz, sz * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      // 石子主体
      ctx.fillStyle = 'rgba(120,100,80,0.6)';
      ctx.beginPath();
      ctx.arc(sx, sy, sz, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // arena 边界（红色虚线，玩家走到边界停下）
  const halfW = state.arena.w / 2;
  const halfH = state.arena.h / 2;
  const bx = worldToScreenX(-halfW);
  const by = worldToScreenY(-halfH);
  const bw = state.arena.w;
  const bh = state.arena.h;
  ctx.strokeStyle = 'rgba(140,40,20,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  ctx.strokeRect(bx, by, bw, bh);
  ctx.setLineDash([]);
}

// === M1-P5.5 蚂蚁通用画法（按设计图：三段式 + 油亮高光 + 弯腿 + 大颚 + 触角顶球）===
// 参数：cx/cy=屏幕坐标；ang=朝向（弧度）；R=身体基准半径；look=ANT_LOOK 配置项；
//       t=全局时间；legPhase=腿摆动相位；legLenMul=腿长倍率；flash=命中白闪
function drawAntBody(cx, cy, ang, R, look, t, legPhase, legLenMul, flash) {
  // 阴影（不旋转，贴地）
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + R * 0.6, R * 1.15, R * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang + Math.PI / 2);   // ang=-π/2 时身体朝屏幕上方

  const body     = flash ? '#ffffff' : look.body;
  const bodyDark = flash ? '#dddddd' : look.bodyDark;
  const head     = flash ? '#ffffff' : look.head;
  const stroke   = flash ? '#888'    : 'rgba(0,0,0,0.55)';

  // ===== 6 条腿（3 对，前/中/后；sin 摆动；带膝弯）=====
  ctx.strokeStyle = '#1a0808';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const legAnchors = [
    { y: -R * 0.18, len: R * 1.30 },  // 前腿
    { y:  R * 0.05, len: R * 1.55 },  // 中腿（最长）
    { y:  R * 0.32, len: R * 1.40 },  // 后腿
  ];
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 3; i++) {
      const L = legAnchors[i];
      const swing = Math.sin(t * 14 + legPhase + i * 1.0 + (side > 0 ? Math.PI : 0)) * 4;
      const ax = side * R * 0.25;
      const ay = L.y;
      const kneeX = side * (R * 0.85 + Math.abs(swing) * 0.25);
      const kneeY = L.y + swing * 0.5;
      const tipX  = side * (L.len * legLenMul);
      const tipY  = L.y + swing + R * 0.18;
      ctx.lineWidth = R * 0.16;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(kneeX, kneeY, tipX, tipY);
      ctx.stroke();
    }
  }

  // ===== 腹（最大，后段椭圆）=====
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, R * 0.55, R * 0.95, R * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // 油亮高光
  ctx.fillStyle = look.highlight;
  ctx.beginPath();
  ctx.ellipse(-R * 0.32, R * 0.30, R * 0.32, R * 0.55, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // ===== 胸（中段，更小）=====
  ctx.fillStyle = bodyDark;
  ctx.beginPath();
  ctx.ellipse(0, -R * 0.10, R * 0.50, R * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.0;
  ctx.stroke();
  // 胸高光
  ctx.fillStyle = look.highlight;
  ctx.beginPath();
  ctx.ellipse(-R * 0.18, -R * 0.20, R * 0.18, R * 0.25, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // ===== 头（前段椭圆）=====
  ctx.fillStyle = head;
  ctx.beginPath();
  ctx.ellipse(0, -R * 0.90, R * 0.62, R * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // 头高光
  ctx.fillStyle = look.highlight;
  ctx.beginPath();
  ctx.ellipse(-R * 0.22, -R * 1.05, R * 0.22, R * 0.20, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // ===== 大颚（仅 mandibles=true：玩家有，敌人无）=====
  if (look.mandibles) {
    ctx.strokeStyle = '#0a0a0a';
    ctx.lineWidth = R * 0.13;
    ctx.lineCap = 'round';
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(side * R * 0.28, -R * 1.30);
      ctx.quadraticCurveTo(side * R * 0.55, -R * 1.55, side * R * 0.18, -R * 1.78);
      ctx.stroke();
    }
  }

  // ===== 触角（双段 + 顶球关节）=====
  ctx.strokeStyle = '#1a0808';
  ctx.lineWidth = R * 0.11;
  ctx.lineCap = 'round';
  for (let side = -1; side <= 1; side += 2) {
    const baseX = side * R * 0.18;
    const baseY = -R * 1.20;
    const midX  = side * R * 0.55;
    const midY  = -R * 1.55;
    const tipX  = side * R * 0.42;
    const tipY  = -R * 1.92;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(midX, midY, tipX, tipY);
    ctx.stroke();
    // 顶球（蚂蚁触角末端膨大）
    ctx.fillStyle = '#1a0808';
    ctx.beginPath();
    ctx.arc(tipX, tipY, R * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }

  // ===== 眼（左右对称两只）=====
  if (look.eyeGlow) {
    ctx.shadowColor = look.eye;
    ctx.shadowBlur = 8;
  }
  ctx.fillStyle = flash ? '#1a0808' : look.eye;
  ctx.beginPath();
  ctx.arc(-R * 0.26, -R * 0.88, R * 0.13, 0, Math.PI * 2);
  ctx.arc( R * 0.26, -R * 0.88, R * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();
}

// === 玩家：sprite 优先 + 几何 fallback ===
function drawAntPlayer() {
  const inv = state.time < state.player.invincibleUntil;
  const blink = inv && Math.floor(state.time * 12) % 2 === 0;
  if (blink) return;

  // 受击 0.15s 内闪白
  const flash = state.time - (state.player.lastHurtAt || -99) < 0.15;

  // sprite 优先（A2 仿顶视：不旋转 sprite，保持面朝摄像机）
  if (sprites.player) {
    // 程序动效：呼吸 + 走路晃动 + 攻击前冲（弥补静态 sprite 的呆滞）
    const speed = Math.hypot(state.player.vx || 0, state.player.vy || 0);
    const moving = speed > 5;
    const walkPhase = moving ? Math.sin(state.time * 14) : Math.sin(state.time * 2.5);
    const bob = (moving ? walkPhase * 2.5 : walkPhase * 1.0);                       // 上下浮
    const tilt = moving ? walkPhase * 0.06 : 0;                                     // 左右轻微摇
    const breathScale = 1 + Math.sin(state.time * 3) * 0.02;                        // 呼吸放缩
    // 攻击前冲：射出最近 0.12s 内向 target 方向偏移
    let lungeX = 0, lungeY = 0;
    const sinceShot = state.time - (state.player.lastShotAt || -99);
    if (sinceShot < 0.14) {
      const k = (1 - sinceShot / 0.14) * 5;
      const ang = state.player.lastShotAng || 0;
      lungeX = Math.cos(ang) * k;
      lungeY = Math.sin(ang) * k;
    }
    if (flash) ctx.filter = 'brightness(2.2)';
    if (tilt) {
      ctx.save();
      const sx = worldToScreenX(state.player.x) + lungeX;
      const sy = worldToScreenY(state.player.y) + lungeY + bob;
      ctx.translate(sx, sy);
      ctx.rotate(tilt);
      const size = PLAYER_R * 3.5 * breathScale;
      const iw = sprites.player.naturalWidth, ih = sprites.player.naturalHeight;
      const ratio = iw / ih;
      const dw = ratio >= 1 ? size : size * ratio;
      const dh = ratio >= 1 ? size / ratio : size;
      ctx.drawImage(sprites.player, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      drawSprite(sprites.player, state.player.x, state.player.y, PLAYER_R * 3.5, 0, lungeX, lungeY + bob, breathScale);
    }
    if (flash) ctx.filter = 'none';
    // 弓箭朝向指示线（从玩家朝最近敌人方向，24px 黄色）
    drawAimIndicator();
    return;
  }
  // fallback：几何画法
  const cx = worldToScreenX(state.player.x);
  const cy = worldToScreenY(state.player.y);
  drawAntBody(cx, cy, state.player.angle, PLAYER_R, ANT_LOOK.player, state.time, 0, 1.0, false);
}

// A2 方案：sprite 不旋转，方向感由这条线表达
function drawAimIndicator() {
  const w = state.weapons[0];
  if (!w) return;
  const target = pickTargets(w, 1)[0];
  if (!target) return;
  const cx = worldToScreenX(state.player.x);
  const cy = worldToScreenY(state.player.y);
  const ang = Math.atan2(target.y - state.player.y, target.x - state.player.x);
  const len = 28;
  const ex = cx + Math.cos(ang) * len;
  const ey = cy + Math.sin(ang) * len;
  ctx.save();
  ctx.strokeStyle = '#ffd54a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255,200,80,0.8)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  // 箭头小三角
  ctx.fillStyle = '#ffd54a';
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex + Math.cos(ang + 2.6) * 6, ey + Math.sin(ang + 2.6) * 6);
  ctx.lineTo(ex + Math.cos(ang - 2.6) * 6, ey + Math.sin(ang - 2.6) * 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// === 敌人：sprite 优先 + 几何 fallback ===
function drawAntEnemy(e) {
  const cx = worldToScreenX(e.x);
  const cy = worldToScreenY(e.y);
  const rect = canvas.getBoundingClientRect();
  if (cx < -40 || cx > rect.width + 40 || cy < -40 || cy > rect.height + 40) return;

  const flash = e.hitFlash > 0;
  const sprite = sprites[e.type];
  if (sprite) {
    // 走路 bob：用世界坐标作相位偏移让每只敌人节奏不同
    const phase = state.time * 12 + (e.x + e.y) * 0.013;
    const bob = Math.sin(phase) * 1.8;
    const tilt = Math.sin(phase) * 0.05;
    if (flash) ctx.filter = 'brightness(2.5)';
    if (tilt) {
      ctx.save();
      const sx = worldToScreenX(e.x);
      const sy = worldToScreenY(e.y) + bob;
      ctx.translate(sx, sy);
      ctx.rotate(tilt);
      const size = e.radius * 2.8;
      const iw = sprite.naturalWidth, ih = sprite.naturalHeight;
      const ratio = iw / ih;
      const dw = ratio >= 1 ? size : size * ratio;
      const dh = ratio >= 1 ? size / ratio : size;
      ctx.drawImage(sprite, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      drawSprite(sprite, e.x, e.y, e.radius * 2.8, 0, 0, bob);
    }
    if (flash) ctx.filter = 'none';
  } else {
    let look = ANT_LOOK[e.type] || ANT_LOOK.worker;
    // bomber 引信期黄闪：替换为更亮的 look
    if (e.type === 'bomber' && e.fuseStarted && e.flashOn) {
      look = { ...look, body: '#ffff66', bodyDark: '#ffaa00', highlight: 'rgba(255,255,255,0.8)' };
    }
    const ang = Math.atan2(state.player.y - e.y, state.player.x - e.x);
    const LEG_LEN = { scout: 1.3, tank: 0.8, splitter: 1.1, shielded: 0.9, hunter: 1.0, bomber: 0.9, necro: 1.0, queen: 1.2 };
    const legLen = LEG_LEN[e.type] || 1.0;
    drawAntBody(cx, cy, ang, e.radius, look, state.time, e.legPhase || 0, legLen, flash);

    // queen 王冠：头顶 3 个金色三角 + 中央红宝石
    if (e.isBoss) {
      const crownY = cy - e.radius - 8;
      ctx.fillStyle = '#ffd700';
      ctx.strokeStyle = '#8a6500';
      ctx.lineWidth = 1.5;
      for (let i = -1; i <= 1; i++) {
        const tx = cx + i * 14;
        ctx.beginPath();
        ctx.moveTo(tx - 5, crownY);
        ctx.lineTo(tx, crownY - 12);
        ctx.lineTo(tx + 5, crownY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // 中央红宝石
      ctx.fillStyle = '#ff3030';
      ctx.beginPath();
      ctx.arc(cx, crownY - 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 蓝盾条（shielded，在 HP 条上方）。Boss 在顶部 HUD 显示，脚下不重复画
  if (e.maxShield > 0 && !e.isBoss) {
    const bw = e.radius * 2;
    const bx = cx - e.radius;
    const by = cy + e.radius + 4;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(bx, by, bw, 3);
    ctx.fillStyle = e.shield > 0 ? '#4a9eff' : 'rgba(74,158,255,0.25)';
    ctx.fillRect(bx, by, bw * (e.shield / e.maxShield), 3);
  }

  // HP 条（满血不画；Boss 不重复画）
  if (e.hp < e.maxHp && !e.isBoss) {
    const bw = e.radius * 2;
    const bx = cx - e.radius;
    const by = cy + e.radius + (e.maxShield > 0 ? 9 : 6);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx, by, bw, 3);
    ctx.fillStyle = '#7ed321';
    ctx.fillRect(bx, by, bw * (e.hp / e.maxHp), 3);
  }
}

// === M1-P3 经验珠：蓝绿发光小圆 + 脉冲 ===
function drawExpGems() {
  for (const g of state.expGems) {
    const cx = worldToScreenX(g.x);
    const cy = worldToScreenY(g.y);
    const rect = canvas.getBoundingClientRect();
    if (cx < -20 || cx > rect.width + 20 || cy < -20 || cy > rect.height + 20) continue;
    const pulse = 1 + Math.sin(state.time * 6 + g.x * 0.1) * 0.18;
    const r = EXP_GEM_RADIUS * pulse;
    const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.5);
    grd.addColorStop(0, '#adffd6');
    grd.addColorStop(0.5, '#2adfaa');
    grd.addColorStop(1, 'rgba(0,200,120,0)');
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = grd;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.7;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// === M1-P5 蚁酸液：黄绿渐变拖尾 + 高亮头部 ===
function drawAcidBullets() {
  const rect = canvas.getBoundingClientRect();
  for (const b of state.bullets) {
    const cx = worldToScreenX(b.x);
    const cy = worldToScreenY(b.y);
    if (cx < -20 || cx > rect.width + 20 || cy < -20 || cy > rect.height + 20) continue;
    // 拖尾（黄绿酸液）
    const tx = worldToScreenX(b.x - b.vx * 0.03);
    const ty = worldToScreenY(b.y - b.vy * 0.03);
    const grad = ctx.createLinearGradient(tx, ty, cx, cy);
    grad.addColorStop(0, 'rgba(165,225,90,0.0)');
    grad.addColorStop(0.6, 'rgba(200,235,80,0.7)');
    grad.addColorStop(1, 'rgba(220,255,80,0.95)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    // 弹头：sprite 优先，否则发光圆 + 头点
    if (sprites.bullet) {
      const ang = Math.atan2(b.vy, b.vx);
      drawSprite(sprites.bullet, b.x, b.y, b.radius * 6, ang);
    } else {
      ctx.fillStyle = '#e6ff66';
      ctx.shadowColor = '#a8e15a';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 1, cy - 1, b.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// M1-P6.2 敌方远程弹（紫色/粉色，区别于玩家黄绿弹）
function drawEnemyBullets() {
  const rect = canvas.getBoundingClientRect();
  for (const b of state.enemyBullets) {
    const cx = worldToScreenX(b.x);
    const cy = worldToScreenY(b.y);
    if (cx < -20 || cx > rect.width + 20 || cy < -20 || cy > rect.height + 20) continue;
    // 拖尾
    const tx = worldToScreenX(b.x - b.vx * 0.04);
    const ty = worldToScreenY(b.y - b.vy * 0.04);
    const grad = ctx.createLinearGradient(tx, ty, cx, cy);
    grad.addColorStop(0, 'rgba(170,102,255,0.0)');
    grad.addColorStop(1, b.color || '#aa66ff');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    // 弹头：发光圆
    ctx.fillStyle = b.color || '#aa66ff';
    ctx.shadowColor = b.color || '#aa66ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // 内核高光
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, b.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles() {
  for (const p of state.particles) {
    const a = 1 - p.t;
    const x = worldToScreenX(p.x + p.vx * p.t * 0.5);
    const y = worldToScreenY(p.y + p.vy * p.t * 0.5);
    ctx.fillStyle = p.color || '#fff';
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x, y, 4 * a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawChunks() {
  for (const ck of state.chunks) {
    const a = 1 - ck.t / ck.dur;
    const x = worldToScreenX(ck.x);
    const y = worldToScreenY(ck.y);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(ck.rot);
    ctx.fillStyle = ck.color;
    ctx.fillRect(-ck.size / 2, -ck.size / 2, ck.size, ck.size);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawFloats() {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floats) {
    const k = f.t / f.dur;
    const a = 1 - k;
    const wy = f.y + f.vy * f.t * (1 - k * 0.5);
    const x = worldToScreenX(f.x);
    const y = worldToScreenY(wy);
    const scale = 1 + (1 - a) * 0.2;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `bold ${Math.round(f.size * scale)}px sans-serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawComboHUD() {
  if (state.combo.count < 2) return;
  if (state.time - state.combo.lastKillTime > 3) return;
  const rect = canvas.getBoundingClientRect();
  const x = rect.width - 18;
  const y = 14;
  const decay = clamp((state.time - state.combo.lastKillTime) / 3, 0, 1);
  ctx.save();
  ctx.globalAlpha = 1 - decay * 0.5;
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  const txt = `×${state.combo.count}`;
  ctx.strokeText(txt, x, y);
  ctx.fillStyle = '#ffd54a';
  ctx.fillText(txt, x, y);
  ctx.font = 'bold 11px sans-serif';
  ctx.strokeText('COMBO', x, y + 26);
  ctx.fillStyle = '#fff';
  ctx.fillText('COMBO', x, y + 26);
  ctx.restore();
}

function drawHpHUD() {
  // M1-P5.6：心形 × maxHp 移到右上角（避让玩家居中位置）
  const rect = canvas.getBoundingClientRect();
  const gap = 22;
  const totalW = state.player.maxHp * gap;
  const x0 = rect.width - totalW - 12;
  const y0 = 12;
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  for (let i = 0; i < state.player.maxHp; i++) {
    const filled = i < state.player.hp;
    const ch = filled ? '♥' : '♡';
    const x = x0 + i * gap;
    ctx.strokeText(ch, x, y0);
    ctx.fillStyle = filled ? '#ff5a5f' : 'rgba(255,90,95,0.35)';
    ctx.fillText(ch, x, y0);
  }
}

// === M1-P3 经验进度条 HUD（右上 HP 下方）===
function drawExpHUD() {
  const rect = canvas.getBoundingClientRect();
  const bw = 90;
  const x = rect.width - bw - 12;
  const y = 40;
  const need = expNeed(state.lv);
  const progress = Math.min(1, state.exp / need);
  ctx.save();
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  const txt = `✦ ${state.lv} 级`;
  ctx.strokeText(txt, x, y);
  ctx.fillStyle = '#adffd6';
  ctx.fillText(txt, x, y);
  const bx = x, by = y + 17, bh = 4;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#2adfaa';
  ctx.fillRect(bx, by, bw * progress, bh);
  ctx.restore();
}

function drawStick() {
  if (!state.stick.active) return;
  const ox = state.stick.originX;
  const oy = state.stick.originY;
  // 底盘
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.arc(ox, oy, STICK_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // 摇杆头（限制在底盘内）
  let dx = state.stick.dx, dy = state.stick.dy;
  const m = Math.hypot(dx, dy);
  if (m > STICK_RADIUS) { dx = dx / m * STICK_RADIUS; dy = dy / m * STICK_RADIUS; }
  ctx.fillStyle = 'rgba(255,213,74,0.85)';
  ctx.beginPath();
  ctx.arc(ox + dx, oy + dy, 22, 0, Math.PI * 2);
  ctx.fill();
}

// ============ UI 弹窗 ============
// 评级：A = 无伤；B = 掉过血但通关；C = M2 接复活后用过复活才解锁
function gradeFromState() {
  return state.tookDamage ? 'B' : 'A';
}

function showWin() {
  const L = state.level;
  const dlg = document.getElementById('dialog-win');
  document.getElementById('win-title').textContent = '关卡完成！';
  document.getElementById('win-level').textContent = L.name || `第 ${L.id} 关`;

  // 注入/更新结算数据
  let stats = dlg.querySelector('.win-stats');
  if (!stats) {
    stats = document.createElement('div');
    stats.className = 'win-stats';
    const emoji = dlg.querySelector('.dialog-emoji');
    emoji.parentNode.insertBefore(stats, emoji);
  }
  const grade = gradeFromState();
  stats.innerHTML =
    `<div class="win-grade grade-${grade}">${grade}</div>` +
    `<div class="win-row">击杀 <b>${state.kills}</b></div>` +
    `<div class="win-row">最大连击 <b>×${state.maxCombo}</b></div>` +
    `<div class="win-row">用时 <b>${L.duration}s</b></div>`;

  // 蚂蚁主题 emoji
  dlg.querySelector('.dialog-emoji').textContent = '🐜';
  dlg.classList.remove('hidden');

  // M1-P6.5 持久化进度
  saveProgress(L.id, grade);

  // 全部 30 关通关后改文案为终通关提示
  if (L.id >= 30) {
    document.getElementById('win-title').textContent = '🏆 王国之主';
    document.getElementById('win-level').textContent = '蚂蚁帝国 · 全 30 关通关！';
  }
}

function showFail() {
  const dlg = document.getElementById('dialog-fail');
  const title = dlg.querySelector('.dialog-title');
  if (title) title.textContent = '蚁巢沦陷';
  dlg.querySelector('.dialog-emoji').textContent = '🐜';
  // M1 阶段：隐藏 Revive 按钮（M2 接广告后再启用）
  const revive = document.getElementById('btn-revive');
  if (revive) revive.style.display = 'none';
  dlg.classList.remove('hidden');
}

function closeDialogs() {
  document.querySelectorAll('.dialog').forEach(d => d.classList.add('hidden'));
  // 重新载入时重置 win-stats（避免旧数据残留视觉）
  const dlg = document.getElementById('dialog-win');
  const stats = dlg && dlg.querySelector('.win-stats');
  if (stats) stats.innerHTML = '';
}

// ============ 按钮绑定 ============
document.getElementById('btn-replay').addEventListener('click', () => {
  loadLevel(state.levelIdx);
});
document.getElementById('btn-next').addEventListener('click', () => {
  const next = (state.levelIdx + 1) % LEVELS.length;
  loadLevel(next);
});
document.getElementById('btn-restart').addEventListener('click', () => {
  loadLevel(state.levelIdx);
});
document.getElementById('btn-revive')?.addEventListener('click', () => {
  loadLevel(state.levelIdx);
});
document.getElementById('btn-settings').addEventListener('click', () => {
  document.getElementById('dialog-settings').classList.remove('hidden');
});
document.getElementById('btn-settings-close').addEventListener('click', closeDialogs);

// M1-P7 重置通关进度
document.getElementById('btn-reset-progress')?.addEventListener('click', () => {
  if (confirm('确定要清空所有通关进度吗？此操作不可撤销。')) {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    alert('已重置。刷新页面后从 Lv.1 重新开始。');
    location.reload();
  }
});

document.getElementById('btn-autoplay').addEventListener('click', () => {
  alert('AutoPlay 将在 M1 末尾重写以适配新玩法');
});

// ============ 启动 ============
// 先加载 sprite 资产再起游戏；任何资产缺失会自动 fallback 到几何画法
function showLoading() {
  resize();
  const rect = canvas.getBoundingClientRect();
  ctx.fillStyle = '#1a1530';
  ctx.fillRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = '#ffd54a';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Loading...', rect.width / 2, rect.height / 2);
}
showLoading();
loadAssets().then(() => {
  loadLevel(0);
  requestAnimationFrame(loop);
});
