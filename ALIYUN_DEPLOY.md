# 国内手机入口：阿里云函数计算部署

这套部署和 Vercel **并存**：不删除 `vercel.json`，也不改现有的 Vercel 链接。

阿里云函数计算（FC）负责同时提供网页静态文件和 `/api/analyze` AI 接口；你的电脑不需要一直开着。

## 部署前要知道

- 这是国内网络的测试/备用入口，适合先验证手机能否直开。
- FC 分配的 `*.fcapp.run` 默认公网域名只适合测试，不建议长期正式分享。
- 想长期稳定给国内用户使用，需要自己的域名，并完成 ICP 备案后绑定到 FC。这是国内公网托管的合规要求。
- AI Key 只作为函数环境变量上传，不会写进网页或 Git 文件。

## 第一次部署

### 方案 A：控制台上传（推荐，不需要创建 AccessKey）

1. 在项目目录打开 PowerShell，执行一次打包：

```powershell
npm run package:aliyun
```

会生成 `aliyun-fc-package.zip`。它不包含 `.env`、Vercel 配置或真实 Key。

2. 登录 [阿里云函数计算控制台](https://fcnext.console.aliyun.com/)，开通“函数计算 FC”，地域选 **华东 1（杭州）**；点击**创建函数**，选择 **事件函数**，运行时选 **Node.js 20**。

3. 基础配置填写：

| 项目 | 填写内容 |
|---|---|
| 函数名称 | `makeup-notebook-cn` |
| 代码上传方式 | 上传 ZIP 包 |
| ZIP 文件 | 项目目录下的 `aliyun-fc-package.zip` |
| 请求处理程序 | `aliyun-handler.handler` |
| 内存 | 512 MB |
| 超时时间 | 60 秒 |
| 公网访问 | 开启 |

4. 在函数的**环境变量**中添加三项。值与 Vercel 中当前正常工作的三项完全相同：

| Name | Value |
|---|---|
| `DASHSCOPE_API_KEY` | 你的百炼 API Key |
| `DASHSCOPE_BASE_URL` | 你的百炼 API Host 或基础地址 |
| `DASHSCOPE_MODEL` | `qwen3.6-plus` |

5. 在函数的**触发器**中新建 HTTP 触发器：鉴权选**匿名访问**，请求方法勾选 `GET`、`HEAD`、`POST`，开启公网访问。保存后复制生成的 HTTPS URL，用手机在**不开代理**的网络下打开测试。

### 方案 B：命令行部署

如果你习惯终端，可以用下面的方式。它同样不动 Vercel。

1. 登录 [阿里云函数计算控制台](https://fcnext.console.aliyun.com/)，按提示开通“函数计算 FC”。地域选 **华东 1（杭州）**。

2. 在本项目目录打开 **PowerShell**，一次性设置当前窗口使用的三个变量。把值替换为你本来给 Vercel 用的同一组值；不要带引号，也不要把 Key 发给任何人：

```powershell
$env:DASHSCOPE_API_KEY = "你的百炼 API Key"
$env:DASHSCOPE_BASE_URL = "你的百炼 API Host 或基础地址"
$env:DASHSCOPE_MODEL = "qwen3.6-plus"
```

3. 配置阿里云 Serverless Devs。下面命令会临时下载工具，第一次会要求登录阿里云并授权，不需要全局安装：

```powershell
npx @serverless-devs/s config add
```

4. 回到项目目录执行部署：

```powershell
npx @serverless-devs/s deploy -y
```

命令输出的 HTTP Trigger 公网 URL 就是阿里云测试链接。用手机 **不打开代理**、直接用浏览器访问它；相机功能需要在 HTTPS 页面中授权。

## 以后更新

仍然在已经设置好上述三个环境变量的 PowerShell 窗口中执行：

```powershell
npx @serverless-devs/s deploy -y
```

## 长期正式链接

在 FC 控制台为函数绑定自己的已备案域名，然后把域名 DNS 解析到控制台给出的记录。绑定后，发自己的域名给女朋友即可；Vercel 链接仍然保留作备用。
