# 晶予水晶手串定制

React 19 + TypeScript 的移动端 H5 与 PC 内容后台，使用 vinext/Vite 和 Cloudflare Workers。内容保存到 D1，上传图片保存到 R2。

## 本地运行

需要 Node.js >=22.13.0。

```bash
npm install
npm run dev
```

- H5：`http://localhost:3000/`
- PC 后台：`http://localhost:3000/admin`
- 本地数据库和图片存储由 Cloudflare Vite 插件模拟，保存在 `.wrangler/`。

## 配置 DeepSeek

1. 在 PC 后台打开「DS 模型配置」。
2. 填写 DeepSeek API Key、API 地址和账号可用的模型名称。
3. 调整温度、输出 Tokens 上限、超时和搭配指令；按需开启思考模式。
4. 点击「测试连接」，测试成功后开启「启用 AI 定制」并保存。
5. 在 H5 点击「开始定制」，选择偏好、风格、颜色、手围并提交。生成后可直接把方案带入 DIY 编辑。

默认地址为 `https://api.deepseek.com`，也接受其 `/v1` 路径；默认模型为 `deepseek-flash`，支持自行输入模型 ID。使用 [DeepSeek Chat Completions API](https://api-docs.deepseek.com/zh-cn/api/create-chat-completion/) 的 JSON 输出模式。模型名称与可用能力以账号和官方文档为准。

「测试连接」测试当前表单中的配置，可以在保存前检查。它会发起一次小额真实模型请求。密钥输入留空时保留已保存的密钥；勾选清除密钥后保存会删除密钥并关闭服务。

### 生成流程

H5 → POST `/api/ai/generate` → 读取服务端模型设置和商品库 → DeepSeek → 校验搭配结果 → H5 展示 → DIY 编辑。

- 模型只可选择当前商品库中的珠子、配件和线材，最多 20 颗珠子、12 件配件。
- 方案价格由服务端按商品库计算，不使用模型给出的价格。
- 手围和偏好随请求传递，生成方案中的手围会继续带入预览与结算。
- 支持等待、自动展示结果、错误重试、取消和重新生成；不会回退成固定的演示方案。
- 每个来源每分钟最多 5 次生成请求。使用 Cloudflare 的来源 IP；未提供该头时使用共享限额。
- 基于水晶审美和文化象征生成搭配，不保证医疗效果或运势。

### 密钥和后台权限

模型设置独立保存在 D1 的 `model_settings` 表，不放进公开的全站内容 JSON。后台读取仅返回是否已设置密钥，不返回明文；密钥只在服务端调用 DeepSeek 时使用，不写进前端代码、日志或源码。

新增模型管理接口要求托管平台注入的 `oai-authenticated-user-email` 身份；本地 localhost 允许预览编辑。生产环境可设置运行时 `ADMIN_EMAILS`（逗号分隔邮箱）限制模型配置编辑者。应同时使用托管平台的后台访问策略。浏览器写入/测试仅接受同源请求。

正式环境需要绑定 D1 `DB`。缺少数据库时模型配置会报错，不将密钥退回到不持久的进程内存。

## 数据与接口

- GET/PUT/DELETE `/api/content`：公开内容读取与后台编辑。
- POST `/api/upload`、GET `/api/media/...`：图片存储。
- GET/PUT `/api/admin/model`：受保护的模型配置；GET 不返回 API Key。
- POST `/api/admin/model/test`：受保护的连接测试。
- POST `/api/ai/generate`：H5 搭配方案生成。

D1 使用 `site_content`、`model_settings`、`ai_request_limits`、`orders` 表。迁移在 `drizzle/`；本地接口可按需创建新表，托管部署应应用迁移。`.openai/hosting.json` 保留逻辑绑定 `DB`、`MEDIA`。

## 验证

```bash
npm run typecheck
npm test
npm run build
```

测试覆盖身份校验、密钥不外泄、原密钥保留/清除、生成请求参数、商品 ID 与价格校验、配置关闭、上游错误、超时、限额及页面渲染。自动测试使用受控模型响应，不消耗真实 API 额度。真实联通性请在后台填入自己的 Key 后点击「测试连接」。

## 当前业务范围

已有首页、测评、模型生成、方案推荐、DIY、配件配置、成品预览和内容管理。订单创建与设计快照已落库 D1 `orders` 表（`POST /api/orders`，服务端解析价格），后台新增「订单管理」模块支持查看与状态流转（已提交→制作中→待发货→已发货→已完成/已取消）。微信支付、库存和物流仍为演示，未变为真实交易能力。

注：独立 Cloudflare Workers 部署没有托管平台注入的 `oai-authenticated-user-email` 身份头，改用**密码门**鉴权——`/admin` 未登录时显示密码登录页，`POST /api/admin/login` 校验 Worker secret `ADMIN_PASSWORD` 并下发 HMAC 签名的 `jy_admin` httpOnly Cookie（有效期 7 天），后台页面与接口据此放行；同时兼容 Cloudflare Access 注入的 `cf-access-authenticated-user-email`。修改密码：`npx wrangler secret put ADMIN_PASSWORD --config dist/server/wrangler.json`。订单亦可直接经 `wrangler d1 execute jingyu-db --remote --command "SELECT * FROM orders"` 查询。已部署至 `https://jingyu-crystal.jingyu-crystal.workers.dev`（`*.workers.dev` 在中国大陆被 GFW 屏蔽，需代理或自定义域名访问）。

`work/` 与 `outputs/` 包含素材处理脚本、截图和审查产物。商品与界面素材使用 PNG/JPG 位图，本次功能不生成 SVG 图片。

## H5 资源维护

执行 `npm run assets:optimize` 可从现有位图生成 WebP 展示资源和 `lib/asset-manifest.json`。常用品牌、功能、导航与状态图标以小位图直接随页面加载；珠子和配饰使用保留透明度的 384px 资源，其他图片按展示尺寸压缩。原文件不覆盖，自定义上传地址及保存的商品资料不修改。新增内置图片后重新运行此命令，再构建发布。

优化图片使用带内容摘要的文件名和长期缓存，图标不依赖额外的图片请求。`Asset` 统一处理尺寸、优先级与原图回退；俯拍预览在素材失败时提供重试。商品目录读取有 10 秒超时和重新加载入口，避免接口异常后按钮看似可点却没有响应。

资源回归覆盖位图解码、透明度与比例、文件存在性、预览下载体积以及自定义图片兼容。移动端另检查 320/375/390px、桌面预览、导航与故障重试。


## 水晶特色与俯拍展示

PC 后台「DIY 商品库」管理水晶特色档案，涵盖色泽、通透度、质感、适合风格、文化象征寓意及对应偏好。各珠子规格通过 `crystalId` 关联档案；未关联的商品仍可用于 DIY，但不参与 AI 推荐。默认补齐紫水晶、白水晶、黄水晶、粉水晶的档案。

模型接收当前目录和水晶档案，只返回有效商品 ID、数量顺序及每种入选 SKU 的理由。`POST /api/ai/generate` 保持原请求和 `{ plan }` 响应形式，新增 `beadDetails`、选中商品资料快照 `catalog` 及 `catalogVersion`。图片、规格与价格由服务端目录解析。编辑 AI 方案前会刷新目录并对比版本；目录变化时需重新生成。

珠子及配饰增加 `renderImage` 和 `renderSpec`，透明 PNG 用于俯拍，参数含毫米尺寸、环线占位长度、主体边界、连接点与基础朝向。默认素材清理版位于 `public/assets/render/`，主体边界记录在 `lib/render-assets.json`。旧内置图片会映射至清理版，自定义图片、价格和列表保留；原始素材不删除。

AI、DIY、成品与当前订单缩略图共用 `BraceletPreview`。珠子按尺寸分布，隔珠及穿线金属件进入环线，吊坠与延长链从连接点向外展开，包装另列。后台可按实测尺寸校准默认比例。

数据仍存入现有 `site_content` JSON，无新增数据库表。回归报告及素材处理记录见 `work/crystal-check/`。
