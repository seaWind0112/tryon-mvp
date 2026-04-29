import { NextRequest, NextResponse } from "next/server";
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
      console.log(`[api/t2i] 使用代理: ${proxyUrl}`);
    } catch (e) {
      console.warn("[api/t2i] 配置代理失败:", e);
    }
  }
}

const ALLOWED_MODELS = new Set(["flux", "turbo"]);

export async function GET(req: NextRequest) {
  configureProxyOnce();

  const { searchParams } = new URL(req.url);
  const prompt = (searchParams.get("prompt") ?? "").trim();
  if (!prompt) {
    return NextResponse.json({ error: "缺少 prompt" }, { status: 400 });
  }

  const width = Math.max(64, Math.min(2048, Number(searchParams.get("width")) || 1280));
  const height = Math.max(64, Math.min(2048, Number(searchParams.get("height")) || 1280));
  const seed = Number(searchParams.get("seed")) || Math.floor(Math.random() * 1_000_000);
  const modelRaw = searchParams.get("model") ?? "flux";
  const model = ALLOWED_MODELS.has(modelRaw) ? modelRaw : "flux";
  const enhance = searchParams.get("enhance") !== "false";

  const upstreamParams = new URLSearchParams({
    width: String(width),
    height: String(height),
    seed: String(seed),
    model,
    nologo: "true",
    nofeed: "true",
    referrer: "tryon-mvp",
  });
  if (enhance) upstreamParams.set("enhance", "true");
  const upstream = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${upstreamParams.toString()}`;

  try {
    const resp = await fetch(upstream, {
      headers: {
        "User-Agent": "tryon-mvp/0.1 (+https://github.com/)",
        Accept: "image/*",
        Referer: "https://pollinations.ai/",
      },
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => "");
      console.error(`[api/t2i] upstream ${resp.status}: ${text.slice(0, 200)}`);
      let hint = "";
      if (resp.status === 403) {
        hint = "(上游 403:可能是免费层限流或地域限制,稍后重试,或换 model=turbo)";
      } else if (resp.status === 429) {
        hint = "(上游 429:请求过于频繁,稍等几秒再试)";
      } else if (resp.status >= 500) {
        hint = "(上游服务异常,稍后重试)";
      }
      return NextResponse.json(
        { error: `Pollinations 返回 ${resp.status} ${hint}` },
        { status: 502 },
      );
    }

    const contentType = resp.headers.get("content-type") ?? "image/jpeg";
    const buf = await resp.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const cause = (err as { cause?: unknown })?.cause;
    const causeMsg =
      cause instanceof Error ? `${cause.name}: ${cause.message}` : cause ? String(cause) : "";
    const full = causeMsg ? `${msg} · ${causeMsg}` : msg;
    console.error("[api/t2i] error:", full);
    let hint = "";
    if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN/i.test(full)) {
      hint = "(网络无法访问 Pollinations。可在 .env.local 设 HTTPS_PROXY 走代理)";
    }
    return NextResponse.json({ error: `代理请求失败:${full} ${hint}` }, { status: 500 });
  }
}
