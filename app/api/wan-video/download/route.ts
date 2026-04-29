import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

// 只允许阿里云 OSS 域名,防止被当成 SSRF 跳板
const ALLOWED_HOST_SUFFIX = [
  ".aliyuncs.com",
  ".aliyun-inc.com",
  ".oss-cn-beijing.aliyuncs.com",
];

export async function GET(req: NextRequest) {
  const target = new URL(req.url).searchParams.get("url");
  if (!target) {
    return NextResponse.json({ error: "缺少 url" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return NextResponse.json({ error: "url 不是合法 URL" }, { status: 400 });
  }
  const host = parsed.hostname;
  if (!ALLOWED_HOST_SUFFIX.some((suffix) => host.endsWith(suffix))) {
    return NextResponse.json({ error: `域名不在白名单内:${host}` }, { status: 400 });
  }

  try {
    const upstream = await fetch(target);
    if (!upstream.ok) {
      const body = await upstream.text().catch(() => "");
      return NextResponse.json(
        { error: `OSS 返回 ${upstream.status}:${body.slice(0, 200)}` },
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
    return NextResponse.json({ error: `下载失败:${msg}` }, { status: 500 });
  }
}
