# DEL Admin Center（前端）

DEL 管理员后台的前端页面，用于查看和管理 FAY 司机档案、入职审核、档案匹配、登录排查、银行信息和操作日志。

- **线上地址**：<https://del-express.github.io/del-admin-center/>
- **后端源码（私有仓库）**：[del-express/del-admin-backend](https://github.com/del-express/del-admin-backend)（Cloudflare Worker 网关 + KV 缓存、Google Apps Script 数据层、架构文档和单元测试）

## 技术结构（零构建）

纯静态页面，使用原生 HTML / CSS / JavaScript，**没有构建步骤，也不需要安装依赖**：

| 文件 | 作用 |
|---|---|
| `index.html` | 页面骨架（登录页 + 后台布局） |
| `app.js` | 全部页面逻辑：登录、导航、列表、司机详情抽屉、写操作 |
| `i18n.js` | 中文 / English 文案 |
| `styles.css` | 样式，桌面优先，兼容平板和手机 |
| `config.js` | 只放公开配置：接口地址 `API_BASE` 和环境标签 `ENV_LABEL`，不含任何密码或密钥 |
| `assets/` | 公司 Logo 等静态资源 |
| `.nojekyll` | 让 GitHub Pages 原样发布静态文件 |

本地预览：在仓库目录运行 `python3 -m http.server 8080`，浏览器打开 <http://localhost:8080/>。本机地址（localhost）已被后端 CORS 白名单允许。

## 部署方式

推送到 `main` 分支后，GitHub Pages 会自动发布（来源：`main` 分支根目录），通常半分钟左右生效，然后强制刷新页面即可看到更新。

## 接口与登录

- 前端只通过 `Authorization: Bearer <token>` 调用 `config.js` 中 `API_BASE` 指向的 Cloudflare Worker（`/api/admin/*`），不直连 Google，也不保存任何密钥。
- 登录方式：管理员名称 + 管理员密码。登录令牌只保存在浏览器 `sessionStorage`，关闭标签页后失效；操作日志记录管理员名称。
- Google Sheets 是唯一权威数据源，所有读写都经 Worker 和 Apps Script 完成。

## `ENV_LABEL` 的作用

`config.js` 中 `ENV_LABEL: 'prod'` 表示生产环境，`'test'` 表示测试环境。生产环境下前端会：

- 显示「生产环境 · 实时数据 / PROD」标签，而不是测试横幅；
- **隐藏 Weekly 排班模块**（导航、统计卡片、筛选、导出列和详情中的 Weekly 内容），等司机端短信登录上线后再启用；
- **首页（运营概览）隐藏 Profile Issues 卡片**，并隐藏仅因「未认领」产生的登录异常行；认领状态只在司机 Profile 详情和档案匹配页展示；
- **入职审核页**把 `Active` 司机（以及已提交入职资料的司机）显示为「已通过」，并提供「待审核 / 已通过 / 全部」切换；
- 点击司机时**立即打开可编辑的 Overview 抽屉**（先用列表数据即时渲染，再在后台加载完整详情），可直接修改手机号、状态等信息。

## 安全规则

- 本仓库是**公开仓库**：绝不提交任何密钥、密码、口令、令牌或验证码。
- 绝不提交真实司机姓名、手机号、邮箱、银行账号或工资数据。
- `ui-reference.html` 和截图只用于视觉参考，已在 `.gitignore` 中排除，不要提交。
- 测试不要向生产 Google Sheets 写入测试数据。
