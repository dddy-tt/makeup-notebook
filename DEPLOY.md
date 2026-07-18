# 发给别人使用：一次性云端部署

本项目已准备为 Vercel 部署：网页和 AI 接口在同一个 HTTPS 地址下运行。部署完成后，自己的电脑和终端都不需要保持开启。

## 先说明安全边界

- 不要把百炼 API Key 写入 `index.html`、`client.js`、任何截图或聊天消息。
- Key 只填进 Vercel 项目的 **Environment Variables / Production**；浏览器和访问者都看不到它。
- 用户选择照片并点击生成后，浏览器会将压缩后的照片临时发送到云端函数，再转发给百炼；本项目不保存原图。

## 首次部署

在项目目录打开 CMD，逐行执行：

```cmd
npx vercel@latest login
npx vercel@latest
```

第一次会打开浏览器登录 Vercel；完成后回到 CMD。部署命令结束时会打印一个 `https://...vercel.app` 地址。打开该地址一次，确认项目已经创建。

接着在 Vercel 网站进入：项目 → Settings → Environment Variables，新增三项，环境选择 **Production**：

| Name | Value |
|---|---|
| `DASHSCOPE_API_KEY` | 你的百炼 API Key |
| `DASHSCOPE_BASE_URL` | 百炼 API Host（填域名或完整基础地址都可以） |
| `DASHSCOPE_MODEL` | `qwen3.6-plus` |

最后回到同一个 CMD：

```cmd
npx vercel@latest --prod
```

最后打印出的 `https://...vercel.app` 就是可直接发给其他人的正式链接。

## 更新网页

以后改完代码，在项目目录执行：

```cmd
npm run deploy
```

## 手机拍照

Vercel 链接自带 HTTPS，手机打开后可直接点击“直接拍照”并授权相机；电脑无需开机。
