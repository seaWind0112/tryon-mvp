import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { ProxyAgent, setGlobalDispatcher } from "undici";
import { STYLE_PRESETS } from "@/lib/styles";

export const runtime = "nodejs";
export const maxDuration = 60;

// 模型 ID。2026 年起 preview 后缀的 ID 已下线,GA 版本叫 gemini-2.5-flash-image。
// 想换模型可以在 .env.local 里设 GEMINI_MODEL 覆盖。
const MODEL_ID = process.env.GEMINI_MODEL || "gemini-2.5-flash-image";

// 如果设置了 HTTPS_PROXY / HTTP_PROXY(比如在国内需要走本地代理访问 Google API),
// 让 Node 的 fetch 也走这个代理。只在模块首次加载时注册一次。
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
      console.log(`[api/generate] 使用代理: ${proxyUrl}`);
    } catch (e) {
      console.warn("[api/generate] 配置代理失败:", e);
    }
  }
}

type GeneratePayload = {
  imageBase64?: string;
  mimeType?: string;
  styleId?: string;
};

export async function POST(req: NextRequest) {
  configureProxyOnce();

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "服务端未配置 GEMINI_API_KEY" },
      { status: 500 },
    );
  }

  let body: GeneratePayload;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const { imageBase64, mimeType, styleId } = body;
  if (!imageBase64 || !mimeType || !styleId) {
    return NextResponse.json(
      { error: "缺少 imageBase64 / mimeType / styleId" },
      { status: 400 },
    );
  }

  const preset = STYLE_PRESETS.find((s) => s.id === styleId);
  if (!preset) {
    return NextResponse.json({ error: "未知的风格 id" }, { status: 400 });
  }

  // base64 safety: strip potential data URL prefix
  const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");

  try {
    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: preset.prompt,
            },
          ],
        },
      ],
    });

    const candidates = response.candidates ?? [];
    for (const candidate of candidates) {
      const parts = candidate.content?.parts ?? [];
      for (const part of parts) {
        const inline = (part as { inlineData?: { data?: string; mimeType?: string } })
          .inlineData;
        if (inline?.data) {
          return NextResponse.json({
            imageBase64: inline.data,
            mimeType: inline.mimeType ?? "image/png",
          });
        }
      }
    }

    // Pull out any text response (likely a safety block / refusal)
    const textParts: string[] = [];
    for (const candidate of candidates) {
      for (const part of candidate.content?.parts ?? []) {
        const t = (part as { text?: string }).text;
        if (t) textParts.push(t);
      }
    }
    return NextResponse.json(
      {
        error:
          textParts.join("\n") ||
          "模型没有返回图像,可能被安全策略拦截或输入不合适。",
      },
      { status: 502 },
    );
  } catch (err) {
    // 把 cause 里的细节也暴露出来,方便排错
    const base =
      err instanceof Error ? err.message : String(err);
    const cause = (err as { cause?: unknown })?.cause;
    const causeMsg =
      cause instanceof Error
        ? `${cause.name}: ${cause.message}`
        : cause
          ? String(cause)
          : "";
    const full = causeMsg ? `${base} · ${causeMsg}` : base;

    console.error("[api/generate] Gemini error:", full, err);

    // 友好提示
    let hint = "";
    if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|certificate/i.test(full)) {
      hint =
        "(网络无法访问 Google API。如果你在国内,需要在 .env.local 里设置 HTTPS_PROXY=http://127.0.0.1:端口,然后重启 npm run dev)";
    } else if (/RESOURCE_EXHAUSTED|quota|429|limit.*0/i.test(full)) {
      hint =
        "(配额不足:gemini-2.5-flash-image 是付费模型,免费 tier 几乎没有额度。需要到 Google Cloud Console 给这个项目绑定计费账号,或改用 Vertex AI / 中转 API。详见 README 或问我要方案)";
    } else if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(full)) {
      hint =
        "(Key 无效或权限不够。确认 .env.local 里的 GEMINI_API_KEY 填对了,并且该 Key 对应的项目开启了 Generative Language API)";
    } else if (/NOT_FOUND|is not found for API version/i.test(full)) {
      hint =
        "(模型 ID 不存在。可以在 .env.local 里设 GEMINI_MODEL 覆盖,试试 gemini-2.5-flash-image 或其他在你区域可用的版本)";
    }

    return NextResponse.json(
      { error: `调用 Gemini 失败:${full}${hint ? " " + hint : ""}` },
      { status: 500 },
    );
  }
}
