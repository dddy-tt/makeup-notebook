# 妆面研究所 · Makeup Notebook

一个面向化妆新手的练妆网页：上传或拍摄照片，选择自己的练习目标与已知情况，获得一份可跟练的妆容建议、工具替代方案和原平台教程入口。

> 这是一个非商业学习原型。AI 建议用于化妆练习，不用于身份识别、颜值评分、医疗皮肤诊断或绝对脸型判断。

## 能做什么

- 从相册选择照片，或在 HTTPS 页面直接调用相机拍照
- 选择场合、练习重点、妆感、基础水平、练习时间和教程来源
- 自主填写眼部、戴眼镜、底妆困扰、轮廓练习目标，生成更具体的搜索词
- 根据已拥有的工具给出“直接使用”或“无需购买的替代做法”
- 使用兼容 OpenAI Chat Completions 的视觉模型生成本次练习建议
- 跳转哔哩哔哩、抖音、小红书搜索；小红书支持复制关键词到 App 搜索

## 快速体验（不需要 API Key）

直接双击 `index.html`，即可体验照片预览、选择偏好、本地规则建议和教程入口。

没有配置 AI 时，页面仍可使用本地规则生成基础练习单。

## 本地运行 AI（不需要 Vercel）

### 1. 准备

- 安装 Node.js 18 或更高版本
- 准备自己的视觉模型 API Key 和兼容接口地址

### 2. 在项目目录打开 PowerShell

将下面的内容替换成你自己的值。它们只存在于当前终端窗口，关闭窗口即失效。

```powershell
$env:DASHSCOPE_API_KEY = "你的 API Key"
$env:DASHSCOPE_BASE_URL = "你的兼容接口 Host 或基础地址"
$env:DASHSCOPE_MODEL = "qwen3.6-plus"
node local-server.mjs
```

浏览器打开：<http://localhost:5173>

如果 5173 端口被占用：

```powershell
$env:PORT = "5180"
node local-server.mjs
```

然后打开 <http://localhost:5180>。

## Fork 后部署到自己的 Vercel（推荐分享给朋友）

这条路径会创建**属于你自己的**网址、Vercel 项目和 AI 配置；不会使用原作者的 API Key 或 Vercel 项目。

### 1. Fork 仓库

在 GitHub 项目页点击右上角 **Fork**，把仓库复制到你的 GitHub 账号。

### 2. 导入 Vercel

1. 登录 [Vercel](https://vercel.com)，推荐使用 GitHub 登录。
2. 点击 **Add New → Project**。
3. 在 **Import Git Repository** 中选择你刚 Fork 的仓库。
4. 保持默认设置，点击 **Deploy**。

首次部署即使没有配置 AI 也能成功，AI 按钮会提示尚未配置。

### 3. 填写自己的环境变量

进入 Vercel 项目：**Settings → Environment Variables**，添加以下变量。

| Name | Value | 必填 |
| --- | --- | --- |
| `DASHSCOPE_API_KEY` | 你自己的 API Key | 是 |
| `DASHSCOPE_BASE_URL` | 你自己的兼容接口 Host 或基础地址 | 是 |
| `DASHSCOPE_MODEL` | 例如 `qwen3.6-plus` | 否 |

环境至少选择 **Production**。若希望 Preview 预览链接也可调用 AI，同时选择 **Preview**。

保存后到 **Deployments** 页面，对最新部署点击 **Redeploy**。Vercel 生成的 `https://xxx.vercel.app` 就是可以分享的链接。

### 4. 后续更新

你向 GitHub Fork 推送代码后，Vercel 会自动部署新版本。

## 安全与开源说明

### 哪些文件可以公开

- `api/analyze.js`：可以公开。它只读取服务器环境变量，不包含真实 Key。
- `vercel.json`：可以公开。它只是通用路由和构建配置。
- `.env.example`：可以公开。它只包含变量名和示例值。

### 哪些文件绝不能提交

- `.env` 和任何 `.env.*` 真正配置文件
- `.vercel/` 目录（含个人 Vercel 项目关联信息）
- 截图、终端历史、聊天记录中的真实 API Key

项目的 `.gitignore` 已忽略 `.env`、`.vercel` 和 `node_modules`。提交前仍建议执行：

```powershell
git status
```

确认列表里没有 `.env`、`.vercel` 或私密文件后再提交。

### 公开网站的额度风险

环境变量能保护 API Key，但不能阻止陌生人通过公开网站调用 AI、消耗额度。

- 仅自己和少数朋友使用：建议给网站增加访问码，并在模型平台设置额度上限和告警。
- 开源代码：建议让 Fork 用户配置自己的 Key。
- 面向陌生人公开：需要进一步增加持久化限流、人机验证或登录机制。

若真实 Key 曾出现在公开仓库、截图或聊天中，请立即去供应商后台吊销并重新生成。

## 项目结构

```text
index.html                 页面结构
client.js                  前端交互、练习路径、教程搜索
styles.css / camera.css    页面与相机样式
api/analyze.js             Vercel Serverless AI 代理
local-server.mjs           本地 AI 服务
content-library.seed.json  教程内容库
vercel.json                Vercel 路由配置
.env.example               环境变量模板（不含真实值）
```

## 隐私

仅在勾选同意并点击生成时，浏览器才会把当前照片临时发送到配置的 AI 接口。项目不在自身服务中保存原图；实际数据处理仍受你选择的模型供应商条款约束。

## License

本项目采用 [MIT License](LICENSE)。
