# 留学记账本（中韩多币种轻量记账与预算）

纯静态、免登录、无后端。数据 100% 存在浏览器 localStorage（键 `krb.data.v1`，主题 `krb.theme`），不上传任何服务器。零外部请求（无 CDN、无网络字体）。

## 使用
- 需要通过 http://localhost 或任意静态服务器打开（`python3 -m http.server`），直接双击 index.html 也能用（全部是经典脚本）。
- 汇率（1 CNY = 190 KRW，1 USD = 1400 KRW）只是「可编辑的参考默认值」，不是实时汇率。
- 预置的是「示例数据」（虚构），可一键清除/恢复。

## 文件
index.html / style.css / app.js / theme-init.js
