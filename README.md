# DEL Admin Center（测试环境）

DEL 管理员后台独立前端，Phase A / B / C。只连接测试 Worker `del-driver-center-test`，只使用虚构测试数据。

- 纯静态页面：`index.html`、`styles.css`、`app.js`、`i18n.js`、`config.js`，可直接放在 GitHub Pages。
- `config.js` 只放公开的接口地址，不含任何密码或密钥。
- 登录：管理员名称 + 共用测试密码。登录令牌只保存在 `sessionStorage`，操作日志记录管理员名称。
- 支持中文 / English 切换，桌面优先，兼容平板和手机。
- `ui-reference.html` 只是视觉参考，已在 `.gitignore` 中排除，不要提交。
