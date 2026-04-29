import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { ProxyAgent, setGlobalDispatcher } from "undici";

export const runtime = "nodejs";
export const maxDuration = 60;

const DEFAULT_MODEL = process.env.VEO_MODEL || "veo-3.0-fast-generate-001";
const ALLOWED_MODELS = new Set([
  "veo-3.0-generate-001",
  "veo-3.0-fast-generate-001",
  "veo-2.0-generate-001",
]);

let proxyConfigured = false;
function configureProxyOnce() {
  if (proxyConfigured) return;
  proxyConfigured = true;
  const proxyUrl =
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy;
  if (proxyUrl) {
    try {
      setGlobalDispatcher(new ProxyAgent(proxyUrl));
      console.log(`[api/video] 使用代理: ${proxyUrl}`);
    } catch (e) {
      console.warn("[api/video] 配置代理失败:", e);
    }
  }
}

function friendlyError(err: unknown): { msg: string; status: number } {
  const base = err instanceof Error ? err.message : String(err);
  const cause = (err as { cause?: unknown })?.cause;
  const causeMsg =
    cause instanceof Error ? `${cause.name}: ${cause.message}` : cause ? String(cause) : "";
  const full = causeMsg ? `${base} · ${causeMsg}` : base;

  let hint = "";
  let status = 500;
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN/i.test(full)) {
    hint = "(网络无法访问 Google API。在 .env.local 设 HTTPS_PROXY)";
  } else if (/RESOURCE_EXHAUSTED|quota|429/i.test(full)) {
    hint = "(配额不足。Veo 在免费层额度极少,需要绑定计费账号)";
    status = 429;
  } else if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(full)) {
    hint = "(Key 无效或没开通 Veo。确认 Generative Language API 已启用,部分 Key 需要绑定计费才能调 Veo)";
    status = 403;
  } else if (/NOT_FOUND|is not found for API version/i.test(full)) {
    hint = "(模型 ID 不存在或在你区域不可用。试试 .env.local 里设 VEO_MODEL=veo-2.0-generate-001)";
    status = 404;
  }
  return { msg: `${full}${hint ? " " + hint : ""}`, status };
}

type StartPayload = {
  prompt?: string;
  model?: string;
  aspectRatio?: "16:9" | "9:16";
  durationSeconds?: number;
  negativePrompt?: string;
};

export async function POST(req: NextRequest) {
  configureProxyOnce();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "服务端未配置 GEMINI_API_KEY" }, { status: 500 });
  }

  let body: StartPayload;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const prompt = body.prompt?.trim();
  if (!prompt) {
    return NextResponse.json({ error: "缺少 prompt" }, { status: 400 });
  }

  const model = body.model && ALLOWED_MODELS.has(body.model) ? body.model : DEFAULT_MODEL;
  const aspectRatio = body.aspectRatio === "9:16" ? "9:16" : "16:9";
  const durationSeconds = Math.max(4, Math.min(8, Number(body.durationSeconds) || 8));
  const personGeneration = model.startsWith("veo-3") ? "allow_all" : "allow_adult";

  try {
    const ai = new GoogleGenAI({ apiKey });
    const operation = await ai.models.generateVideos({
      model,
      prompt,
      config: {
        numberOfVideos: 1,
        aspectRatio,
        durationSeconds,
        personGeneration,
        ...(body.negativePrompt ? { negativePrompt: body.negativePrompt } : {}),
      },
    });
    return NextResponse.json({
      operationName: operation.name,
      done: operation.done ?? false,
    });
  } catch (err) {
    const { msg, status } = friendlyError(err);
    console.error("[api/video] start error:", msg);
    return NextResponse.json({ error: `启动视频生成失败:${msg}` }, { status });
  }
}

export async function GET(req: NextRequest) {
  configureProxyOnce();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "服务端未配置 GEMINI_API_KEY" }, { status: 500 });
  }

  const name = new URL(req.url).searchParams.get("name");
  if (!name) {
    return NextResponse.json({ error: "缺少 name" }, { status: 400 });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    // operation 对象只需要 name 就能查询
    const op = await ai.operations.getVideosOperation({
      operation: { name } as Parameters<typeof ai.operations.getVideosOperation>[0]["operation"],
    });

    if (!op.done) {
      return NextResponse.json({ done: false });
    }
    if (op.error) {
      return NextResponse.json(
        { done: true, error: `生成失败:${JSON.stringify(op.error)}` },
        { status: 502 },
      );
    }
    const generated = op.response?.generatedVideos ?? [];
    if (generated.length === 0) {
      const reasons = op.response?.raiMediaFilteredReasons?.join("; ") ?? "";
      return NextResponse.json(
        { done: true, error: `没有视频输出(可能被安全策略拦截)${reasons ? ":" + reasons : ""}` },
        { status: 502 },
      );
    }
    const uri = generated[0].video?.uri;
    if (!uri) {
      return NextResponse.json({ done: true, error: "返回的视频缺少 uri" }, { status: 502 });
    }
    return NextResponse.json({
      done: true,
      // 不直接返回 google 的 uri(需要 key),让前端走我们的下载代理
      videoUrl: `/api/video/download?name=${encodeURIComponent(name)}`,
    });
  } catch (err) {
    const { msg, status } = friendlyError(err);
    console.error("[api/video] poll error:", msg);
    return NextResponse.json({ error: `查询状态失败:${msg}` }, { status });
  }
}
