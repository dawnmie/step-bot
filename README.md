# Step Bot

Step Bot 是一个简单、中文优先的聊天助手。它只是 Omnara 的一层薄外壳：对话、工具、云电脑和小助手都跑在 [Omnara](https://app.omnara.com) 上，这个网站自己没有后端。

密钥由你自己提供，只保存在这台浏览器的 `localStorage` 里，不会写进仓库，也不会发给我们自己的服务器。

## 本地运行

需要 Node.js 22 或更新版本。

```bash
npm install
npm run dev
```

浏览器打开终端里打印的本地地址（开发服务端口是 `47321`）。没有密钥时只能停在入口页。贴上有效的个人令牌之后，可以开始对话、看流式回复、继续追问、请小助手，并在时间线里看到搜索和云电脑的活动。

```bash
npm test
npm run lint
npm run build
```

## 怎么拿到 Omnara 个人令牌

1. 打开 [https://app.omnara.com](https://app.omnara.com) 并登录。
2. 点侧边栏**底部**的账号菜单。
3. 选择 **Personal tokens**。
4. 点 **New token**。令牌只显示一次，请立刻复制。

个人令牌通常以 `omnara_pat_v1_` 开头。第一次登录 Omnara 时，会准备好默认模型 `omnara-openrouter`（例如 `anthropic/claude-fable-5.2`）和云电脑池 `default-pool`。Step Bot 的助手配置使用这两项，并打开网页搜索、打开网页、向你提问，以及小助手。

## 架构

`src/omnara/` 是可以复用的 Omnara 客户端层，没有 React。以后的手机或桌面外壳可以继续用这一层，自己保管密钥，并直接请求 `https://api.omnara.com/v1`。

界面在 `src/components/`。它只负责中文聊天、密钥入口、小助手和需要你点头或回答的卡片。

## CORS

托管 API `https://api.omnara.com` 对浏览器预检（`OPTIONS`）返回 `401`，响应里没有 `Access-Control-Allow-Origin`。浏览器不能直接调用它。这和官方说明一致：浏览器应用需要经过自己的后端。

因此浏览器不能直接调用托管 API。开发服务和生产演示服务都把同源的 `/omnara-api` 转发到 `https://api.omnara.com/v1`。密钥由浏览器附在请求上，代理只转发给 Omnara，不写入日志，也不会放进仓库。

## 演示服务

给手机或其他设备用时，先构建再启动这个小服务。它提供页面，并代理 `/omnara-api`：

```bash
npm install
npm run demo
```

默认监听 `8787` 端口。已经构建过可以直接 `npm start`。设置 `PORT` 可以换端口。这是临时演示，不是正式上线。

## Vercel Hobby 预览

不要设置 `VITE_OMNARA_BASE_URL`。生产构建只产出静态页面，并请求同源的 `/omnara-api/...`。`vercel.json` 用外部重写把这个路径转到 `https://api.omnara.com/v1/...`，浏览器仍停在预览域名上，因此不会向 Omnara 发 CORS 预检。Vite 的 `dist` 不会编译 `api/` 目录，Hobby 预览不要依赖那个函数。`api/omnara/[...path].js` 和 `server/omnara-proxy.mjs` 只给本地演示服务使用。密钥仍由用户在页面里粘贴，不会写进仓库。

构建命令是 `npm run build`，输出目录是 `dist`。除 `/omnara-api` 以外的未知路径会回到 `index.html`。事件流在 Vercel 上可能被缓冲；打开的对话仍会轮询已保存的事件。这是预览，不是正式上线。

```bash
npm install
npm run build
```

官方包 `@omnara/sdk/browser`（0.1.54）导出的是 Omnara 控制台自己的 Cookie / 登录辅助函数，并不导出 `createOmnaraClient`。文档里的客户端、`bearerToken`、`sdk.*` 和 `openAgentEventStream` 在 `@omnara/sdk`。这一入口基于 `fetch`，可以在浏览器里打包；本应用通过上面的本地代理使用它。

如果某个外壳没有 CORS 限制，可以设置：

```bash
VITE_OMNARA_BASE_URL=https://api.omnara.com/v1
```

## English

Step Bot is a Chinese-first chat shell over Omnara. The agent loop, tools, machines, and subagents stay on Omnara. This repo is frontend only.

```bash
npm install
npm run dev
```

Create a personal token at [https://app.omnara.com](https://app.omnara.com): account menu at the bottom of the sidebar → Personal tokens → New token. Paste it into the app. It stays in `localStorage` and is never committed.

The hosted API does not allow browser CORS. `npm run dev` and `npm run demo` both proxy `/omnara-api` to `https://api.omnara.com/v1`. The proxy forwards the bearer token and does not log it.

```bash
npm install
npm run demo
```

`npm run demo` builds the site and serves it on port 8787. This is a temporary demo, not a production launch.

For a Vercel Hobby file preview, leave `VITE_OMNARA_BASE_URL` unset. `npm run build` emits only the static client in `dist`. `vercel.json` rewrites `/omnara-api/...` to `https://api.omnara.com/v1/...`, so the browser stays on the preview host and does not send a CORS preflight to Omnara. The `api/` function is not part of that static build; `api/omnara/[...path].js` and `server/omnara-proxy.mjs` are for the local demo server. Other unknown paths fall back to `index.html`. The event stream may be buffered; an open chat still polls saved events. This is a preview, not a production launch.
