// Ember Vale · 余烬谷 — static data: world size, landmarks, roads, quests,
// villagers and every string the HUD can show, in English and Simplified
// Chinese. No logic lives here; sim.js reads it, render.js paints it.

export const VIEW = { w: 1280, h: 720 };

// The vale is one continuous map, walked or ridden end to end.
export const WORLD = { w: 5200, h: 3800 };

// Named places. `kind` picks the painter; x/y is the doorstep the player
// stands on to talk, deliver or light. Every landmark is on a road or a
// marked trail so the map always offers a route, never a dead end.
export const LANDMARKS = [
  { id: 'village', kind: 'village', x: 2600, y: 2300, r: 300,
    en: 'Ember Village', zh: '余烬村',
    blurbEn: 'Lanterns, a market square and the cart shed.',
    blurbZh: '灯笼、市集广场，还有停小车棚。' },
  { id: 'lighthouse', kind: 'lighthouse', x: 620, y: 560, r: 120,
    en: 'Gullspire Lighthouse', zh: '鸥塔灯塔',
    blurbEn: 'Its lamp guides carts home through the pine dark.',
    blurbZh: '塔灯引着小车穿过松林的夜。' },
  { id: 'windmill', kind: 'windmill', x: 4050, y: 980, r: 130,
    en: 'Barley Windmill', zh: '大麦风车',
    blurbEn: 'Sails turn over the wheat terraces all day.',
    blurbZh: '风帆整日在麦田梯田上转动。' },
  { id: 'shrine', kind: 'shrine', x: 1500, y: 3050, r: 120,
    en: 'Shrine of First Rain', zh: '初雨神社',
    blurbEn: 'Paper wishes hang where the river bends.',
    blurbZh: '河弯处挂满了纸愿签。' },
  { id: 'observatory', kind: 'observatory', x: 4550, y: 300, r: 130,
    en: 'Starfall Observatory', zh: '星陨天文台',
    blurbEn: 'A brass dome above the snowline pines.',
    blurbZh: '雪线松林之上的黄铜圆顶。' },
  { id: 'falls', kind: 'falls', x: 1050, y: 1450, r: 150,
    en: 'Moth Falls', zh: '飞蛾瀑布',
    blurbEn: 'Mist, rainbows and very bold dragonflies.',
    blurbZh: '水雾、彩虹，还有胆大的蜻蜓。' },
  { id: 'market', kind: 'market', x: 3350, y: 2650, r: 160,
    en: 'Riverbend Market', zh: '河湾市集',
    blurbEn: 'Stalls, spice smoke and river barges.',
    blurbZh: '摊位、香料烟，还有河上驳船。' },
  { id: 'grove', kind: 'grove', x: 2300, y: 900, r: 170,
    en: 'The Lantern Grove', zh: '灯笼林',
    blurbEn: 'Old trees strung with festival lanterns.',
    blurbZh: '老树上挂满节日的灯笼。' },
  { id: 'quarry', kind: 'quarry', x: 4300, y: 2100, r: 170,
    en: 'Amber Quarry', zh: '琥珀采石场',
    blurbEn: 'Warm stone, cranes and fossil shells.',
    blurbZh: '暖石、吊车，还有贝壳化石。' },
  { id: 'lake', kind: 'lake', x: 1750, y: 1900, r: 260,
    en: 'Mirror Lake', zh: '镜湖',
    blurbEn: 'Still water under the festival bridge.',
    blurbZh: '节日桥下静水如镜。' },
  { id: 'peak', kind: 'peak', x: 4900, y: 3400, r: 180,
    en: 'Ember Peak', zh: '余烬峰',
    blurbEn: 'The great beacon waits above the clouds.',
    blurbZh: '大烽火台在云端等候。' },
  { id: 'farm', kind: 'farm', x: 900, y: 3350, r: 180,
    en: 'Pumpkin Farm', zh: '南瓜农场',
    blurbEn: 'Rows of pumpkins and one proud scarecrow.',
    blurbZh: '一排排南瓜，和一个骄傲的稻草人。' },
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// Roads are polylines through the vale; trails are narrower and slower
// to ride but cut corners. Render paints them, sim gives a speed bonus.
export const ROADS = [
  // The great ring: village -> market -> quarry -> windmill -> observatory
  [[2600, 2300], [3000, 2450], [3350, 2650], [3850, 2450], [4300, 2100],
   [4250, 1550], [4050, 980], [4300, 620], [4550, 300]],
  // Village west: bridge over Mirror Lake to the falls and lighthouse
  [[2600, 2300], [2200, 2150], [1750, 1900], [1350, 1650], [1050, 1450],
   [800, 1000], [620, 560]],
  // Village north to the Lantern Grove
  [[2600, 2300], [2450, 1750], [2300, 900]],
  // Village south-west to the shrine and the farm
  [[2600, 2300], [2100, 2700], [1500, 3050], [1150, 3250], [900, 3350]],
  // Market south-east, climbing to Ember Peak
  [[3350, 2650], [3900, 2950], [4450, 3200], [4900, 3400]],
  // Grove east to the windmill (the wheat road)
  [[2300, 900], [2900, 820], [3500, 900], [4050, 980]],
];

export const TRAILS = [
  [[1050, 1450], [1500, 1150], [2300, 900]],
  [[1500, 3050], [1750, 2500], [1750, 1900]],
  [[4300, 2100], [4600, 2700], [4900, 3400]],
  [[620, 560], [1200, 420], [2300, 900]],
];

// The river runs from the falls, through Mirror Lake, past the market.
export const RIVER = [
  [1050, 1450], [1350, 1650], [1750, 1900], [2300, 2250],
  [3000, 2550], [3350, 2750], [3900, 3200], [4300, 3800],
];

// Villagers wander around a home landmark and talk when approached.
// Lines rotate; quest givers point at the current objective instead.
export const VILLAGERS = [
  { id: 'mei', home: 'village', color: '#e4572e', hat: '#f2c14e',
    en: 'Mei the lantern keeper', zh: '守灯人阿梅',
    linesEn: ['The festival needs every beacon lit by dusk.',
      'Take the cart, love. Walking to the peak takes all day.',
      'Follow the lantern posts when the mist comes down.'],
    linesZh: ['节日要在黄昏前点亮每一座烽火台。',
      '开小车去吧，步行去峰顶要走一整天。',
      '起雾的时候，跟着灯柱走。'] },
  { id: 'bram', home: 'market', color: '#2e6f8e', hat: '#d9d9d9',
    en: 'Bram the barge cook', zh: '船厨布拉姆',
    linesEn: ['River fish, fried twice, sold once.',
      'Mind the bridge planks after rain.',
      'Spice smoke means the market is awake.'],
    linesZh: ['河鱼炸两遍，只卖一遍。',
      '雨后小心桥板。',
      '有香料烟，市集就醒了。'] },
  { id: 'juniper', home: 'grove', color: '#4c956c', hat: '#f4e1c1',
    en: 'Juniper the grove warden', zh: '林守朱尼珀',
    linesEn: ['Star shards fall where the old trees lean.',
      'Count the lanterns. There is always one more.',
      'The grove hums when a beacon lights.'],
    linesZh: ['星屑落在老树倾斜的地方。',
      '数数灯笼，永远多一盏。',
      '烽火点亮时，林子会轻轻嗡鸣。'] },
  { id: 'chen', home: 'farm', color: '#bc6c25', hat: '#606c38',
    en: 'Old Chen the farmer', zh: '老陈农夫',
    linesEn: ['Pumpkins first, philosophy later.',
      'My scarecrow has seen things. Mostly crows.',
      'Rain shrine wishes come true slowly. Like pumpkins.'],
    linesZh: ['先南瓜，后哲学。',
      '我的稻草人见过世面，主要是乌鸦。',
      '神社的愿望实现得慢，像南瓜一样。'] },
  { id: 'luz', home: 'observatory', color: '#5e548e', hat: '#e0b1cb',
    en: 'Madame Luz the astronomer', zh: '天文学家卢斯夫人',
    linesEn: ['Twelve shards make a constellation, dear.',
      'The dome turns toward whatever you seek.',
      'Stars are just lanterns that moved away.'],
    linesZh: ['十二片星屑拼成一个星座，亲爱的。',
      '圆顶会转向你寻找的东西。',
      '星星不过是搬远了的灯笼。'] },
  { id: 'pico', home: 'quarry', color: '#9d4edd', hat: '#ffd60a',
    en: 'Pico the quarry kid', zh: '采石场小皮科',
    linesEn: ['I found a shell older than the village!',
      'The crane swings if you shout at it. Probably.',
      'Amber glows if you hold it to the sun.'],
    linesZh: ['我找到一个比村子还老的贝壳！',
      '对吊车喊，它就会摆动。大概吧。',
      '琥珀对着太阳会发光。'] },
  { id: 'sana', home: 'lighthouse', color: '#118ab2', hat: '#ffffff',
    en: 'Sana the lighthouse keeper', zh: '灯塔守望人萨娜',
    linesEn: ['Gulls steal hats. It is their whole job.',
      'When my lamp turns, the vale turns with it.',
      'Storm coming? The gulls know first.'],
    linesZh: ['海鸥偷帽子，这是它们的全部工作。',
      '我的灯转动时，山谷也跟着转。',
      '要起风暴？海鸥最先知道。'] },
  { id: 'otto', home: 'windmill', color: '#606c38', hat: '#bc6c25',
    en: 'Otto the miller', zh: '磨坊主奥托',
    linesEn: ['Wheat, wind, patience. In that order.',
      'The sails creak in B flat. I checked.',
      'Flour for the festival buns, coming up.'],
    linesZh: ['小麦、风、耐心，按这个顺序。',
      '风帆吱呀声是降B调，我测过。',
      '节日包子的面粉，马上好。'] },
];

// The quest chain: one story, told across the whole map. Each step names
// where to go and what happens on arrival; sim.js advances the chain.
export const QUESTS = [
  { id: 'talk-mei', target: 'village', action: 'talk',
    en: 'Talk to Mei in Ember Village', zh: '去余烬村找阿梅说话' },
  { id: 'shards', target: null, action: 'collect', need: 6,
    en: 'Gather 6 star shards scattered in the vale',
    zh: '收集散落在山谷里的 6 片星屑' },
  { id: 'lighthouse', target: 'lighthouse', action: 'light',
    en: 'Light the Gullspire Lighthouse beacon', zh: '点亮鸥塔灯塔的烽火' },
  { id: 'deliver', target: 'market', action: 'deliver',
    en: 'Carry Mei\'s lantern oil to Riverbend Market',
    zh: '把阿梅的灯油送到河湾市集' },
  { id: 'windmill', target: 'windmill', action: 'light',
    en: 'Light the Barley Windmill beacon', zh: '点亮大麦风车的烽火' },
  { id: 'shrine', target: 'shrine', action: 'wish',
    en: 'Hang a wish at the Shrine of First Rain', zh: '在初雨神社挂一张愿签' },
  { id: 'observatory', target: 'observatory', action: 'light',
    en: 'Light the Starfall Observatory beacon', zh: '点亮星陨天文台的烽火' },
  { id: 'peak', target: 'peak', action: 'light',
    en: 'Climb Ember Peak and light the great beacon',
    zh: '登上余烬峰，点亮大烽火台' },
  { id: 'return', target: 'village', action: 'talk',
    en: 'Return to Ember Village for the festival', zh: '回余烬村参加节日' },
];

export const STRINGS = {
  en: {
    title: 'EMBER VALE', subtitle: 'Light every beacon before the festival',
    pressStart: 'Press ENTER or tap to begin',
    howto: [
      'WASD / arrows — walk · SHIFT — run',
      'F — ride / leave the lantern cart · E — talk, light, deliver',
      'M — map · P — pause · L — 中文 · H — help',
      'Follow the golden arrow. Roads are fast, water is not.',
    ],
    quest: 'Quest', shards: 'Star shards', beacons: 'Beacons',
    visited: 'Places found', day: 'Day', dusk: 'Dusk', night: 'Night',
    dawn: 'Dawn', paused: 'Paused — P to resume',
    rideHint: 'F — ride the lantern cart', leaveHint: 'F — step off the cart',
    talkHint: 'E — talk', lightHint: 'E — light the beacon',
    deliverHint: 'E — hand over the lantern oil',
    wishHint: 'E — hang a wish', nearHint: 'You are close — look around',
    festival: 'THE FESTIVAL BEGINS',
    festivalSub: 'Every beacon burns. The vale is yours.',
    keepExploring: 'ENTER — keep exploring the vale',
    discovered: 'Discovered', shardGot: 'Star shard gathered',
    beaconLit: 'Beacon lit!', questDone: 'Quest complete',
    mapTitle: 'Map of Ember Vale — M to close',
    youAreHere: 'You', cartHere: 'Cart', objective: 'Objective',
    speed: 'km/h', onFoot: 'On foot', riding: 'Lantern cart',
    helpTitle: 'How to play',
    closeHelp: 'H or ENTER — close',
    credits: 'An original open-world game. No libraries, no network.',
  },
  zh: {
    title: '余 烬 谷', subtitle: '在节日开始前点亮每一座烽火台',
    pressStart: '按回车或点击开始',
    howto: [
      'WASD / 方向键 — 步行 · SHIFT — 奔跑',
      'F — 上下灯笼小车 · E — 对话、点火、交付',
      'M — 地图 · P — 暂停 · L — English · H — 帮助',
      '跟着金色箭头走。大路快，水里慢。',
    ],
    quest: '任务', shards: '星屑', beacons: '烽火台',
    visited: '已发现地点', day: '白天', dusk: '黄昏', night: '夜晚',
    dawn: '清晨', paused: '已暂停 — 按 P 继续',
    rideHint: 'F — 骑上灯笼小车', leaveHint: 'F — 下车',
    talkHint: 'E — 对话', lightHint: 'E — 点亮烽火',
    deliverHint: 'E — 交出灯油',
    wishHint: 'E — 挂愿签', nearHint: '就在附近 — 四处看看',
    festival: '节 日 开 始 了',
    festivalSub: '每一座烽火都在燃烧，山谷属于你。',
    keepExploring: '回车 — 继续探索山谷',
    discovered: '发现新地点', shardGot: '收集到星屑',
    beaconLit: '烽火点亮！', questDone: '任务完成',
    mapTitle: '余烬谷地图 — 按 M 关闭',
    youAreHere: '你', cartHere: '小车', objective: '目标',
    speed: '公里/时', onFoot: '步行', riding: '灯笼小车',
    helpTitle: '玩法说明',
    closeHelp: 'H 或回车 — 关闭',
    credits: '原创开放世界游戏。无库、无网络。',
  },
};

export const TUNING = {
  walkSpeed: 235, runSpeed: 365, swimSpeed: 120,
  cartSpeed: 560, cartReverse: 190, cartTurn: 2.6,
  roadBonus: 1.18, trailBonus: 1.05, grassFactor: 0.92,
  interactRange: 120, talkRange: 105, rideRange: 95,
  shardCount: 18, dayLength: 420, // seconds per full day cycle
};
