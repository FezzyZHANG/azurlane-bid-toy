import { BUNDLES, DATASET_STATS, ITEMS } from "../data/items.mjs";

const wantsJson = process.argv.includes("--json");
const wantsSummary = process.argv.includes("--summary");

if (wantsJson) {
  console.log(JSON.stringify({ stats: DATASET_STATS, bundles: BUNDLES, items: ITEMS }, null, 2));
} else if (wantsSummary) {
  console.table(Object.entries(DATASET_STATS.byRarity).map(([rarity, stats]) => ({
    稀有度: rarity,
    拍品数: stats.count,
    最低价: stats.minPrice,
    最高价: stats.maxPrice,
  })));
  console.log(`来源图片: ${DATASET_STATS.bundleCount}；独立拍品: ${DATASET_STATS.itemCount}；全图鉴总价: ${DATASET_STATS.totalCatalogValue.toLocaleString("zh-CN")}`);
} else {
  console.table(ITEMS.map((item) => ({
    ID: item.id,
    名称: item.name,
    稀有度: item.rarity,
    尺寸: `${item.width}x${item.height}`,
    价格: item.price,
    来源: item.source,
    图标坐标: `${item.iconRect.x},${item.iconRect.y},${item.iconRect.width},${item.iconRect.height}`,
  })));
  console.log(`共 ${DATASET_STATS.itemCount} 件拍品；使用 --summary 查看汇总，使用 --json 输出完整机器可读数据。`);
}
