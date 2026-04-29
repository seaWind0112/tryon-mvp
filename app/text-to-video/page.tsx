"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MODELS = [
  { id: "veo-3.0-fast-generate-001", label: "Veo 3 Fast(便宜快速)" },
  { id: "veo-3.0-generate-001", label: "Veo 3(高质量)" },
  { id: "veo-2.0-generate-001", label: "Veo 2(老版本)" },
] as const;

const ASPECT_RATIOS = [
  { id: "16:9", label: "横屏 16:9" },
  { id: "9:16", label: "竖屏 9:16" },
] as const;

const PROMPT_EXAMPLES = [
  "一只柴犬戴着墨镜在沙滩上慢动作奔跑,海浪拍打,夕阳金色光线",
  "城市街头雨夜,霓虹灯倒映在湿漉漉的路面,镜头缓慢推进",
  "微距镜头:一滴水落入咖啡,溅起王冠状水花,极慢动作",
  "宇航员漂浮在空间站舷窗前,远处地球缓缓旋转,蓝色光晕",
  "樱花花瓣飘落在京都古寺的台阶上,镜头由下往上摇",
];

type Status =
  | { phase: "idle" }
  | { phase: "starting" }
  | { phase: "polling"; name: string; elapsed: number }
  | { phase: "ready"; videoUrl: string; name: string }
  | { phase: "error"; message: string };

export default function TextToVideoPage() {
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<(typeof MODELS)[number]["id"]>(
    "veo-3.0-fast-generate-001",
  );
  const [aspectRatio, setAspectRatio] = useState<
    (typeof ASPECT_RATIOS)[number]["id"]
  >("16:9");
  const [duration, setDuration] = useState(8);
  const [status, setStatus] = useState<Status>({ phase: "idle" });
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (status.phase !== "polling") return;
    cancelledRef.current = false;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      if (cancelledRef.current) return;
      try {
        const resp = await fetch(
          `/api/video?name=${encodeURIComponent(status.name)}`,
        );
        const data = await resp.json();
        if (!resp.ok) {
          setStatus({ phase: "error", message: data?.error ?? `查询失败:${resp.status}` });
          return;
        }
        if (data.done) {
          if (data.error) {
            setStatus({ phase: "error", message: data.error });
          } else {
            setStatus({ phase: "ready", videoUrl: data.videoUrl, name: status.name });
          }
          return;
        }
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setStatus({ phase: "polling", name: status.name, elapsed });
        timer = setTimeout(poll, 8000);
      } catch (e) {
        setStatus({
          phase: "error",
          message: e instanceof Error ? e.message : String(e),
        });
      }
    };

    timer = setTimeout(poll, 5000);
    return () => {
      cancelledRef.current = true;
      clearTimeout(timer);
    };
  }, [status]);

  const handleGenerate = useCallback(async () => {
    const text = prompt.trim();
    if (!text) {
      setStatus({ phase: "error", message: "请输入描述。" });
      return;
    }
    setStatus({ phase: "starting" });
    try {
      const resp = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: text,
          model,
          aspectRatio,
          durationSeconds: duration,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatus({ phase: "error", message: data?.error ?? `请求失败:${resp.status}` });
        return;
      }
      if (!data.operationName) {
        setStatus({ phase: "error", message: "服务端没返回 operationName" });
        return;
      }
      setStatus({ phase: "polling", name: data.operationName, elapsed: 0 });
    } catch (e) {
      setStatus({
        phase: "error",
        message: e instanceof Error ? e.message : String(e),
      });
    }
  }, [prompt, model, aspectRatio, duration]);

  const handleDownload = useCallback(async () => {
    if (status.phase !== "ready") return;
    try {
      const resp = await fetch(status.videoUrl);
      const blob = await resp.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `veo-${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (e) {
      setStatus({
        phase: "error",
        message: e instanceof Error ? e.message : String(e),
      });
    }
  }, [status]);

  const isBusy = status.phase === "starting" || status.phase === "polling";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:py-14">
      <header className="mb-10 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          文本生视频 <span className="text-neutral-400">·</span>{" "}
          <span className="bg-gradient-to-r from-cyan-500 to-blue-600 bg-clip-text text-transparent">
            Text to Video
          </span>
        </h1>
        <p className="mt-3 text-sm text-neutral-500 sm:text-base">
          输入描述,由 Google Veo 生成 4-8 秒的视频片段
        </p>
        <p className="mt-1 text-xs text-amber-600">
          ⚠️ Veo 在 Gemini API 免费层额度极少,通常需要绑定计费账号才能调用
        </p>
      </header>

      <section className="mb-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white">
            1
          </span>
          <h2 className="text-lg font-semibold">描述你想要的视频</h2>
        </div>

        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="例如:一只柴犬戴着墨镜在沙滩上慢动作奔跑,海浪拍打,夕阳金色光线"
          rows={4}
          className="w-full resize-none rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-3 text-sm focus:border-neutral-900 focus:bg-white focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap gap-2">
          <span className="text-xs text-neutral-400">试试:</span>
          {PROMPT_EXAMPLES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPrompt(p)}
              className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs text-neutral-600 transition hover:border-neutral-400 hover:bg-neutral-50"
            >
              {p}
            </button>
          ))}
        </div>
      </section>

      <section className="mb-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white">
            2
          </span>
          <h2 className="text-lg font-semibold">参数</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <div className="mb-2 text-sm font-medium text-neutral-700">模型</div>
            <div className="flex flex-col gap-2">
              {MODELS.map((m) => {
                const active = m.id === model;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModel(m.id)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                      active
                        ? "border-neutral-900 bg-neutral-900 text-white"
                        : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-sm font-medium text-neutral-700">画幅</div>
            <div className="flex flex-col gap-2">
              {ASPECT_RATIOS.map((a) => {
                const active = a.id === aspectRatio;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAspectRatio(a.id)}
                    className={`rounded-lg border px-3 py-2 text-xs transition ${
                      active
                        ? "border-neutral-900 bg-neutral-900 text-white"
                        : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400"
                    }`}
                  >
                    {a.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-sm font-medium text-neutral-700">
              时长:{duration} 秒
            </div>
            <input
              type="range"
              min={4}
              max={8}
              step={1}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full"
            />
            <div className="mt-1 flex justify-between text-[10px] text-neutral-400">
              <span>4s</span>
              <span>8s</span>
            </div>
          </div>
        </div>
      </section>

      <section className="mb-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white">
            3
          </span>
          <h2 className="text-lg font-semibold">生成</h2>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={isBusy}
          className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3.5 text-base font-semibold text-white shadow-md transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {status.phase === "starting"
            ? "提交中…"
            : status.phase === "polling"
              ? `生成中,已等待 ${status.elapsed}s(通常 60-180s)`
              : "🎬 生成视频"}
        </button>

        {status.phase === "polling" && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-700">
            正在排队渲染,Veo 视频通常需要 1-3 分钟。这个页面会自动轮询,关掉就中断了。
          </div>
        )}

        {status.phase === "error" && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {status.message}
          </div>
        )}

        {status.phase === "ready" && (
          <div className="mt-6">
            <div className="mb-3 text-sm font-medium text-neutral-700">
              ✅ 生成完成
            </div>
            <video
              src={status.videoUrl}
              controls
              autoPlay
              loop
              playsInline
              className="w-full rounded-xl border border-neutral-200 bg-black shadow-sm"
            />
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={handleDownload}
                className="flex-1 rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800"
              >
                ⬇ 下载视频(mp4)
              </button>
              <button
                type="button"
                onClick={handleGenerate}
                className="rounded-xl border border-neutral-300 px-4 py-2.5 text-sm text-neutral-700 transition hover:bg-neutral-100"
              >
                重新生成
              </button>
            </div>
          </div>
        )}
      </section>

      <footer className="py-6 text-center text-xs text-neutral-400">
        Powered by Google Veo · 视频在 Google 服务器保留 ~48 小时,生成后请尽快下载
      </footer>
    </main>
  );
}
