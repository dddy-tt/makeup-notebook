export const config = { maxDuration: 60 };

const maxBodyBytes = 4 * 1024 * 1024;

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.status(405).json({ error: "method_not_allowed" });
    return;
  }

  try {
    const input = readInput(request.body);
    const result = await analyzePhoto(input);
    response.status(result.status).json(result.body);
  } catch (error) {
    console.error("Analysis request failed:", error.message);
    response.status(500).json({ error: "server_error" });
  }
}

function readInput(body) {
  const input = typeof body === "string" ? JSON.parse(body) : body;
  if (!input || Buffer.byteLength(JSON.stringify(input), "utf8") > maxBodyBytes) {
    throw new Error("request_too_large");
  }
  return input;
}

export async function analyzePhoto(input) {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  const baseUrl = normalizeBaseUrl(process.env.DASHSCOPE_BASE_URL || "");
  const model = process.env.DASHSCOPE_MODEL || "qwen3.6-plus";

  if (!apiKey || !baseUrl) {
    return { status: 503, body: { error: "ai_not_configured" } };
  }
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(input.photoDataUrl || "")) {
    return { status: 400, body: { error: "invalid_photo" } };
  }
  if (!Array.isArray(input.tutorials) || input.tutorials.length === 0) {
    return { status: 400, body: { error: "invalid_tutorials" } };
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
              { type: "text", text: JSON.stringify({ user_preferences: input.preferences, tutorial_catalog: tutorials }) }
            ]
          }
        ]
      })
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      console.error("Vision upstream timed out after 45 seconds");
      return { status: 504, body: { error: "vision_timeout" } };
    }
    throw error;
  }

  if (!upstream.ok) {
    const providerCode = readProviderCode(await upstream.text());
    console.error(`Vision upstream failed: HTTP ${upstream.status}${providerCode ? ` (${providerCode})` : ""}`);
    return { status: 502, body: { error: "vision_provider_error", status: upstream.status, providerCode } };
  }

  const payload = await upstream.json();
  const content = payload?.choices?.[0]?.message?.content;
  return { status: 200, body: { strategy: normalizeStrategy(parseJsonContent(content), tutorials) } };
}

function normalizeBaseUrl(value) {
  let normalized = String(value).trim().replace(/\/$/, "").replace(/\/chat\/completions$/i, "");
  if (!/^https?:\/\//i.test(normalized)) normalized = `https://${normalized}`;
  if (!/\/compatible-mode\/v1$/i.test(normalized)) normalized = `${normalized}/compatible-mode/v1`;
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
  return `你是“妆面研究所”的化妆学习策略助手。只根据照片中可见的、与化妆练习相关的视觉信息和用户偏好给建议。不要评价颜值；不要识别身份、年龄、民族、健康或医学肤质；不要把脸型、肤色季型等主观结论说成事实；不要推荐医美、治疗或高风险操作。建议必须具体到可练习的底妆、眉眼、修容、腮红、唇妆步骤，并使用“照片中可见”“可以尝试”“请你在镜子前确认”这类不确定表达。若用户偏好中有 available_tools，只优先建议其中已有工具；缺工具时给出可跳过或低门槛替代，不要诱导购买。只输出 JSON，不要 Markdown，严格使用以下格式：
{
  "label": "不超过 8 字的练习主题",
  "headline": "不超过 24 字的妆容方案名",
  "summary": "80 到 160 字的具体建议",
  "notes": ["3 条，每条不超过 28 字，包含步骤或注意点"],
  "tutorial_ids": ["从教程目录中选 1 到 3 个 id，按学习顺序排序"],
  "search_queries": [{"platform": "bilibili|douyin|xiaohongshu", "query": "8 到 24 字的中文化妆教程检索词"}],
  "confidence_note": "不超过 40 字的照片局限或用户确认提醒"
}。search_queries 必须刚好给出哔哩哔哩、抖音、小红书各 1 条；检索词只包含妆容风格、场合、步骤、难度或时长，不能含任何人的外貌、性别、年龄、身份、健康或医学结论。`;
}

function parseJsonContent(content) {
  const text = Array.isArray(content) ? content.map((part) => part.text || "").join("") : String(content || "");
  return JSON.parse(text.replace(/^```json\s*/i, "").replace(/\s*```$/i, "").trim());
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
