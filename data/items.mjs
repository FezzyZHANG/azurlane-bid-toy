// 人工视觉转录自 raw/，布局坐标由每张卡片的价格条位置校准。
// 所有坐标均为原 PNG 的像素坐标，便于无损裁切图标和回看原始证据。

function defineBundle({ source, rarity, width, height, variant = null, imageSize, bars, items }) {
  if (bars.length !== items.length) throw new Error(`${source}: 卡片坐标数与物品数不一致`);
  const [imageWidth, imageHeight] = imageSize;
  return Object.freeze({ source, rarity, width, height, variant, imageWidth, imageHeight, bars, items });
}

export const BUNDLES = Object.freeze([
  defineBundle({
    source: "白-1x1.png", rarity: "白", width: 1, height: 1, imageSize: [971, 234],
    bars: [[110,72,193,22],[427,72,193,22],[745,72,192,22],[110,181,193,21]],
    items: [["打印机墨盒",9053],["空白笔记本",7279],["六角螺母",3844],["医用硫酸",1814]],
  }),
  defineBundle({
    source: "白-1x2.png", rarity: "白", width: 1, height: 2, imageSize: [656, 121],
    bars: [[110,68,193,22],[427,68,193,22]],
    items: [["基础深弹投射器",7982],["灭火器",1420]],
  }),
  defineBundle({
    source: "白-2x1.png", rarity: "白", width: 2, height: 1, imageSize: [965, 123],
    bars: [[110,69,193,22],[427,69,193,22],[745,69,192,22]],
    items: [["海滩贝壳",8454],["空白纸张",6685],["铁锭",4507]],
  }),
  defineBundle({
    source: "白-2x2.png", rarity: "白", width: 2, height: 2, imageSize: [966, 120],
    bars: [[108,66,193,22],[425,66,193,22],[743,66,192,22]],
    items: [["电动扬弹机",12171],["迷彩涂装",6271],["液压舵机",3797]],
  }),
  defineBundle({
    source: "白-2x3.png", rarity: "白", width: 2, height: 3, imageSize: [656, 129],
    bars: [[108,71,193,22],[425,71,193,22]],
    items: [["小号",5567],["小提琴",3747]],
  }),
  defineBundle({
    source: "白-3x2.png", rarity: "白", width: 3, height: 2, imageSize: [350, 115],
    bars: [[123,66,193,22]],
    items: [["实用木料",2360]],
  }),

  defineBundle({
    source: "蓝-1x1.png", rarity: "蓝", width: 1, height: 1, imageSize: [976, 214],
    bars: [[119,66,193,22],[436,66,193,22],[754,66,192,22],[119,175,193,21]],
    items: [["防潮火药",24847],["限量版可乐",21495],["通常电子元件",11916],["通用部件",8661]],
  }),
  defineBundle({
    source: "蓝-1x2.png", rarity: "蓝", width: 1, height: 2, imageSize: [654, 121],
    bars: [[112,67,193,22],[429,67,193,22]],
    items: [["优质烹调油",34181],["优质钢材",30819]],
  }),
  defineBundle({
    source: "蓝-1x3.png", rarity: "蓝", width: 1, height: 3, imageSize: [345, 114],
    bars: [[116,65,193,22]],
    items: [["仿制仪式权杖",2446]],
  }),
  defineBundle({
    source: "蓝-2x1.png", rarity: "蓝", width: 2, height: 1, imageSize: [646, 118],
    bars: [[108,74,193,22],[425,74,193,22]],
    items: [["天然橡胶",28058],["优质皮革",12932]],
  }),
  defineBundle({
    source: "蓝-2x2.png", rarity: "蓝", width: 2, height: 2, imageSize: [653, 114],
    bars: [[108,68,193,22],[425,68,193,22]],
    items: [["陀螺仪",16164],["旧式重火炮",10078]],
  }),
  defineBundle({
    source: "蓝-2x3.png", rarity: "蓝", width: 2, height: 3, imageSize: [341, 121],
    bars: [[114,72,193,22]],
    items: [["12磅长管炮",11087]],
  }),
  defineBundle({
    source: "蓝-3x1.png", rarity: "蓝", width: 3, height: 1, imageSize: [336, 121],
    bars: [[110,66,193,22]],
    items: [["双联380mmSKC主炮",15862]],
  }),
  defineBundle({
    source: "蓝-3x2.png", rarity: "蓝", width: 3, height: 2, imageSize: [658, 118],
    bars: [[112,68,193,22],[429,68,193,22]],
    items: [["装饰画",28317],["木制桌椅",20376]],
  }),

  defineBundle({
    source: "紫-1x1.png", rarity: "紫", width: 1, height: 1, imageSize: [965, 120],
    bars: [[109,70,193,25],[426,70,193,25],[744,70,192,25]],
    items: [["工业级电子元件",98067],["十字胸针",61123],["高级燃油滤清器",36824]],
  }),
  defineBundle({
    source: "紫-1x2.png", rarity: "紫", width: 1, height: 2, imageSize: [356, 116],
    bars: [[123,68,193,25]],
    items: [["高压氧气瓶",73106]],
  }),
  defineBundle({
    source: "紫-1x3.png", rarity: "紫", width: 1, height: 3, imageSize: [976, 119],
    bars: [[113,68,193,25],[430,68,193,25],[748,68,192,25]],
    items: [["勇者之剑",110503],["优质铝合金板",67435],["航海望远镜",44974]],
  }),
  defineBundle({
    source: "紫-2x1.png", rarity: "紫", width: 2, height: 1, imageSize: [323, 121],
    bars: [[107,68,193,25]],
    items: [["维修工具",106949]],
  }),
  defineBundle({
    source: "紫-2x2.png", rarity: "紫", width: 2, height: 2, imageSize: [970, 122],
    bars: [[111,68,193,25],[428,68,193,25],[746,68,192,25]],
    items: [["航海日志",119697],["海图文件",69744],["改良锅炉",42261]],
  }),
  defineBundle({
    source: "紫-2x3.png", rarity: "紫", width: 2, height: 3, imageSize: [968, 122],
    bars: [[110,68,193,25],[427,68,193,25],[745,68,192,25]],
    items: [["帆索组件",92730],["狩猎长弓",71497],["双手大剑",47954]],
  }),
  defineBundle({
    source: "紫-3x1.png", rarity: "紫", width: 3, height: 1, imageSize: [978, 124],
    bars: [[119,70,193,25],[436,70,193,25],[754,70,192,25]],
    items: [["仪仗队指挥刀",96008],["双刃长剑",79737],["骑士长枪",36887]],
  }),
  defineBundle({
    source: "紫-3x2.png", rarity: "紫", width: 3, height: 2, imageSize: [971, 112],
    bars: [[112,69,193,25],[429,69,193,25],[747,69,192,25]],
    items: [["航空副油箱",131792],["火控雷达",109576],["链式装弹机",60614]],
  }),

  defineBundle({
    source: "金-1x1.png", rarity: "金", width: 1, height: 1, imageSize: [964, 208],
    bars: [[106,62,193,22],[423,62,193,22],[741,62,192,22],[106,171,193,21],[423,171,193,21]],
    items: [["小海狸中队徽章",226538],["珍珠之泪",183981],["啾绒玩偶",142861],["探险家眼镜",102347],["美梦睡帽",51756]],
  }),
  defineBundle({
    source: "金-1x2.png", rarity: "金", width: 1, height: 2, imageSize: [954, 205],
    bars: [[104,61,193,22],[421,61,193,22],[739,61,192,22],[104,170,193,21],[421,170,193,21]],
    items: [["高端定制鲜花束",220529],["游戏机套组",182546],["穿甲弹",124560],["仪式剑",85093],["超重弹",60018]],
  }),
  defineBundle({
    source: "金-1x3.png", rarity: "金", width: 1, height: 3, imageSize: [958, 216],
    bars: [[104,63,193,22],[421,63,193,22],[739,63,192,22],[104,172,193,21]],
    items: [["妖刀",221819],["爆裂法杖",175056],["骑士的誓约长剑",141764],["召唤法杖",70278]],
  }),
  defineBundle({
    source: "金-2x1.png", rarity: "金", width: 2, height: 1, imageSize: [964, 106],
    bars: [[102,62,193,22],[419,62,193,22],[737,62,192,22]],
    items: [["高强钛合金",247007],["超导铜",188499],["高性能对空雷达",138522]],
  }),
  defineBundle({
    source: "金-2x2.png", rarity: "金", width: 2, height: 2, imageSize: [954, 113],
    bars: [[102,69,193,22],[419,69,193,22],[737,69,192,22]],
    items: [["珍贵藏宝箱",225664],["高速速运无人机",153238],["高性能舵机",115115]],
  }),
  defineBundle({
    source: "金-2x3.png", rarity: "金", width: 2, height: 3, imageSize: [960, 115],
    bars: [[107,69,193,22],[424,69,193,22],[742,69,192,22]],
    items: [["勇者之盾",240927],["紫霞巨壶",136295],["冬日权杖剑",96819]],
  }),
  defineBundle({
    source: "金-3x1.png", rarity: "金", width: 3, height: 1, imageSize: [961, 122],
    bars: [[107,70,193,22],[424,70,193,22],[742,70,192,22]],
    items: [["冒险者之杖",281034],["机构权杖",198487],["雕花木刀",123460]],
  }),
  defineBundle({
    source: "金-3x2.png", rarity: "金", width: 3, height: 2, imageSize: [966, 212],
    bars: [[108,69,193,22],[425,69,193,22],[743,69,192,22],[108,178,193,21]],
    items: [["命运舵盘",302326],["液压弹射装置",224110],["VH钢装甲板",168340],["超重弹药箱",93012]],
  }),

  defineBundle({
    source: "彩-1x1-p1.png", rarity: "彩", width: 1, height: 1, variant: "p1", imageSize: [950, 217],
    bars: [[100,64,193,22],[417,64,193,22],[735,64,192,22],[100,173,193,21],[417,173,193,21],[735,173,192,21]],
    items: [["Z旗",2685114],["幽蓝矢车菊",1307336],["珍珠",886532],["炫彩游戏手柄",799999],["魔法☆面包",452757],["特殊装备规划书",364855]],
  }),
  defineBundle({
    source: "彩-1x1-p2.png", rarity: "彩", width: 1, height: 1, variant: "p2", imageSize: [641, 106],
    bars: [[105,66,193,22],[422,66,193,22]],
    items: [["特装型部件",283538],["全息投影面罩",195426]],
  }),
  defineBundle({
    source: "彩-1x2.png", rarity: "彩", width: 1, height: 2, imageSize: [339, 114],
    bars: [[109,68,193,22]],
    items: [["九三式纯氧鱼雷",878245]],
  }),
  defineBundle({
    source: "彩-1x3.png", rarity: "彩", width: 1, height: 3, imageSize: [340, 106],
    bars: [[110,64,193,22]],
    items: [["魔法扫帚",1561430]],
  }),
  defineBundle({
    source: "彩-2x1.png", rarity: "彩", width: 2, height: 1, imageSize: [979, 119],
    bars: [[112,67,193,22],[429,67,193,22],[747,67,192,22]],
    items: [["深空体重计",1635681],["高级定向蓝图",706471],["特殊实验计划",489972]],
  }),
  defineBundle({
    source: "彩-2x2-p1.png", rarity: "彩", width: 2, height: 2, variant: "p1", imageSize: [964, 218],
    bars: [[113,66,193,22],[430,66,193,22],[748,66,192,22],[113,175,193,21],[430,175,193,21],[748,175,192,21]],
    items: [["昏睡抱枕",2539483],["神秘魔法筒",1733281],["时空沙漏",1293299],["大师椅",1083805],["啾狱马桶",776546],["风滚草木雕",630423]],
  }),
  defineBundle({
    source: "彩-2x2-p2.png", rarity: "彩", width: 2, height: 2, variant: "p2", imageSize: [958, 102],
    bars: [[109,64,193,22],[426,64,193,22],[744,64,192,22]],
    items: [["魔豆之树",438654],["传说宝藏",284912],["啾啾石雕",202368]],
  }),
  defineBundle({
    source: "彩-2x3.png", rarity: "彩", width: 2, height: 3, imageSize: [953, 214],
    bars: [[113,66,193,22],[430,66,193,22],[748,66,192,22],[113,175,193,21],[430,175,193,21]],
    items: [["艺术石膏像",2557820],["胡桃夹子近卫兵",2394967],["谜之电话亭",1956574],["士兵啾雕塑",971708],["胡桃夹子火枪手",385956]],
  }),
  defineBundle({
    source: "彩-3x1.png", rarity: "彩", width: 3, height: 1, imageSize: [652, 118],
    bars: [[108,67,193,22],[425,67,193,22]],
    items: [
      ["极光之翼",1680426],
      ["试作型双联装457mm主炮MkA",540336,{ nameStatus: "reference-completed", sourceText: "试作型双联装457mm主…", referenceUrl: "https://wiki.biligame.com/blhx/%E8%AF%95%E4%BD%9C%E5%9E%8B%E5%8F%8C%E8%81%94%E8%A3%85457mm%E4%B8%BB%E7%82%AEMkA" }],
    ],
  }),
  defineBundle({
    source: "彩-3x2.png", rarity: "彩", width: 3, height: 2, imageSize: [958, 230],
    bars: [[104,76,193,22],[421,76,193,22],[739,76,192,22],[104,185,193,21],[421,185,193,21],[739,185,192,21]],
    items: [
      ["神殿画像",2999999],["高精度火控系统",1878833],["名画地毯",1080961],
      ["双联装138.6mm主炮Mle1934",713390,{ nameStatus: "reference-completed", sourceText: "双联装138.6mm主炮M…", referenceUrl: "https://wiki.biligame.com/blhx/%E5%8F%8C%E8%81%94%E8%A3%85138.6mm%E4%B8%BB%E7%82%AEMle1934" }],
      ["试做舰载型天雷",499425],["小海狸挂画",381262],
    ],
  }),
  defineBundle({
    source: "彩-3x3.png", rarity: "彩", width: 3, height: 3, imageSize: [956, 223],
    bars: [[108,68,193,22],[425,68,193,22],[743,68,192,22],[108,177,193,21],[425,177,193,21]],
    items: [["460mm三联装炮",3061687],["仰望星空派",1587435],["白色圆塔",1486670],["艺术展纪念品",992601],["沉思者雕塑",659511]],
  }),
]);

function rectFromBar(bundle, bar) {
  const [barX, barY, barWidth, barHeight] = bar;
  const iconX = Math.max(0, barX - 84);
  const iconY = Math.max(0, barY - 48);
  return {
    barRect: { x: barX, y: barY, width: barWidth, height: barHeight },
    cardRect: {
      x: Math.max(0, barX - 102),
      y: Math.max(0, barY - 58),
      width: Math.min(312, bundle.imageWidth - Math.max(0, barX - 102)),
      height: Math.min(barHeight + 70, bundle.imageHeight - Math.max(0, barY - 58)),
    },
    iconRect: {
      x: iconX,
      y: iconY,
      width: Math.min(72, bundle.imageWidth - iconX),
      height: Math.min(72, bundle.imageHeight - iconY),
    },
  };
}

export const ITEMS = Object.freeze(BUNDLES.flatMap((bundle) => bundle.items.map((definition, index) => {
  const [name, price, metadata = {}] = definition;
  const suffix = bundle.variant ? `-${bundle.variant}` : "";
  return Object.freeze({
    id: `${bundle.rarity}-${bundle.width}x${bundle.height}${suffix}-${String(index + 1).padStart(2, "0")}`,
    name,
    price,
    rarity: bundle.rarity,
    width: bundle.width,
    height: bundle.height,
    cells: bundle.width * bundle.height,
    source: bundle.source,
    sourceImage: { width: bundle.imageWidth, height: bundle.imageHeight },
    variant: bundle.variant,
    transcription: metadata.nameStatus || "visual-verified",
    sourceText: metadata.sourceText || name,
    referenceUrl: metadata.referenceUrl || null,
    ...rectFromBar(bundle, bundle.bars[index]),
  });
})));

export const DATASET_STATS = Object.freeze({
  bundleCount: BUNDLES.length,
  itemCount: ITEMS.length,
  totalCatalogValue: ITEMS.reduce((sum, item) => sum + item.price, 0),
  byRarity: Object.fromEntries(["白", "蓝", "紫", "金", "彩"].map((rarity) => {
    const items = ITEMS.filter((item) => item.rarity === rarity);
    return [rarity, {
      count: items.length,
      minPrice: Math.min(...items.map((item) => item.price)),
      maxPrice: Math.max(...items.map((item) => item.price)),
    }];
  })),
});
