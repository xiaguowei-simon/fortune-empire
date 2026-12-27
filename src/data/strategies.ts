import { createGameState } from '../engine/gameState';
import { createSeededRng } from '../engine/rng';
import type { GameState } from '../types/game';

export interface StrategyArticle {
  id: number;
  title: string;
  tag: '开局思路' | '资产估值' | '交易谈判' | '建筑经营' | '风控残局';
  summary: string;
  keyNumbers: string;
  analysis: string[];
  boardFocusPositions: number[];
  boardCaption: string;
  proTip: string;
}

export interface StrategyScenario {
  id: string;
  title: string;
  difficultyLabel: string;
  summary: string;
  goal: string;
  createState: () => GameState;
}

export const STRATEGY_ARTICLES: StrategyArticle[] = [
  {
    id: 1,
    title: '为什么地产数量不是唯一优势',
    tag: '开局思路',
    summary: '拥有 8 块分散零碎地块的玩家，往往敌不过只拥有 3 块橙色垄断地且盖满 3 栋房的玩家。',
    keyNumbers: '8 块散地均租 ~$18 vs 橙色 3 房单次租金 $550~$600（差距超 30 倍）',
    analysis: [
      '大富翁是「集中收益」而非「均匀占地」的游戏。单块未垄断地产的租金极低，通常需要对手踩 10 次以上才能回本。',
      '手握过多分散地块反而会沉淀大量现金，导致你既无力竞拍核心拼图，也没钱在形成垄断后迅速建房。',
      '真正有价值的散地只有两种用途：一是卡住对手最后一块垄断拼图，二是作为筹码换取自己需要的颜色组。',
    ],
    boardFocusPositions: [16, 18, 19],
    boardCaption: '橙色商贸带（16/18/19）：集中开发即可瞬间建立压倒性收租优势',
    proTip: '前期多买地是为了拿到「谈判筹码」，中盘一定要果断把散地置换成完整颜色组！',
  },
  {
    id: 2,
    title: '如何形成完整颜色组',
    tag: '交易谈判',
    summary: '在 4 人局中靠纯掷骰集齐同色组的概率不足 12%，主动交易才是形成垄断的常态途径。',
    keyNumbers: '3 块同色地自然抽齐概率 <12%；主动置换可将成型时间提前 8~12 轮',
    analysis: [
      '优先锁定「自己已有 2 块、仅缺 1 块」或「与某位对手恰好互持对方缺口」的颜色组。',
      '不要等待天上掉馅饼：对手刚经历大额付租或税费、手头缺现金时，正是溢价收购关键拼图的最佳窗口。',
      '如果桌面形成僵局，可以接受「双方各成一组垄断」的互换协议——前提是你拿到的是开发更便宜、现金更充裕、落点概率更高的那一组！',
    ],
    boardFocusPositions: [6, 8, 9, 16, 18, 19],
    boardCaption: '浅蓝组（6/8/9）与橙色组（16/18/19）是最经典的高性价比换地标的',
    proTip: '发起双赢交易时，谁能在成交后立刻盖起 3 栋房，谁就掌握了先手生死权。',
  },
  {
    id: 3,
    title: '如何判断地产价值（概率 × 成本 × 租金）',
    tag: '资产估值',
    summary: '标价最贵的绿色与深蓝组未必是最强王者，落点概率与建房性价比才是衡量地产的真尺子。',
    keyNumbers: '橙色总建 3 房仅需 $900 即可收 $550~$600；绿色建 3 房需 $1800 才收 $900~$1000',
    analysis: [
      '因为大量玩家会因「前往监狱」、抽卡或连掷三对子反复从第 10 格「监狱」出发，距离监狱 6~9 格的橙色组（16/18/19）以及受机会卡高频点名的红色组（21/23/24）拥有全盘最高的访问频率。',
      '绿色组（31/32/34）虽然租金耀眼，但买地 $920 + 每轮建房 $600 极易拖垮现金流，往往没建到 3 房就被橙红组打崩。',
      '浅蓝组（6/8/9）买地只要 $320、建 3 房只需 $450，是前期最容易滚雪球的奇兵。',
    ],
    boardFocusPositions: [10, 16, 18, 19, 24],
    boardCaption: '监狱（10）出口 6~9 格的橙色组 + 机会卡高频落点「港湾广场（24）」',
    proTip: '黄金梯队排序：橙色 > 红色 > 浅蓝 ≈ 黄色 > 粉色 > 深蓝 > 绿色 > 棕色。',
  },
  {
    id: 4,
    title: '如何管理现金储备（安全垫法则）',
    tag: '风控残局',
    summary: '永远不要在没有防备的情况下把现金花到见底，现金流断裂比净资产落后更致命。',
    keyNumbers: '前期留 $150~$200；中盘留 $300~$450；后期至少覆盖对手最高单次租金的 60%',
    analysis: [
      '前期空地多时可以激进花钱，但至少保留 $150 以应对「城市所得税（$200）」或保释金（$50）。',
      '一旦对手建起 3 栋房，你必须随时计算「若下一回合踩到对手最贵地块，我是否需要半价卖房」。半价卖房等于白白蒸发 50% 投入！',
      '宁可慢一回合盖第 4 栋房，也不要因为现金归零被迫把辛苦盖好的房子打五折贱卖。',
    ],
    boardFocusPositions: [4, 38, 39],
    boardCaption: '税费格（4/38）与高租核心区（39）是考验现金安全垫的关键节点',
    proTip: '每次建房前先算一遍「建完还剩多少钱 + 对手最高租金是多少」。',
  },
  {
    id: 5,
    title: '什么时候应该购买地产',
    tag: '开局思路',
    summary: '游戏前 6 轮几乎所有可买地块都值得入手；进入中后期则需严格按战略价值筛选。',
    keyNumbers: '前 6 轮买地率建议 >85%；中后期只买「成组、卡组、高联运铁路」',
    analysis: [
      '开局阶段棋盘空白多，买下任何地产都能充当未来的谈判筹码，就算暂时不开发，抵押也可回收 50% 现金。',
      '如果某块地一旦流拍就会被对手低价捡漏并凑成垄断，哪怕自身现金紧张也应果断买下卡位。',
      '反之，若你已经拥有成型的高收益颜色组且急需现金盖房，踩到昂贵又凑不齐的绿色散地时，不妨放弃原价买，放进拍卖消耗对手现金！',
    ],
    boardFocusPositions: [1, 3, 31, 32, 34],
    boardCaption: '前期低价盘可快买，后期昂贵散地（31/32/34）需权衡建房现金流',
    proTip: '买地看两件事：能否帮自己成组？能否阻止别人成组？两者皆无就别透支现金。',
  },
  {
    id: 6,
    title: '什么时候应该参与拍卖',
    tag: '交易谈判',
    summary: '拍卖不仅是捡漏舞台，更是消耗对手建房现金的心理战工具。',
    keyNumbers: '普通散地心理上限约标价 75%~90%；垄断/卡位关键地可溢价至标价 130%~160%',
    analysis: [
      '先算清地块对「对手」的价值：如果某块标价 $180 的地能让对手立刻形成橙色垄断，你在拍卖中把价格抬到 $240 甚至 $280 都是赚的——哪怕对手赢了，他也没钱立刻盖房！',
      '如果无人与你竞争，用 $60 拍下标价 $140 的地产，哪怕立刻抵押都能拿到 $70 现金，净赚 $10 还白得一张交易筹码！',
      '永远提前设定停手线，防止情绪上头被对手恶意抬价坑光流动资金。',
    ],
    boardFocusPositions: [16, 21, 26],
    boardCaption: '核心颜色组的拍卖往往决定整局走势',
    proTip: '只要成交价低于抵押价值，无论什么地都值得拍下——因为立刻抵押都不亏！',
  },
  {
    id: 7,
    title: '如何合理进行交易',
    tag: '交易谈判',
    summary: '好交易不是「占便宜」，而是算清交易之后双方的攻防速度差。',
    keyNumbers: '宁可多付 $150 现金换取先手建房权，也别省小钱错失黄金组',
    analysis: [
      '交易前先看本项目的「交易预览」：重点检查对方是否形成垄断、是否涉及已抵押地产的 10% 过户息。',
      '切忌帮现金充裕的对手凑齐橙色或红色组，除非你同时凑齐同等威力且手里现金更厚，或者你在交易中顺手抽干了他的现金（让他凑齐了也盖不起房）。',
      '向现金紧缺的对手报价时，「低价地 + 适量现金」通常比纯换地更容易打动对方。',
    ],
    boardFocusPositions: [11, 13, 14, 16, 18, 19],
    boardCaption: '粉/橙相邻商业带常出现极具博弈张力的互换交易',
    proTip: '顶级交易术：把对手想要的地卖给他，但要求付高额现金，让他成组后却一栋房都盖不起！',
  },
  {
    id: 8,
    title: '房屋与酒店的投资回报曲线（3 房黄金拐点）',
    tag: '建筑经营',
    summary: '大富翁里租金涨幅最陡峭的不是酒店，而是从 2 栋房升到 3 栋房的那一跃！',
    keyNumbers: '以「枫叶商业街」为例：1 房 $80 → 2 房 $220 → 3 房 $600（单房暴涨 $380！）→ 4 房 $800',
    analysis: [
      '仔细观察几乎所有普通地产的地契租金表：从 0 房到 1 房涨幅温和，从 2 房到 3 房会突然跃升 2.5~3 倍！',
      '相比之下，从 3 房升到 4 房、或从 4 房升到酒店，每花 $100~$200 换来的新增租金明显递减。',
      '因此最佳建房节奏是：集中全部闲置资金，先把主力颜色组迅速拉到「每块 3 栋房屋」，然后再留出安全现金决定是否继续冲 4 房或酒店。',
    ],
    boardFocusPositions: [19, 24, 29],
    boardCaption: '枫叶商业街（19）、港湾广场（24）、星辰商业区（29）均在 3 栋房迎来回报爆发',
    proTip: '3 栋房屋是投资回报率的绝对甜点区，能冲 3 房绝不停留在 1~2 房！',
  },
  {
    id: 9,
    title: '铁路的战略价值',
    tag: '资产估值',
    summary: '铁路无需建房、不受房屋库存限制，是前期和中盘最稳健的「现金流印钞机」。',
    keyNumbers: '1 座 $25 · 2 座 $50 · 3 座 $100 · 4 座 $200（机会卡双倍高达 $400！）',
    analysis: [
      '4 座车站均匀分布在棋盘四条边的正中央（5 / 15 / 25 / 35），加上两张「前往最近车站并付双倍租金」的机会卡，命中率极高。',
      '持有 3~4 座铁路每圈都能稳定抽取对手 $100~$400，能持续为你的彩色地产建房提供源源不断的子弹。',
      '但要记住：纯靠铁路很难在后期把建满房子的对手打破产，铁路最适合充当「辅助现金引擎」或换取核心彩地的重磅筹码。',
    ],
    boardFocusPositions: [5, 15, 25, 35],
    boardCaption: '四座铁路车站（5/15/25/35）构成全盘均匀覆盖的收费网',
    proTip: '拥有 2 座以上铁路时别轻易贱卖，它们是你抗住前期租金消耗的护城河。',
  },
  {
    id: 10,
    title: '抵押资产的风险与正确用法',
    tag: '风控残局',
    summary: '主动抵押散地去给核心组盖 3 栋房是高手常规操作，但过度抵押会丧失缓冲空间。',
    keyNumbers: '抵押立得 50% 现金，赎回仅多付 10% 利息（例如借 $100 仅付 $10 息）',
    analysis: [
      '很多新手害怕抵押，其实 10% 的一次性利息非常便宜！如果你抵押两块没用的散地换来 $200，让橙色组提前两轮升到 3 栋房，对手只要踩一次 $550 就把利息赚回十倍！',
      '真正的风险在于「把所有资产都抵押光还没形成杀伤力」，那样一旦遇到修缮卡或大额租金，就没有任何兜底资产可卖了。',
      '同时牢记：同颜色组只要有一块处于抵押状态，整个颜色组就无法继续建房。',
    ],
    boardFocusPositions: [12, 28, 35],
    boardCaption: '非核心的公用事业（12/28）和零散单地是最佳的低成本抵押融资来源',
    proTip: '把没成组的散地当成「随时可提现的信用卡」，用来加速核心组冲上 3 栋房！',
  },
  {
    id: 11,
    title: '如何避免现金流断裂',
    tag: '风控残局',
    summary: '破产往往不是因为你总资产最少，而是因为连续踩雷叠加修缮卡瞬间抽干现金。',
    keyNumbers: '警惕「房屋修缮卡」：6 栋房 × $40 = $240；2 座酒店 × $115 = $230',
    analysis: [
      '中后期每次路过自己前面一段对手的「高危重炮带」（如橙红连片区）之前，先预留现金并暂缓非必要支出。',
      '拥有大量房屋或酒店时，公益金「道路维护摊派（每房 $40 / 每酒店 $115）」与机会卡「商铺修缮令（每房 $25 / 每酒店 $100）」可能突然来袭。',
      '保留至少 1~2 块未抵押散地作为应急抽屉，远比把最后 $50 拿去赎回一块低租地安全得多。',
    ],
    boardFocusPositions: [2, 7, 17, 22, 33, 36],
    boardCaption: '机会格与公益金格在重建筑中后期潜藏修缮费突发支出',
    proTip: '中后期优先保留「现金 + 可抵押闲置地」双保险，杜绝被迫半价拆房！',
  },
  {
    id: 12,
    title: '如何判断对手的威胁',
    tag: '交易谈判',
    summary: '盯着自己的钱不够，更要盯紧对手的「还差一块成组」与「当前可用建房现金」。',
    keyNumbers: '对手威胁度 = 垄断组数量 × 预期单次最高租金 + 可立即建房现金',
    analysis: [
      '随时打开左侧玩家面板观察每位对手的现金与颜色组分布：一个现金 $1200 但还没成组的对手，是随时能瞬间拉满 3 房的定时炸弹。',
      '当某位对手已经领先时，其余落后者在拍卖和交易中要避免继续把关键拼图送给领跑者，优先通过合作互换制约老大。',
      '看到对手刚买完地现金跌破 $100 时，正是你可以大胆施压或收购其零散资产的窗口期。',
    ],
    boardFocusPositions: [21, 23, 24, 37, 39],
    boardCaption: '紧盯对手在红/黄/深蓝高危区的集齐进度与现金余额',
    proTip: '永远不要只算「我赚了多少」，要同时算「这步之后领跑者是否无敌了」。',
  },
  {
    id: 13,
    title: '游戏前期、中期、后期三阶段策略',
    tag: '开局思路',
    summary: '三个阶段目标截然不同：前期抢筹码、中期抢 3 房、后期守现金与控库存。',
    keyNumbers: '前期（1~7 轮）重扩张 · 中期（8~17 轮）重垄断与 3 房 · 后期（18 轮+）重避险与收割',
    analysis: [
      '前期：积极出狱、积极买地，尽快占据橙/红/浅蓝/铁路等高价值点位，积累未来谈判资本。',
      '中期：果断交易成型，哪怕抵押部分散地也要第一时间把核心组盖到 3 栋房，建立高额收租压力。',
      '后期：棋盘高租林立，尽量留出充足现金防踩雷，善用监狱避险，必要时利用房屋库存限制对手发育。',
    ],
    boardFocusPositions: [0, 10, 20, 30],
    boardCaption: '围绕四个角落的节奏切换，掌控整局经济周期',
    proTip: '最常见的败因是用前期的激进买地习惯打后期，或用后期的保守心态错失前期抢地！',
  },
  {
    id: 14,
    title: '什么时候应该选择留在监狱',
    tag: '风控残局',
    summary: '监狱在前期是惩罚，在中后期却是全盘最安全的免费避风港！',
    keyNumbers: '后期在监狱停留 3 回合 = 少踩 3 次高租雷区 + 照常收取所有自有地产租金',
    analysis: [
      '前期棋盘空地多时，留在监狱等于眼睁睁看对手把好地买光，此时应果断交 $50 或用出狱卡立刻出狱。',
      '但到了中后期，当对手已在橙/红/黄/深蓝区建满房屋和酒店时，走出监狱意味着高概率踩雷失血。',
      '此时千万别急着花 $50 出狱！选择尝试掷对子，既能省下 $50，又能在监狱里安稳躺平最多 3 回合，同时照样坐收自己的租金！',
    ],
    boardFocusPositions: [10, 16, 18, 19, 21, 23, 24],
    boardCaption: '对手在监狱出口的橙/红区布满重兵时，留狱避险是顶级战术',
    proTip: '判断标准很简单：棋盘上「值得买的好空地」多就早出狱；「对手的高租雷区」多就留监狱！',
  },
  {
    id: 15,
    title: '如何通过建筑库存形成优势（房屋封锁术）',
    tag: '建筑经营',
    summary: '银行仅有 32 栋房屋！故意停在 4 栋房不升酒店，能直接卡死所有对手的建房之路。',
    keyNumbers: '32 栋房屋上限：只要你占住 20~24 栋房屋，其余玩家可能连 1 栋房都盖不了',
    analysis: [
      '很多人以为升酒店总是最好，其实升级酒店会把 4 栋房屋退回给银行，反而帮有钱的对手腾出了建房配额！',
      '如果你手握浅蓝组（建房仅 $50）或棕色组 + 橙色组，用较低成本快速铺满 4 栋房却刻意「不升级酒店」，可以把银行房屋库存榨干到 0~3 栋。',
      '只要银行无房可卖，即便对手刚刚集齐了深蓝金融中心且坐拥 $2000 现金，也只能干瞪眼收基础租金，这就是大富翁最高阶的「房屋库存封锁术」！',
    ],
    boardFocusPositions: [1, 3, 6, 8, 9, 16, 18, 19],
    boardCaption: '低建房成本的棕/浅蓝/橙组最适合执行「4 房锁库存」战术',
    proTip: '当银行剩余房屋 ≤ 8 栋且对手正准备开发高价组时，停在 4 房别升酒店！',
  },
];

export const STRATEGY_SCENARIOS: StrategyScenario[] = [
  {
    id: 'scenario-orange-monopoly',
    title: '实战演练一：橙色垄断争夺战',
    difficultyLabel: '进阶训练 · AI Level 3',
    summary: '你已握有「琥珀广场」和「金桂大道」，而 AI 持有「枫叶商业街」但现金偏紧，尝试通过交易或经营确立胜势。',
    goal: '通过谈判拿下「枫叶商业街」，并将橙色组开发至 3 栋房屋以上，击败对手！',
    createState: () => {
      const s = createGameState(
        [
          { name: '指挥官（你）', isAI: false, aiDifficulty: 3, token: 'crown', color: '#c93838' },
          { name: '商业劲敌 AI', isAI: true, aiDifficulty: 3, token: 'diamond', color: '#1f6feb' },
          { name: '资本家 AI', isAI: true, aiDifficulty: 3, token: 'castle', color: '#1e824c' },
        ],
        { startingCash: 1500, enableTrading: true, enableAuctions: true },
        createSeededRng(20261)
      );
      s.phase = 'turn_start';
      s.roundNumber = 6;
      s.players[0].cash = 1150;
      s.players[1].cash = 420;
      s.players[2].cash = 860;

      s.properties[16].ownerId = 'p-1';
      s.properties[18].ownerId = 'p-1';
      s.properties[11].ownerId = 'p-1';
      s.properties[5].ownerId = 'p-1';

      s.properties[19].ownerId = 'p-2';
      s.properties[13].ownerId = 'p-2';
      s.properties[14].ownerId = 'p-2';
      s.properties[21].ownerId = 'p-2';

      s.properties[23].ownerId = 'p-3';
      s.properties[24].ownerId = 'p-3';
      s.properties[15].ownerId = 'p-3';

      s.scenarioTitle = '实战演练一：橙色垄断争夺战';
      s.scenarioGoal = '目标：用「玫瑰园广场」或现金谈判换回「枫叶商业街」，迅速铺满橙色 3 栋房击败两位 AI。';
      return s;
    },
  },
  {
    id: 'scenario-mortgage-comeback',
    title: '实战演练二：资金链危机与抵押翻盘',
    difficultyLabel: '风控训练 · AI Level 4',
    summary: '你刚踩中对手重租，只剩少量现金但手里有完整浅蓝组与数块闲置散地。合理抵押融资并反手建房逆转战局！',
    goal: '抵押闲置散地筹资，在浅蓝组迅速建起 3 栋房并守住安全现金垫，完成绝地翻盘。',
    createState: () => {
      const s = createGameState(
        [
          { name: '逆转大师（你）', isAI: false, aiDifficulty: 4, token: 'lighthouse', color: '#0f766e' },
          { name: '铁腕地主 AI', isAI: true, aiDifficulty: 4, token: 'car', color: '#c93838' },
        ],
        { startingCash: 1500, enableTrading: true, enableAuctions: true },
        createSeededRng(20262)
      );
      s.phase = 'turn_start';
      s.roundNumber = 10;
      s.players[0].cash = 140;
      s.players[1].cash = 680;

      // Player owns full lightblue + 3 spare unmortgaged properties
      s.properties[6].ownerId = 'p-1';
      s.properties[8].ownerId = 'p-1';
      s.properties[9].ownerId = 'p-1';
      s.properties[12].ownerId = 'p-1';
      s.properties[28].ownerId = 'p-1';
      s.properties[31].ownerId = 'p-1';

      // AI owns pink monopoly with 1 house each
      s.properties[11].ownerId = 'p-2';
      s.properties[13].ownerId = 'p-2';
      s.properties[14].ownerId = 'p-2';
      s.properties[11].buildings = 1;
      s.properties[13].buildings = 1;
      s.properties[14].buildings = 1;
      s.bankHouses -= 3;

      s.scenarioTitle = '实战演练二：资金链危机与抵押翻盘';
      s.scenarioGoal = '目标：果断抵押闲置散地（电力/自来水/翡翠林荫道）换取 $300，立刻拉满浅蓝组房屋反制对手！';
      return s;
    },
  },
  {
    id: 'scenario-housing-shortage',
    title: '实战演练三：房屋库存封锁术',
    difficultyLabel: '专家训练 · AI Level 5',
    summary: '银行房屋库存仅剩 10 栋！你握有棕色组与浅蓝组，专家 AI 刚凑齐深蓝金融中心正准备大举盖房。抢先榨干银行房屋！',
    goal: '利用低廉建房费迅速买空银行剩余房屋并停在 4 房不升酒店，彻底锁死深蓝组！',
    createState: () => {
      const s = createGameState(
        [
          { name: '策略宗师（你）', isAI: false, aiDifficulty: 5, token: 'airplane', color: '#7c3aed' },
          { name: '金融大鳄 AI', isAI: true, aiDifficulty: 5, token: 'crown', color: '#d48806' },
        ],
        { startingCash: 1500, enableBuildingInventory: true },
        createSeededRng(20263)
      );
      s.phase = 'turn_start';
      s.roundNumber = 14;
      s.players[0].cash = 720;
      s.players[1].cash = 1100;

      // Player owns brown & lightblue with 2 houses each (10 houses used), plus another group already built elsewhere
      s.properties[1].ownerId = 'p-1';
      s.properties[3].ownerId = 'p-1';
      s.properties[6].ownerId = 'p-1';
      s.properties[8].ownerId = 'p-1';
      s.properties[9].ownerId = 'p-1';
      s.properties[1].buildings = 2;
      s.properties[3].buildings = 2;
      s.properties[6].buildings = 2;
      s.properties[8].buildings = 2;
      s.properties[9].buildings = 2;

      // AI owns red (12 houses) + darkblue (0 houses yet)
      s.properties[21].ownerId = 'p-2';
      s.properties[23].ownerId = 'p-2';
      s.properties[24].ownerId = 'p-2';
      s.properties[21].buildings = 4;
      s.properties[23].buildings = 4;
      s.properties[24].buildings = 4;
      s.properties[37].ownerId = 'p-2';
      s.properties[39].ownerId = 'p-2';

      s.bankHouses = 10;

      s.scenarioTitle = '实战演练三：房屋库存封锁术';
      s.scenarioGoal = '目标：每栋仅需 $50！本回合直接用 $500 买光银行最后 10 栋房屋（全部停在 4 房），让金融中心无房可盖！';
      return s;
    },
  },
];
