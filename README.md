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

## 大图欣赏与光线追踪

[打开大图欣赏](https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/?v=7&view=1#frame=speedmax) · [直接开启光线追踪](https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/?v=7&view=1&rt=1#frame=speedmax)

在配车室或风洞点「欣赏」，当前整车会按实际轮廓居中放大。点右下方的眼睛图标隐藏工具栏，按 H 也可以切换。竖屏手机点「转屏」让车身沿屏幕长边展开。拖动旋转、滚轮或双指缩放，点缩放百分比复位。右上角的下载按钮可保存不带工具栏的 PNG。

在欣赏窗口点「光线追踪」，或在配车室的「画质」菜单中直接进入。静止时逐步累积采样，切换角度、缩放或自动旋转时显示实时预览。需要完整光追图时，请等到显示「光追完成」再保存。更高的采样数需要更多渲染时间。

光追使用 WebGL 2 着色器和 [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) 构建的空间索引。主光线与当前整车的三角面及地面相交，阴影射线检测面积光源的遮挡，反射射线计算一次粗糙镜面反射。环境光来自程序化摄影棚。设备需要支持 4096 像素纹理，具体速度取决于显卡和分辨率。配车室和动态风洞保留实时渲染。

## 风洞测试与画质

从首页点[风洞测试](https://micro-xbox.github.io/bicycle-showroom/exhibits/speedmax/?v=7&wind=1#frame=speedmax)，或配完车后切到顶部的「风洞测试」。风速范围为 0–100 km/h，偏航角为 ±30°。正侧、斜侧、迎风和俯视可随时切换。点击暂停可定格流线，风速调至零时气流停止。系统开启「减少动态效果」时默认暂停。

「记录面积基准」保存当前的整车迎风投影面积。保持相同偏航角，换车架或返回配车室调整轮组，再查看面积变化。分享链接包含配车和风洞参数，基准只在本次页面中保留。

- 投影面积来自当前可见车模沿来风方向的正交投影，重叠区域只计一次。结果不含骑手，与画质和观察视角无关。
- 动压 q = ½ρv²，ρ 取 1.225 kg/m³，v 为相对风速（m/s）。沿来风方向的阻力 F = q × Cd × 投影面积，气流功率 P = Fv。Cd 为手动假设值，默认 1.00。气流功率不代表骑行功率。
- 彩色流线根据车架和轮组几何进行示意，速度按比例缩放。此功能未进行 CFD 求解或实测，不能用来判断真实车型的气动性能。

顶部「画质」适用于所有模式，选择会保留在当前浏览器。

| 画质 | 实时预览 | 开启光追后的每像素采样数 |
| --- | --- | --- |
| 高 | 抗锯齿、实时阴影、环境光 | 8 |
| 更高（默认） | 提高采样和阴影精度，增加柔和的地面倒影 | 16 |
| 最高 | 更密的流线、高清平面反射和随距离变化的模糊 | 32 |

拖动视角时暂时降低渲染负载，松手后恢复所选画质。设备性能和缓冲区尺寸会限制实际分辨率。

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

测试包括真实 GLB 上的车架、传动、制动、轮组和轮胎切换，106 档框高，联名材质恢复，颜色和分享链接的编码，投影面积、动压与阻力估算，流线几何与画质切换，透视取景与光追材质数据。第三方许可随查看器保留。
