// 从 raw/ 组合素材按 iconRect 裁切全部拍品图标，输出优化 WebP 到 assets/icons/。
// raw/ 保持为只读证据源；浏览器运行时只加载本脚本生成的小图，不再请求整张素材。

import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { ITEMS } from "../data/items.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "assets", "icons");

await rm(OUT_DIR, { recursive: true, force: true });
await mkdir(OUT_DIR, { recursive: true });

let totalBytes = 0;
await Promise.all(ITEMS.map(async (item) => {
  const { x, y, width, height } = item.iconRect;
  const info = await sharp(path.join(ROOT, "raw", item.source))
    .extract({ left: x, top: y, width, height })
    .webp({ quality: 90 })
    .toFile(path.join(OUT_DIR, `${item.id}.webp`));
  totalBytes += info.size;
}));

console.log(`已生成 ${ITEMS.length} 个图标到 assets/icons/，总计 ${(totalBytes / 1024).toFixed(1)} KiB`);
