import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const BASE_URL = "https://dashscope.aliyuncs.com/api/v1";
const DEFAULT_MODEL = process.env.WAN_MODEL || "wan2.7-t2v-2026-04-25";

type StartPayload = {
  prompt?: string;
  negativePrompt?: string;
  resolution?: "720P" | "1080P";
  ratio?: "16:9" | "9:16" | "1:1";
  duration?: number;
};

function friendlyError(status: number, body: string): string {
  let hint = "";
  if (status === 401 || status === 403) {
    hint = "(API Key 无效或权限不够。在 .env.local 设置 DASHSCOPE_API_KEY,重启 dev server)";
  } else if (status === 429) {
    hint = "(超出配额或触发限流。免费额度用完后需要充值,或稍后重试)";
  } else if (status === 400) {
    hint = "(参数错误,常见原因:模型 ID 不存在 / prompt 触发安全策略)";
  }
  return `DashScope ${status}: ${body.slice(0, 300)} ${hint}`;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "服务端未配置 DASHSCOPE_API_KEY,在 .env.local 添加后重启 dev server" },
      { status: 500 },
    );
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

  const resolution = body.resolution === "1080P" ? "1080P" : "720P";
  const ratio = ["16:9", "9:16", "1:1"].includes(body.ratio ?? "")
    ? body.ratio!
    : "16:9";
  const duration = Math.max(2, Math.min(15, Number(body.duration) || 5));

  try {
    const resp = await fetch(`${BASE_URL}/services/aigc/video-generation/video-synthesis`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "X-DashScope-Async": "enable",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        input: {
          prompt,
          ...(body.negativePrompt ? { negative_prompt: body.negativePrompt } : {}),
        },
        parameters: { resolution, ratio, duration },
      }),
    });

    const text = await resp.text();
    if (!resp.ok) {
      console.error("[api/wan-video] start error:", resp.status, text);
      return NextResponse.json({ error: friendlyError(resp.status, text) }, { status: resp.status });
    }

    const data = JSON.parse(text) as {
      output?: { task_id?: string; task_status?: string };
      request_id?: string;
    };
    if (!data.output?.task_id) {
      return NextResponse.json({ error: `响应缺少 task_id:${text}` }, { status: 502 });
    }
    return NextResponse.json({
      taskId: data.output.task_id,
      status: data.output.task_status ?? "PENDING",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[api/wan-video] network error:", msg);
    return NextResponse.json({ error: `网络异常:${msg}` }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "服务端未配置 DASHSCOPE_API_KEY" }, { status: 500 });
  }
  const taskId = new URL(req.url).searchParams.get("id");
  if (!taskId) {
    return NextResponse.json({ error: "缺少 id" }, { status: 400 });
  }

  try {
    const resp = await fetch(`${BASE_URL}/tasks/${encodeURIComponent(taskId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const text = await resp.text();
    if (!resp.ok) {
      return NextResponse.json({ error: friendlyError(resp.status, text) }, { status: resp.status });
    }
    const data = JSON.parse(text) as {
      output?: {
        task_status?: string;
        video_url?: string;
        message?: string;
        code?: string;
      };
    };
    const status = data.output?.task_status ?? "UNKNOWN";

    if (status === "SUCCEEDED") {
      const videoUrl = data.output?.video_url;
      if (!videoUrl) {
        return NextResponse.json({ status, error: "任务成功但缺少 video_url" }, { status: 502 });
      }
      // 给前端返回我们自己的代理 URL,绕过 OSS 的 CORS / 防盗链;同时 OSS URL 24h 失效,不暴露给浏览器
      return NextResponse.json({
        status,
        videoUrl: `/api/wan-video/download?url=${encodeURIComponent(videoUrl)}`,
      });
    }
    if (status === "FAILED" || status === "UNKNOWN") {
      return NextResponse.json({
        status,
        error: data.output?.message || data.output?.code || "任务失败",
      });
    }
    // PENDING / RUNNING
    return NextResponse.json({ status });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `查询失败:${msg}` }, { status: 500 });
  }
}
