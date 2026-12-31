# 自行车展厅 · Bicycle Showroom

[进入展厅](https://micro-xbox.github.io/bicycle-showroom/) · [继续上次配车](https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/) · [备用展厅](https://speedmax-cfr-3d.fuzzyvine32769.chatgpt.site/)

![Canyon Speedmax CFR 三维模型](assets/speedmax.jpg)

## 精选车型

在首页点「选车架」可按车型、用途或联名对象搜索。进入配车室，拖动旋转，滚轮或双指缩放。点右上方车架图标可切换裸车架视图。「车标特写」会把镜头移至下管。

| 分类 | 展车 |
| --- | --- |
| 铁三与计时 | [Speedmax CFR](https://micro-xbox.github.io/bicycle-showroom/#speedmax) · [Speedmax CF](https://micro-xbox.github.io/bicycle-showroom/#speedmax-cf) · [Speedmax CFR TT](https://micro-xbox.github.io/bicycle-showroom/#speedmax-cfr-tt) |
| 公路 | [Aeroad CFR](https://micro-xbox.github.io/bicycle-showroom/#aeroad) · [Ultimate CFR](https://micro-xbox.github.io/bicycle-showroom/#ultimate) · [Endurace CFR](https://micro-xbox.github.io/bicycle-showroom/#endurace) |
| 砾石与越野 | [Grail CFR](https://micro-xbox.github.io/bicycle-showroom/#grail) · [Grizl CF RIFT](https://micro-xbox.github.io/bicycle-showroom/#grizl-cf-rift) · [Inflite CFR](https://micro-xbox.github.io/bicycle-showroom/#inflite) |
| 山地 | [Grand Canyon AL](https://micro-xbox.github.io/bicycle-showroom/#grandcanyon) · [Lux World Cup CFR](https://micro-xbox.github.io/bicycle-showroom/#lux-world-cup-cfr) · [Sender CFR](https://micro-xbox.github.io/bicycle-showroom/#sender-cfr) |
| 城市与旅行 | [Roadlite CF](https://micro-xbox.github.io/bicycle-showroom/#roadlite) · [Citylite step-through](https://micro-xbox.github.io/bicycle-showroom/#citylite-step-through) · [Pathlite:ON SUV](https://micro-xbox.github.io/bicycle-showroom/#pathlite-on-suv) |

### 联名限定

四款特别涂装依据 Canyon 发布的实车照片绘制，图案、零件和色彩为近似展示。切换到联名款时自动载入专属涂装。想保留配件并重新使用专属涂装，可点「涂装 → 恢复联名涂装」。

| 车架 | 设计灵感 |
| --- | --- |
| [Speedmax CF SLX × Challenge Roth](https://micro-xbox.github.io/bicycle-showroom/#roth) | [Road to Roth 光束](https://media-centre.canyon.com/en-INT/257953-canyon-launches-new-speedmax-road-to-roth-edition-with-chance-to-enter-the-sold-out-challenge-roth-2026/) |
| [Aeroad CFR × Elena Salmistraro](https://micro-xbox.github.io/bicycle-showroom/#elena) | [MyCanyon Opus 指纹图案](https://media-centre.canyon.com/en-INT/247706-mathieu-van-der-poel-chooses-wild-aeroad-cfr-bike-for-tirreno-adriatico/) |
| [Grail CFR × Valtteri Bottas](https://micro-xbox.github.io/bicycle-showroom/#vb77) | [VB 77 镜面方格](https://media-centre.canyon.com/en-INT/252479-canyon-and-valtteri-bottas-partner-up-to-bring-disco-vibes-to-the-limited-edition-grail-cfr-vb-77/) |
| [Grail CFR × DT Swiss](https://micro-xbox.github.io/bicycle-showroom/#dtswiss) | [All-Terrain Racing 车队图案](https://media-centre.canyon.com/en-INT/260021-new-canyon-x-dt-swiss-all-terrain-racing-team-launched/) |

## 配车

- **车架**按官网几何参数建模。换车时会保留套件、刹车、轮组和轮胎。点「恢复展示搭配」仅重置当前车型。
- **涂装**可拖动彩色色带和明度、饱和度面板，或输入 HEX 色号。方向键可微调面板位置，按住 Shift 可加大调整幅度。
- **轮组**的前后框高都可在 15–120 mm 内按 1 mm 步进调整。支持前后联动、封闭后轮、快捷组合和独立数值输入。
- **传动**支持 Shimano Claris、Sora、Tiagra、105 Di2、Ultegra Di2、Dura-Ace Di2 和 SRAM Apex AXS、Rival AXS、Force AXS、RED AXS。支持整套更换和仅更换传动。
- **刹车**可独立更换，Claris、Sora 使用通用机械碟刹示意。展示碟片统一为前 160 mm 和后 140 mm。
- **轮胎**有九种外观，可分别选择前后胎。越野、砾石和山地选项带有立体胎块。
- **保存和分享**使用浏览器本地存储。分享链接含车架、配件、框高和颜色。旧版 Speedmax 链接仍可用。「配置清单」可复制文字。

本项目为独立外观展示，与品牌官方无隶属关系。车架尺寸与来源见 [车型数据](src/canyon.json)，Canyon 字标的矢量轮廓来源见 [wordmark.js](src/wordmark.js)。部分车架、把组和传动部件共用基础结构。部分尺寸依据照片估算，展示搭配未经实车安装、车胎间隙和制动兼容性验证，请勿作为装配或采购依据。

## 本地使用和维护

运行 `python3 -m http.server 3000` 后访问 http://localhost:3000/ 。单独下载 `exhibits/speedmax/index.html` 即可离线配车。交互渲染需要 WebGL 2，无法启用时仍可查看各车的展示图并编辑清单。

使用 Node.js 22.12 或更新版本。修改 `src/` 下源码后运行以下命令。

```sh
npm ci
npm run build
npm test
```

构建脚本从当前 `exhibits/speedmax/index.html` 读取原始 GLB，并嵌入预览图片和 Three.js。请保留该文件。发布前同时提交生成的 `gallery.js`、离线查看器和对应的预览图。GitHub Pages 使用 main 分支根目录。

测试包括真实 GLB 上的车架、传动、制动、轮组和轮胎切换，106 档框高，联名材质恢复，颜色和分享链接的编码。第三方许可随查看器保留。
