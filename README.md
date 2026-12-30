# bicycle-showroom

[进入自行车展厅](https://speedmax-cfr-3d.fuzzyvine32769.chatgpt.site/)

![Canyon Speedmax CFR Di2](assets/speedmax.webp)

首台展车为 Canyon Speedmax CFR Di2。支持旋转缩放、四种涂装、车架单独展示和传动特写。三维模型按公开几何参数与产品图近似重建，用于视觉展示。

## 本地浏览

在仓库根目录运行 `python3 -m http.server 3000`，访问 http://localhost:3000/ 。也可以单独下载 `exhibits/speedmax/index.html` 离线浏览。

## 添加展车

在 `exhibits/` 下新建车型目录，放入独立查看器。在 `assets/` 下添加对应预览图，然后在首页加入展车入口。本站无需构建，GitHub Pages 使用 main 分支根目录。

查看器内嵌 Three.js 和模型数据，第三方许可随页面保留。本站为独立展示作品，与品牌官方无隶属关系。
