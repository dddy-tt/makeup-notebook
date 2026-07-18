import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzePhoto } from "./api/analyze.js";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const maxBodyBytes = 4 * 1024 * 1024;
const publicFiles = new Set([
  "index.html",
  "styles.css",
  "camera.css",
  "ai.css",
  "client.js",
  "content-library.seed.json"
]);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

// 阿里云函数计算 FC 3.0 的 HTTP 触发器会把请求转换为 event 对象。
// 这个入口与 Vercel 的 api/analyze.js 独立，避免影响现有 Vercel 部署。
export async function handler(event) {
  const method = String(event?.requestContext?.http?.method || "GET").toUpperCase();
  const pathname = decodeURIComponent(event?.rawPath || event?.requestContext?.http?.path || "/");

  try {
    if (pathname === "/api/analyze") {
      return await handleAnalysis(method, event);
    }
    if (method !== "GET" && method !== "HEAD") {
      return jsonResponse(405, { error: "method_not_allowed" });
    }
    return await serveStatic(pathname, method === "HEAD");
  } catch (error) {
    console.error("FC request failed:", error.message);
    return jsonResponse(500, { error: "server_error" });
  }
}

async function handleAnalysis(method, event) {
  if (method !== "POST") {
    return jsonResponse(405, { error: "method_not_allowed" });
  }

  const bodyText = event?.isBase64Encoded
    ? Buffer.from(String(event.body || ""), "base64").toString("utf8")
    : String(event?.body || "");
  if (Buffer.byteLength(bodyText, "utf8") > maxBodyBytes) {
    return jsonResponse(413, { error: "request_too_large" });
  }

  let input;
  try {
    input = JSON.parse(bodyText);
  } catch {
    return jsonResponse(400, { error: "invalid_json" });
  }

  const result = await analyzePhoto(input);
  return jsonResponse(result.status, result.body);
}

async function serveStatic(pathname, headOnly) {
  const requested = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  if (!publicFiles.has(requested)) {
    return jsonResponse(404, { error: "not_found" });
  }

  const filePath = path.join(rootDir, requested);
  const data = await readFile(filePath, "utf8");
  return {
    statusCode: 200,
    headers: {
      "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-store"
    },
    isBase64Encoded: false,
    body: headOnly ? "" : data
  };
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    },
    isBase64Encoded: false,
    body: JSON.stringify(body)
  };
}
