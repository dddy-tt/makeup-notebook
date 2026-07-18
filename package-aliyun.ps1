$packageRoot = $PSScriptRoot
$archivePath = Join-Path $packageRoot "aliyun-fc-package.zip"
$items = @(
  "index.html",
  "styles.css",
  "camera.css",
  "ai.css",
  "client.js",
  "content-library.seed.json",
  "aliyun-handler.mjs",
  "api",
  "package.json"
) | ForEach-Object { Join-Path $packageRoot $_ }

foreach ($item in $items) {
  if (-not (Test-Path -LiteralPath $item)) {
    throw "缺少阿里云部署文件：$item"
  }
}

Compress-Archive -LiteralPath $items -DestinationPath $archivePath -Force
Write-Output "已生成：$archivePath"
