# 拍品数据

`items.mjs` 是从 `raw/` 视觉转录得到的结构化数据源。

## 口径

- 一个 PNG 是同一稀有度、同一占格尺寸下的一组候选拍品，不是一件拍品。
- PNG 文件名中的 `宽x高` 会继承到图中的每一件拍品。
- `-p1` / `-p2` 只表示同类素材分页，不改变物品属性。
- `price` 保存截图中显示的原始整数，不再使用 playground 早期的模拟价格区间。
- `cardRect`、`iconRect`、`barRect` 都是相对于原 PNG 的像素坐标，可回看卡片、裁切图标或复核金额。
- `npm run icons`（`scripts/build-icons.mjs`）按 `iconRect` 把每件拍品裁成 `assets/icons/<id>.webp`；界面只加载这些压缩后的小图，`raw/` 仅作证据源保留。
- `transcription: visual-verified` 表示名称和金额直接从原图确认；`reference-completed` 表示原图中文字被截断，名称通过公开图鉴补全。

注意：素材中的实测价格并不形成严格互斥区间，例如蓝色「仿制仪式权杖」为 `2,446`，金色最低价也与紫色区间重叠。数据层保留截图原值，不按稀有度人为修正；后续概率模型需要把“稀有度趋势”和“单件精确价格”分开处理。

## 单件记录示例

```js
{
  id: "彩-3x1-02",
  name: "试作型双联装457mm主炮MkA",
  price: 540336,
  rarity: "彩",
  width: 3,
  height: 1,
  source: "彩-3x1.png",
  iconRect: { x: 341, y: 19, width: 72, height: 72 }
}
```

使用时直接导入：

```js
import { ITEMS, BUNDLES, DATASET_STATS } from "./data/items.mjs";
```

也可以从项目根目录运行只读报告：

```powershell
npm run catalog -- --summary
npm run catalog -- --json
```
