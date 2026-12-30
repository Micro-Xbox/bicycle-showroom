# 自行车展厅 · Bicycle Showroom

[展厅首页](https://micro-xbox.github.io/bicycle-showroom/) · [继续配车](https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/) · [备用展厅](https://speedmax-cfr-3d.fuzzyvine32769.chatgpt.site/)

![Canyon Speedmax CFR](assets/speedmax.webp)

首页可切换四款车和两个展示角度。进入 3D 配车，拖动旋转，滚轮或双指缩放。点右上方的车架图标可隐藏配件，此时切换车型会保持车架视图，方便比较前叉、管型和后上叉。

| 进入配车室 | 车型定位 | M 码轴距 | 展示轮组（前 / 后） | 几何参考 |
| --- | --- | --- | --- | --- |
| [Speedmax CFR](https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/#frame=speedmax) | 铁人三项 | 1,013 mm | 85 mm / 封闭轮 | [Canyon 4525](https://www.canyon.com/en-us/road-bikes/triathlon-bikes/speedmax/cfr/speedmax-cfr-di2/4525.html) |
| [Aeroad CFR](https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/#frame=aeroad) | 气动竞赛 | 988 mm | 62 / 62 mm | [Canyon 4480](https://www.canyon.com/en-us/road-bikes/aero-bikes/aeroad/cfr/aeroad-cfr-di2/4480.html) |
| [Ultimate CFR](https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/#frame=ultimate) | 轻量爬坡 | 988 mm | 50 / 50 mm | [Canyon 3325](https://www.canyon.com/en-us/road-bikes/race-bikes/ultimate/cfr/ultimate-cfr-di2/3325.html) |
| [Endurace CFR](https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/#frame=endurace) | 长途耐力 | 990 mm | 62 / 85 mm | [Canyon 4434](https://www.canyon.com/en-gb/road-bikes/endurance-bikes/endurace/cfr/endurace-cfr-di2/4434.html) |

## 配车

- **车架**切换时会同步更换前叉、把组和座管，调整前轴、制动与传动位置，并保留已选套件、刹车、轮组、前后胎和涂装。点“恢复展示搭配”可重置当前车型。
- **套件**支持 Shimano Claris、Sora、Tiagra、105 Di2、Ultegra Di2、Dura-Ace Di2，以及 SRAM Apex AXS、Rival AXS、Force AXS、RED AXS。选“整套”会一起切换传动和刹车。“仅传动”保留原有制动方案。
- **刹车**可单独选配。Claris 和 Sora 搭配通用机械碟刹概念件，其他方案展示液压制动。前后碟片直径固定为 160 和 140 mm。
- **轮组**有五种前后组合，包含 50、62、85 mm 辐条轮与封闭后轮。
- **轮胎**可分别指定前后胎，或选择“前后同款”。可选 Continental AERO 111、GP 5000 TT TR、GP 5000 S TR，Pirelli P ZERO Race TLR 和 Vittoria Corsa PRO。
- **保存和分享**使用浏览器本地存储。分享链接包含车型、涂装和配件。旧的 Speedmax 链接仍能打开。点“配置清单”可复制文字。想接着编辑本机保存的方案，可在首页点“继续上次配车”。

独立三维外观展示。车架按公开几何信息和照片近似重建，轮组和配色为展厅自选搭配。不同方案共用部分传动结构、手变外形及碟片尺寸。展示的速别按具体选定版本标注。未验证实车的制动、轮胎间隙、速别与变速把组兼容性，请勿作为装配或采购依据。

## 本地使用和维护

运行 `python3 -m http.server 3000` 后访问 http://localhost:3000/ 。单独下载 `exhibits/speedmax/index.html` 即可离线使用配车功能。交互渲染需要 WebGL 2，不支持时仍可编制清单。

使用 Node.js 22 或更新版本。修改 `src/` 下源码后运行以下命令。

```sh
npm ci
npm run build
npm test
```

构建脚本从现有 `exhibits/speedmax/index.html` 读取嵌入式 GLB 和静态预览，从 `assets/` 读取三款公路车的静态预览图，再嵌入更新的 Three.js 与选配代码。请保留该文件并提交重新构建后的版本。测试使用该文件内的实际 GLB，覆盖车架、传动、制动、轮组、轮胎的切换、恢复和链接解析。GitHub Pages 使用 main 分支根目录。

四款车共用 `exhibits/speedmax/` 入口。车架几何在 `src/frames.js` 中定义，公路把组与座管分别在 `src/cockpit.js` 和 `src/saddle.js`。第三方许可随查看器保留。本项目为独立展示作品，与品牌官方无隶属关系。
