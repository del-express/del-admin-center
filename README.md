# DEL Admin Center

DEL 管理员后台独立前端（生产版 v1.0.0），连接生产 Worker `del-admin-center-prod`（`https://del-admin-center-prod.caker218.workers.dev`），不含任何密钥或真实司机数据。

- 纯静态页面：`index.html`、`styles.css`、`app.js`、`i18n.js`、`config.js`，托管于 GitHub Pages。
- `config.js` 只放公开的接口地址，不含任何密码或密钥。
- 登录：管理员名称 + 生产管理员密码。登录令牌只保存在 `sessionStorage`，操作日志记录管理员名称。
- 支持中文 / English 切换，桌面优先，兼容平板和手机。
- `ui-reference.html` 只是视觉参考，已在 `.gitignore` 中排除，不要提交。
