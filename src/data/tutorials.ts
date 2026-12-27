import { createGameState } from '../engine/gameState';
import { createSeededRng } from '../engine/rng';
import type { GameState } from '../types/game';

export interface TutorialLesson {
  id: number;
  title: string;
  subtitle: string;
  concept: string;
  keyPoints: string[];
  taskPrompt: string;
  highlightPositions: number[];
  nextHint: string;
  /** Builds a live playable GameState specifically tailored to practice this lesson */
  createDemoState: () => GameState;
  /** Checks whether the learner completed the interactive task in this lesson */
  isTaskCompleted: (state: GameState) => boolean;
}

function makeBaseTutorialState(seed: number): GameState {
  const state = createGameState(
    [
      { name: '你（新手学员）', isAI: false, aiDifficulty: 2, token: 'crown', color: '#c93838' },
      { name: '导师 AI', isAI: true, aiDifficulty: 2, token: 'car', color: '#1f6feb' },
    ],
    {
      startingCash: 1500,
      showBeginnerHints: true,
      enableAuctions: true,
      enableTrading: true,
    },
    createSeededRng(seed)
  );
  state.phase = 'turn_start';
  state.currentPlayerIndex = 0;
  return state;
}

export const TUTORIAL_LESSONS: TutorialLesson[] = [
  {
    id: 1,
    title: '第一课：认识棋盘',
    subtitle: '40 格环形商业版图与四大角落',
    concept:
      '《财富帝国》由 40 个首尾相连的格子组成正方形棋盘。沿着顺时针方向前进，你会经过 8 组彩色普通地产（共 22 块）、4 座铁路车站、2 座公用事业、机会/公益金事件格、税费格以及 4 个关键角落格。',
    keyPoints: [
      '起点（第 0 格）：每经过或停留均可领取 $200 薪资，是前期最稳定的现金来源。',
      '监狱（第 10 格）：路过只是探访；被关入则须缴费、用卡或掷对子离开。',
      '免费停车场（第 20 格）与前往监狱（第 30 格）：一静一动，改变行进节奏。',
    ],
    taskPrompt: '在下方体验棋盘上点击任意高亮格子查看地契说明，然后点击「掷骰子」完成第一次出发！',
    highlightPositions: [0, 10, 20, 30],
    nextHint: '干得漂亮！你已经走出了第一步，下一课我们将深入学习双骰与对子规则。',
    createDemoState: () => makeBaseTutorialState(101),
    isTaskCompleted: (state) => state.players[0].position > 0,
  },
  {
    id: 2,
    title: '第二课：骰子与移动',
    subtitle: '两枚六面骰、经过起点与对子连掷',
    concept:
      '每次行动同时掷出两枚六面骰子并按总点数顺时针移动。如果两枚骰子点数相同（例如 3+3），称为「对子」，结算完当前格子后可再掷一次！但同一回合连续三次掷出对子会被视为超速违规，直接送入监狱。',
    keyPoints: [
      '经过起点（例如从第 36 格前进 7 格到第 3 格）立刻自动领取 $200。',
      '直接落在起点格也领取 $200，不会重复发两次。',
      '本局示例将你放在第 37 格「星光天际线」，只需掷骰就会跨过起点领薪资！',
    ],
    taskPrompt: '点击「掷骰子」，亲眼见证跨过「起点 · 财富广场」并自动入账 $200 薪资！',
    highlightPositions: [37, 0],
    nextHint: '你已成功领取 $200 起点薪资！接下来学习如何购入你的第一块地产。',
    createDemoState: () => {
      const s = makeBaseTutorialState(102);
      s.players[0].position = 37;
      return s;
    },
    isTaskCompleted: (state) => state.players[0].stats.totalIncome >= 200,
  },
  {
    id: 3,
    title: '第三课：购买地产',
    subtitle: '把流动现金转化为生息资产',
    concept:
      '当你停在无人拥有的地产、铁路或公用事业格时，系统会弹出地契卡展示价格与各级租金。只要现金足够，你可以按牌面价买下它；成为地主后，今后任何对手落在这里都要向你交租。',
    keyPoints: [
      '「琥珀广场」标价 $180，位于出狱后的黄金橙色商业带，战略价值极高。',
      '买地会消耗现金，但你的总净资产并没有减少，而是换成了会持续收租的地契。',
      '如果不买，该地块会立刻进入全员公开拍卖。',
    ],
    taskPrompt: '当前你正停留在无人拥有的「琥珀广场」（$180），请点击「立即购买」拿下第一块地产！',
    highlightPositions: [16],
    nextHint: '恭喜成为「琥珀广场」地主！下一课看看租金是如何自动结算的。',
    createDemoState: () => {
      const s = makeBaseTutorialState(103);
      s.players[0].position = 16;
      s.pendingPurchasePosition = 16;
      s.phase = 'purchase_decision';
      return s;
    },
    isTaskCompleted: (state) => state.properties[16]?.ownerId === 'p-1',
  },
  {
    id: 4,
    title: '第四课：支付与收取租金',
    subtitle: '基础租金、铁路联运与公用事业倍率',
    concept:
      '落到他人未抵押的地产上必须付租。普通地产按地契租金表收取；铁路按地主拥有的车站数量呈翻倍增长（1/2/3/4 座分别为 $25/$50/$100/$200）；公用事业则按骰子总点数 × 4（1 座）或 × 10（2 座）收费。',
    keyPoints: [
      '停在自己的地产或已抵押地产上无需付任何费用。',
      '演示局面中，导师 AI 拥有「南港车站」和「中央车站」共 2 座铁路（租金 $50）。',
      '我们已为你预置一次前进到「中央车站」的行动，体验租金扣款与账本记录。',
    ],
    taskPrompt: '点击下方「按教学点数移动（到中央车站）」体验向 2 座车站地主支付 $50 租金！',
    highlightPositions: [5, 15],
    nextHint: '你已清楚租金结算逻辑！下一课揭晓大富翁最核心的财富放大器：颜色组与垄断。',
    createDemoState: () => {
      const s = makeBaseTutorialState(104);
      s.players[0].position = 11;
      s.properties[5].ownerId = 'p-2';
      s.properties[15].ownerId = 'p-2';
      return s;
    },
    isTaskCompleted: (state) => state.players[0].stats.rentPaid >= 50,
  },
  {
    id: 5,
    title: '第五课：颜色组与垄断',
    subtitle: '集齐同色组实现基础租金翻倍与建房解锁',
    concept:
      '零散的单块地产租金很低，真正决定胜负的是集齐同一颜色组的全部地块（即「垄断」）。达成垄断后立刻获得两大特权：1. 未建房地块基础租金直接翻倍；2. 解锁在该颜色组建造房屋与酒店的资格！',
    keyPoints: [
      '棕色组（2 块）与深蓝组（2 块）只需两块地即可垄断；其余六组均需三块地。',
      '当前你已拥有「琥珀广场」和「金桂大道」，只需买下脚下的「枫叶商业街」即可集齐橙色组！',
    ],
    taskPrompt: '点击「立即购买」买下「枫叶商业街」（$200），亲手凑齐完整的橙色开发组！',
    highlightPositions: [16, 18, 19],
    nextHint: '太棒了！你已达成橙色垄断，租金直接翻倍并解锁了盖房资格！',
    createDemoState: () => {
      const s = makeBaseTutorialState(105);
      s.players[0].position = 19;
      s.properties[16].ownerId = 'p-1';
      s.properties[18].ownerId = 'p-1';
      s.pendingPurchasePosition = 19;
      s.phase = 'purchase_decision';
      return s;
    },
    isTaskCompleted: (state) =>
      state.properties[16]?.ownerId === 'p-1' &&
      state.properties[18]?.ownerId === 'p-1' &&
      state.properties[19]?.ownerId === 'p-1',
  },
  {
    id: 6,
    title: '第六课：房屋与酒店',
    subtitle: '均衡建设法则与三栋房屋暴涨点',
    concept:
      '集齐完整颜色组且无抵押地块后，可以花费建造成本盖房屋。必须遵守「均衡建设」：同组地块房屋数差值不能超过 1。每块地盖满 4 栋房屋后可升级为 1 座酒店，租金呈指数级暴涨！',
    keyPoints: [
      '银行总库存仅 32 栋房屋和 12 座酒店，先到先得。',
      '橙色组每栋房仅需 $100，盖到第 3 栋房租金高达 $550~$600，性价比惊人！',
      '注意：均衡建设意味着必须在三块橙色地上各建 1 栋后，才能在其中一块建第 2 栋。',
    ],
    taskPrompt: '在下方资产开发栏中，为你的完整橙色组建造至少 1 栋房屋！',
    highlightPositions: [16, 18, 19],
    nextHint: '你的第一栋房屋拔地而起！接下来体验紧张刺激的地产拍卖环节。',
    createDemoState: () => {
      const s = makeBaseTutorialState(106);
      s.properties[16].ownerId = 'p-1';
      s.properties[18].ownerId = 'p-1';
      s.properties[19].ownerId = 'p-1';
      s.phase = 'turn_end';
      return s;
    },
    isTaskCompleted: (state) =>
      (state.properties[16]?.buildings ?? 0) +
        (state.properties[18]?.buildings ?? 0) +
        (state.properties[19]?.buildings ?? 0) >=
      1,
  },
  {
    id: 7,
    title: '第七课：地产拍卖',
    subtitle: '放弃购买不等于白白错过，学会竞拍捡漏',
    concept:
      '当有玩家停在无人地产却放弃购买（或现金不足）时，该地块立即进入公开拍卖。所有未破产玩家都可以参与出价，每次至少加价 $10。拍卖既能帮你低价捡漏，也能逼迫对手多花冤枉钱。',
    keyPoints: [
      '即使是你自己放弃了原价购买，依然可以在拍卖中以更低价格重新竞拍。',
      '永远注意保留安全现金储备，不要为了虚荣心把现金全部砸在单块非核心地上。',
    ],
    taskPrompt: '「港湾广场」（原价 $240）正在公开拍卖，请出价一次或竞拍至成交！',
    highlightPositions: [24],
    nextHint: '拍卖逻辑已掌握！接下来学习大富翁最具深度的核心：玩家交易。',
    createDemoState: () => {
      const s = makeBaseTutorialState(107);
      s.players[0].position = 24;
      s.players[1].cash = 90; // AI can only bid modestly so learner can easily win
      s.auction = {
        tilePosition: 24,
        propertyId: 'harbor-plaza',
        currentBid: 0,
        highestBidderId: null,
        activeBidderIds: ['p-1', 'p-2'],
        currentBidderIndex: 0,
        passedPlayerIds: [],
        minIncrement: 10,
        history: [],
      };
      s.phase = 'auction';
      return s;
    },
    isTaskCompleted: (state) => state.auction === null,
  },
  {
    id: 8,
    title: '第八课：玩家交易',
    subtitle: '互换关键拼图，双赢或高价收购垄断权',
    concept:
      '实战中很少有人靠运气独自抽齐全部同色地，绝大多数垄断都来自交易！你可以用现金、无建筑地产甚至出狱卡与对手谈判交换。但注意：切勿把能让对手立刻形成高收益垄断的地块贱卖！',
    keyPoints: [
      '只有所属颜色组没有建筑的地产才可以交易。',
      '演示中你差「白帆路」就能凑齐浅蓝组，而导师 AI 想要「松林街」与少量现金。',
    ],
    taskPrompt: '点击「发起推荐交易」向导师 AI 用「松林街 + $80」换取「白帆路」，完成浅蓝组垄断！',
    highlightPositions: [1, 6, 8, 9],
    nextHint: '交易顺利达成！当资金周转不开时怎么办？下一课学习抵押与赎回。',
    createDemoState: () => {
      const s = makeBaseTutorialState(108);
      s.properties[6].ownerId = 'p-1';
      s.properties[8].ownerId = 'p-1';
      s.properties[1].ownerId = 'p-1';
      s.properties[3].ownerId = 'p-2';
      s.properties[9].ownerId = 'p-2';
      s.phase = 'turn_end';
      return s;
    },
    isTaskCompleted: (state) => state.players[0].stats.tradesCompleted >= 1,
  },
  {
    id: 9,
    title: '第九课：抵押与赎回',
    subtitle: '用闲置地契融资渡过危机，切记 10% 赎回利息',
    concept:
      '手头现金紧张时，可以把没有建筑的地产抵押给银行换取相当于标价 50% 的现金。抵押期间该地仍归你所有，但不收租金且同色组不能建房。资金宽裕后再支付「抵押本金 + 10% 利息」即可赎回。',
    keyPoints: [
      '若同颜色组已有房屋，必须先卖掉全部建筑，才能抵押其中任意地块。',
      '如果将已抵押地产交易给别人，受让方必须当场支付 10% 过户利息。',
    ],
    taskPrompt: '点击下方将「河畔大道」抵押换取 $50 现金，随后再点击「赎回」体验完整流程！',
    highlightPositions: [6],
    nextHint: '你已掌握资产融资杠杆！下一课学习监狱与随机事件卡的奥妙。',
    createDemoState: () => {
      const s = makeBaseTutorialState(109);
      s.properties[6].ownerId = 'p-1';
      s.players[0].cash = 120;
      s.phase = 'turn_end';
      return s;
    },
    isTaskCompleted: (state) =>
      state.ledger.some((l) => l.reason.includes('抵押地产')) &&
      !state.properties[6]?.isMortgaged,
  },
  {
    id: 10,
    title: '第十课：监狱与卡牌',
    subtitle: '区分探访与入狱，巧用出狱卡与时机选择',
    concept:
      '落到「前往监狱」、抽到入狱卡或连掷三次对子都会入狱。被关押后你可以交 $50 保释金、用出狱卡或尝试掷对子（最多 3 回合）。顺便记住：前期要早点出狱买地，后期对手满盘高租时留在监狱反而是避风港！',
    keyPoints: [
      '在监狱里依然可以正常收取对手租金、买卖建筑和谈判交易！',
      '机会卡与公益金卡可能让你移动、领钱、交修缮费或获赠可保留的出狱卡。',
    ],
    taskPrompt: '当前你正在监狱中并持有一张出狱卡，请选择「使用出狱卡」或「缴纳 $50 保释金」离开监狱！',
    highlightPositions: [10, 30],
    nextHint: '轻松脱困！接下来学习最惊险的债务清算与破产胜负规则。',
    createDemoState: () => {
      const s = makeBaseTutorialState(110);
      s.players[0].position = 10;
      s.players[0].inJail = true;
      s.players[0].getOutOfJailCards = ['chance'];
      s.phase = 'jail_decision';
      return s;
    },
    isTaskCompleted: (state) => !state.players[0].inJail,
  },
  {
    id: 11,
    title: '第十一课：破产与胜负',
    subtitle: '现金流告急时先变现筹资，守住底线反败为胜',
    concept:
      '当你应付的租金或税费高于手中现金时，并不会立刻出局！系统会进入「债务筹资」状态：你可以卖房（退半价）、抵押地产或发起交易筹钱。只要凑齐欠款就能化险为夷；只有全部变现仍不够时才宣告破产。',
    keyPoints: [
      '向对手破产时，名下剩余资产全部移交该债权人；向银行破产则全部地产回归无人状态。',
      '场上最后一名未破产玩家即夺得最终胜利！',
    ],
    taskPrompt: '你正欠 $120 租金而现金只有 $50！请先抵押「星辰商业区」（获得 $140），再点击「清偿债务」化险为夷！',
    highlightPositions: [29],
    nextHint: '教科书般的绝地自救！最后一课总结赢下实战的黄金经营策略。',
    createDemoState: () => {
      const s = makeBaseTutorialState(111);
      s.players[0].cash = 50;
      s.properties[29].ownerId = 'p-1';
      s.pendingDebt = {
        debtorId: 'p-1',
        creditorId: 'p-2',
        amount: 120,
        reason: '停留导师 AI 地产租金',
        tilePosition: 19,
        returnPhase: 'turn_end',
      };
      s.phase = 'debt_resolution';
      return s;
    },
    isTaskCompleted: (state) => state.pendingDebt === null && !state.players[0].isBankrupt,
  },
  {
    id: 12,
    title: '第十二课：基础经营策略',
    subtitle: '橙红优先、三房拐点、现金安全垫',
    concept:
      '恭喜学完所有基础规则！想要在高级 AI 与好友对局中常胜，请牢记三条铁律：1. 橙色（16/18/19）与红色（21/23/24）落点概率全盘最高；2. 优先把垄断组盖到每块 3 栋房屋（租金跃升最猛）；3. 中后期永远留足 1~2 次高额租金的应急现金垫！',
    keyPoints: [
      '建房优先冲 3 栋房（例如橙色组 2 房→3 房租金从 $200 飙升到 $550！）。',
      '不要轻易为了眼前几百块现金把能帮对手凑成垄断的地块卖出去。',
      '随时可以前往「策略学院」精研 15 篇进阶打法，或直接开启正式对局！',
    ],
    taskPrompt: '在下方实战演练中，把你的「琥珀广场」从 2 栋房屋升级为 3 栋房屋，见证租金从 $200 飙升至 $550！',
    highlightPositions: [16, 18, 19],
    nextHint: '恭喜圆满毕业！你已经完全具备征战《财富帝国》的实力！',
    createDemoState: () => {
      const s = makeBaseTutorialState(112);
      s.players[0].cash = 600;
      s.properties[16].ownerId = 'p-1';
      s.properties[18].ownerId = 'p-1';
      s.properties[19].ownerId = 'p-1';
      s.properties[16].buildings = 2;
      s.properties[18].buildings = 2;
      s.properties[19].buildings = 2;
      s.phase = 'turn_end';
      return s;
    },
    isTaskCompleted: (state) => (state.properties[16]?.buildings ?? 0) >= 3,
  },
];
