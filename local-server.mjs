import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 5173);
const apiKey = process.env.DASHSCOPE_API_KEY;
const baseUrl = normalizeBaseUrl(process.env.DASHSCOPE_BASE_URL || "");
const model = process.env.DASHSCOPE_MODEL || "qwen3.6-plus";
const maxBodyBytes = 10 * 1024 * 1024;
const publicFiles = new Set(["index.html", "styles.css", "camera.css", "ai.css", "client.js", "content-library.seed.json"]);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

const server = createServer(async (request, response) => {
  try {
    if (request.method === "POST" && request.url === "/api/analyze") {
      await handleAnalysis(request, response);
      return;
    }
    if (request.method === "GET") {
      await serveStatic(request, response);
      return;
    }
    sendJson(response, 405, { error: "method_not_allowed" });
  } catch (error) {
    console.error("Server request failed:", error.message);
    sendJson(response, 500, { error: "server_error" });
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`妆面研究所服务已启动：http://localhost:${port}`);
  console.log(apiKey && baseUrl ? `AI 模式已启用，模型：${model}` : "AI 模式未配置：网页仍可打开，但不会调用视觉模型。");
});

async function handleAnalysis(request, response) {
  if (!apiKey || !baseUrl) {
    sendJson(response, 503, { error: "ai_not_configured", message: "本机 AI 服务尚未配置。" });
    return;
  }

  const input = await readJsonBody(request);
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(input.photoDataUrl || "")) {
    sendJson(response, 400, { error: "invalid_photo" });
    return;
  }
  if (!Array.isArray(input.tutorials) || input.tutorials.length === 0) {
    sendJson(response, 400, { error: "invalid_tutorials" });
    return;
  }

  const tutorials = input.tutorials.slice(0, 80).map((item) => ({
    id: String(item.id || ""),
    title: String(item.title || "").slice(0, 120),
    tags: Array.isArray(item.tags) ? item.tags.slice(0, 8).map(String) : [],
    scenario: Array.isArray(item.scenario) ? item.scenario.slice(0, 5).map(String) : [],
    focus: Array.isArray(item.focus) ? item.focus.slice(0, 5).map(String) : [],
    platform: safeText(item.platform, "", 24),
    difficulty: safeText(item.difficulty, "", 24),
    durationMinutes: Math.max(0, Math.min(90, Number(item.durationMinutes) || 0))
  })).filter((item) => item.id && item.title);

  let upstream;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        model,
        stream: false,
        temperature: 0.35,
        max_tokens: 512,
        enable_thinking: false,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt() },
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: input.photoDataUrl } },
              {
                type: "text",
                text: JSON.stringify({
                  user_preferences: input.preferences,
                  tutorial_catalog: tutorials
                })
              }
            ]
          }
        ]
      })
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      console.error("Vision upstream timed out after 45 seconds");
      sendJson(response, 504, { error: "vision_timeout" });
      return;
    }
    throw error;
  }

  if (!upstream.ok) {
    const providerBody = await upstream.text();
    const providerCode = readProviderCode(providerBody);
    console.error(`Vision upstream failed: HTTP ${upstream.status}${providerCode ? ` (${providerCode})` : ""}`);
    sendJson(response, 502, {
      error: "vision_provider_error",
      status: upstream.status,
      providerCode
    });
    return;
  }

  const payload = await upstream.json();
  const content = payload?.choices?.[0]?.message?.content;
  const strategy = normalizeStrategy(parseJsonContent(content), tutorials);
  sendJson(response, 200, { strategy });
}

function normalizeBaseUrl(value) {
  let normalized = String(value)
    .trim()
    .replace(/\/$/, "")
    .replace(/\/chat\/completions$/i, "");
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }
  if (!/\/compatible-mode\/v1$/i.test(normalized)) {
    normalized = `${normalized}/compatible-mode/v1`;
  }
  return normalized;
}

function readProviderCode(body) {
  try {
    const parsed = JSON.parse(body);
    return safeText(parsed?.code || parsed?.error?.code || "", "", 80);
  } catch {
    return "";
  }
}

function systemPrompt() {
  return `你是“妆面研究所”的化妆学习策略助手。只根据照片中可见的、与化妆练习相关的视觉信息和用户偏好给建议。
不要评价颜值；不要识别身份、年龄、民族、健康或医学肤质；不要把脸型、肤色季型等主观结论说成事实；不要推荐医美、治疗或高风险操作。
建议必须具体到可练习的底妆、眉眼、修容、腮红、唇妆步骤，并使用“照片中可见”“可以尝试”“请你在镜子前确认”这类不确定表达。若用户偏好中有 available_tools，只优先建议其中已有工具；缺工具时给出可跳过或低门槛替代，不要诱导购买。
只输出 JSON，不要 Markdown，格式严格如下：
{
  "label": "不超过18字的练习主题",
  "headline": "不超过24字的妆容方案名",
  "summary": "80到160字的具体建议",
  "notes": ["3条，每条不超过28字，包含步骤或注意点"],
  "tutorial_ids": ["从教程目录中挑选3个id，按学习顺序排序"],
  "search_queries": [{"platform": "bilibili|douyin|xiaohongshu", "query": "8到24字的中文化妆教程检索词"}],
  "confidence_note": "不超过40字的照片局限或用户确认提醒"
}。search_queries 必须刚好给出哔哩哔哩、抖音、小红书各1条；检索词只包含妆容风格、场合、步骤、难度或时长，不能含任何人的外貌、性别、年龄、身份、健康或医学结论。`;
}

function parseJsonContent(content) {
  const text = Array.isArray(content) ? content.map((part) => part.text || "").join("") : String(content || "");
  const normalized = text.replace(/^```json\s*/i, "").replace(/\s*```$/i, "").trim();
  return JSON.parse(normalized);
}

function normalizeStrategy(raw, tutorials) {
  const allowedIds = new Set(tutorials.map((item) => item.id));
  const tutorialIds = Array.isArray(raw?.tutorial_ids) ? raw.tutorial_ids.map(String).filter((id) => allowedIds.has(id)).slice(0, 3) : [];
  const allowedPlatforms = new Set(["bilibili", "douyin", "xiaohongshu"]);
  const searchQueries = Array.isArray(raw?.search_queries) ? raw.search_queries.map((item) => ({
    platform: allowedPlatforms.has(String(item?.platform)) ? String(item.platform) : "",
    query: safeText(item?.query, "", 48)
  })).filter((item) => item.platform && item.query).slice(0, 3) : [];
  return {
    label: safeText(raw?.label, "从可见特征出发练习", 32),
    headline: safeText(raw?.headline, "你的个性化练习方案", 48),
    summary: safeText(raw?.summary, "请结合镜子和自然光确认效果，再从最容易练的一步开始。", 240),
    notes: Array.isArray(raw?.notes) ? raw.notes.map((item) => safeText(item, "", 64)).filter(Boolean).slice(0, 4) : [],
    tutorial_ids: tutorialIds,
    search_queries: searchQueries,
    confidence_note: safeText(raw?.confidence_note, "建议仅基于当前照片可见信息，请结合实际妆面确认。", 100)
  };
}

function safeText(value, fallback, limit) {
  const text = String(value || "").replace(/[<>]/g, "").trim();
  return text ? text.slice(0, limit) : fallback;
}

async function serveStatic(request, response) {
  const pathname = decodeURIComponent((request.url || "/").split("?")[0]);
  const requested = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  if (!publicFiles.has(requested)) {
    sendJson(response, 404, { error: "not_found" });
    return;
  }
  const filePath = path.join(rootDir, requested);
  try {
    const data = await readFile(filePath);
    response.writeHead(200, { "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream", "Cache-Control": "no-store" });
    response.end(data);
  } catch {
    sendJson(response, 404, { error: "not_found" });
  }
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (Buffer.byteLength(body, "utf8") > maxBodyBytes) {
        reject(new Error("request_too_large"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try { resolve(JSON.parse(body)); } catch { reject(new Error("invalid_json")); }
    });
    request.on("error", reject);
  });
}

function sendJson(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(data));
}
