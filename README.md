# 自行车展厅 · Bicycle Showroom

[展厅首页](https://micro-xbox.github.io/bicycle-showroom/) · [Speedmax 3D 配车](https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/) · [备用展厅](https://speedmax-cfr-3d.fuzzyvine32769.chatgpt.site/)

![Canyon Speedmax CFR](assets/speedmax.webp)

首台展车为 Canyon Speedmax CFR。拖动旋转，滚轮或双指缩放。可切换四款涂装、单独查看车架，或通过底部视角查看传动、刹车和前后胎。

## 配车

- **套件**支持 Shimano Claris、Sora、Tiagra、105 Di2、Ultegra Di2、Dura-Ace Di2，以及 SRAM Apex AXS、Rival AXS、Force AXS、RED AXS。选“整套”会一起切换传动和刹车。“仅传动”保留原有制动方案。
- **刹车**可单独选配。Claris 和 Sora 搭配通用机械碟刹概念件，其他方案展示液压制动。前后碟片直径固定为 160 和 140 mm。
- **轮组**有五种前后组合，包含 50、62、85 mm 辐条轮与封闭后轮。
- **轮胎**可分别指定前后胎，或选择“前后同款”。可选 Continental AERO 111、GP 5000 TT TR、GP 5000 S TR，Pirelli P ZERO Race TLR 和 Vittoria Corsa PRO。
- **保存和分享**使用浏览器本地存储。分享链接包含涂装和配件，打开链接会载入对应方案。点“配置清单”可复制文字。点“恢复原配”返回珠光白 Dura-Ace 方案。

独立三维外观展示。原车按公开几何信息和照片近似重建，配件为程序化示意，共用原车的把组、链路和部分结构。展示的速别按具体选定版本标注。未验证实车的制动、轮胎间隙、速别与变速把组兼容性，请勿作为装配或采购依据。

## 本地使用和维护

运行 `python3 -m http.server 3000` 后访问 http://localhost:3000/ 。单独下载 `exhibits/speedmax/index.html` 即可离线使用配车功能。交互渲染需要 WebGL 2，不支持时仍可编制清单。

使用 Node.js 22 或更新版本。修改 `src/` 下源码后运行以下命令。

```sh
npm ci
npm run build
npm test
```

构建脚本从现有 `exhibits/speedmax/index.html` 读取嵌入式 GLB 和静态预览，再嵌入更新的 Three.js 与选配代码。请保留该文件并提交重新构建后的版本。测试使用该文件内的实际 GLB，覆盖传动、制动、轮组、轮胎的切换、恢复和链接解析。GitHub Pages 使用 main 分支根目录。

新车请放在 `exhibits/<车型>/` 下，预览图放入 `assets/` 并在首页添加入口。第三方许可随查看器保留。本项目为独立展示作品，与品牌官方无隶属关系。
