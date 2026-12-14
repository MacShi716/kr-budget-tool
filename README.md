# 留学记账本（中韩多币种轻量记账与预算）

纯静态、免登录、无后端。数据 100% 存在浏览器 localStorage（键 `krb.data.v1`，主题 `krb.theme`，图表视图 `krb.chart`），不上传任何服务器。零外部请求（无 CDN、无网络字体）。

## v2：3D 立体月历地形
图表汇总里可在「2D 图表 / 3D 立体月历地形」间一键切换。3D 视图用 Three.js（已本地打包进 terrain.js，MIT 许可见 THREE-LICENSE.txt）程序化生成当月日历柱状建筑群：柱高=当天净支出，颜色=当天主要分类，超过日均预算的柱子带红色顶灯；支持 360° 旋转/缩放、悬停提示、点击看当天明细卡、全景/顶视/侧视镜头，并随昼夜、币种、月份和记账实时刷新。支持 prefers-reduced-motion；无 WebGL 时给出提示并可回到 2D。

## 使用
- 需要通过 http://localhost 或任意静态服务器打开（`python3 -m http.server`）。3D 视图会按需加载 ./terrain.js（约 500KB）。
- 汇率（1 CNY = 190 KRW，1 USD = 1400 KRW）只是「可编辑的参考默认值」，不是实时汇率。
- 预置的是「示例数据」（虚构），可一键清除/恢复。

## 文件
index.html / style.css / app.js / theme-init.js / terrain.js（由 src/terrain.src.js + vendor/three 经 esbuild 打包）
