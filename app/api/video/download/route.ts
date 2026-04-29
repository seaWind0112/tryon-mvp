import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { ProxyAgent, setGlobalDispatcher } from "undici";

export const runtime = "nodejs";
export const maxDuration = 60;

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
    } catch (e) {
      console.warn("[api/video/download] 配置代理失败:", e);
    }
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
    const op = await ai.operations.getVideosOperation({
      operation: { name } as Parameters<typeof ai.operations.getVideosOperation>[0]["operation"],
    });
    if (!op.done) {
      return NextResponse.json({ error: "视频还没生成完" }, { status: 425 });
    }
    const uri = op.response?.generatedVideos?.[0]?.video?.uri;
    if (!uri) {
      return NextResponse.json({ error: "没找到视频 uri" }, { status: 502 });
    }

    // Gemini Files API 下载需要带 API key,通过 header 而不是 query 来传以避免被日志记录
    const upstream = await fetch(uri, {
      headers: { "x-goog-api-key": apiKey },
    });
    if (!upstream.ok) {
      const text = await upstream.text().catch(() => "");
      return NextResponse.json(
        { error: `下载视频失败:${upstream.status} ${text.slice(0, 200)}` },
        { status: 502 },
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "video/mp4";
    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[api/video/download] error:", msg);
    return NextResponse.json({ error: `下载失败:${msg}` }, { status: 500 });
  }
}
