"use client";

import { useCallback, useMemo, useState } from "react";

const SIZE_PRESETS = [
  { id: "square", label: "方形 1:1", width: 1280, height: 1280 },
  { id: "portrait", label: "竖图 9:16", width: 896, height: 1600 },
  { id: "landscape", label: "横图 16:9", width: 1600, height: 896 },
] as const;

const MODEL_PRESETS = [
  { id: "flux", label: "Flux(高质量)" },
  { id: "turbo", label: "Turbo(快速)" },
] as const;

const QUALITY_SUFFIX =
  ", highly detailed, sharp focus, 8k, professional photography, masterpiece";

const PROMPT_GROUPS = [
  {
    label: "写实人像",
    items: [
      {
        label: "👤 咖啡店人像",
        prompt:
          "Portrait shot of a 25-year-old East Asian woman with long straight black hair and warm hazel eyes, gentle smile, wearing a crisp white oxford shirt and beige trench coat, sitting by a window in a minimalist Tokyo café, holding a ceramic latte cup, soft morning sunlight from the left, shallow depth of field, shot on 85mm f/1.4 lens, fashion editorial style, ultra-detailed skin texture",
      },
      {
        label: "👗 服装试穿",
        prompt:
          "Full body shot of a young Asian female model, neutral pose, hands relaxed at sides, wearing an oversized cream knit sweater and high-waist blue jeans, standing against a clean light grey studio backdrop, soft even studio lighting, fashion lookbook style, sharp focus, ultra-detailed fabric texture",
      },
      {
        label: "🎬 电影感人物",
        prompt:
          "Cinematic medium shot of a young man with messy dark hair, wearing a black leather jacket and white tee, standing in a rain-soaked Tokyo alley at night, neon signs reflecting on wet ground, moody rim lighting, film grain, anamorphic lens, shot on Arri Alexa, color graded teal and orange",
      },
      {
        label: "📸 街拍风格",
        prompt:
          "Street photography candid shot of a stylish woman walking on a Paris street, wearing a tailored beige coat and silk scarf, golden hour sunlight, blurred city background, shot on 35mm film, kodak portra 400, natural skin tones, analog photography",
      },
    ],
  },
  {
    label: "日系动画",
    items: [
      {
        label: "📓 校园日常",
        prompt:
          "Modern Japanese anime style, minimalist illustration, flat color, clean line art, a high school girl with shoulder-length black hair, white sailor uniform with navy collar, sitting at her desk by the window, afternoon sunlight, simple classroom background, slice of life, by Makoto Shinkai",
      },
      {
        label: "🌸 街角日常",
        prompt:
          "Minimalist anime illustration, flat color, clean line art, a young woman with short bob hair, wearing a beige trench coat, walking on a quiet Tokyo street, soft morning light, muted pastel palette, simple background, nostalgic mood, key visual quality",
      },
      {
        label: "☕ 咖啡店治愈",
        prompt:
          "Lofi anime style, flat color, a girl in oversized white sweater holding a coffee cup, sitting by a window in a small café, warm soft light, gentle shadows, simple background, chill atmosphere, pastel tones, slice of life",
      },
      {
        label: "✨ 新海诚风",
        prompt:
          "Makoto Shinkai style anime, cinematic key visual, clean lineart, vibrant blue sky with detailed clouds, a teenage girl standing on a rooftop, summer school uniform, wind blowing through hair, golden hour light, lens flare, ultra-detailed background, high quality anime illustration",
      },
      {
        label: "🍃 吉卜力风",
        prompt:
          "Studio Ghibli inspired anime style, soft hand-drawn illustration, a teenage boy with messy brown hair, gentle smile, wearing a beige knit cardigan, walking through a quiet countryside path, warm afternoon light, watercolor texture, peaceful atmosphere, gentle color palette",
      },
    ],
  },
  {
    label: "其他",
    items: [
      {
        label: "🌃 赛博朋克东京",
        prompt: "赛博朋克风格的东京夜景,霓虹灯,雨天,电影感",
      },
      {
        label: "🐕 皮克斯柴犬",
        prompt: "一只戴着墨镜的柴犬坐在沙滩躺椅上,皮克斯风格",
      },
      {
        label: "☕ 极简产品",
        prompt: "极简主义产品摄影,白色陶瓷咖啡杯,柔和光线",
      },
      {
        label: "🎋 水墨山水",
        prompt: "水墨画风格的山水,远山近竹,留白意境",
      },
      {
        label: "🚀 太空站",
        prompt: "未来感的太空站内部,宇航员在窗边看地球",
      },
    ],
  },
] as const;

type Generated = {
  url: string;
  prompt: string;
  width: number;
  height: number;
  seed: number;
};

export default function TextToImagePage() {
  const [prompt, setPrompt] = useState("");
  const [sizeId, setSizeId] = useState<(typeof SIZE_PRESETS)[number]["id"]>(
    "square",
  );
  const [modelId, setModelId] = useState<(typeof MODEL_PRESETS)[number]["id"]>(
    "flux",
  );
  const [enhance, setEnhance] = useState(true);
  const [qualityBoost, setQualityBoost] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Generated | null>(null);

  const size = useMemo(
    () => SIZE_PRESETS.find((s) => s.id === sizeId) ?? SIZE_PRESETS[0],
    [sizeId],
  );

  const buildUrl = useCallback(
    (text: string, seed: number) => {
      const finalPrompt = qualityBoost ? `${text.trim()}${QUALITY_SUFFIX}` : text.trim();
      const params = new URLSearchParams({
        prompt: finalPrompt,
        width: String(size.width),
        height: String(size.height),
        model: modelId,
        seed: String(seed),
        enhance: enhance ? "true" : "false",
      });
      return `/api/t2i?${params.toString()}`;
    },
    [size, modelId, enhance, qualityBoost],
  );

  const handleGenerate = useCallback(() => {
    const text = prompt.trim();
    if (!text) {
      setError("请输入描述。");
      return;
    }
    setError(null);
    setLoading(true);
    const seed = Math.floor(Math.random() * 1_000_000);
    const url = buildUrl(text, seed);
    setResult({
      url,
      prompt: text,
      width: size.width,
      height: size.height,
      seed,
    });
  }, [prompt, buildUrl, size]);

  const handleDownload = useCallback(async () => {
    if (!result) return;
    try {
      const resp = await fetch(result.url);
      const blob = await resp.blob();
      const ext = blob.type.includes("png")
        ? "png"
        : blob.type.includes("webp")
          ? "webp"
          : "jpg";
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `t2i-${result.seed}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [result]);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:py-14">
      <header className="mb-10 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          文本生图 <span className="text-neutral-400">·</span>{" "}
          <span className="bg-gradient-to-r from-indigo-500 to-purple-500 bg-clip-text text-transparent">
            Text to Image
          </span>
        </h1>
        <p className="mt-3 text-sm text-neutral-500 sm:text-base">
          输入一段描述,直接生成图片 · 由 Pollinations 提供(完全免费)
        </p>
      </header>

      <section className="mb-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white">
            1
          </span>
          <h2 className="text-lg font-semibold">描述你想要的画面</h2>
        </div>

        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="例如:赛博朋克风格的东京夜景,霓虹灯,雨天,电影感"
          rows={4}
          className="w-full resize-none rounded-xl border border-neutral-300 bg-neutral-50 px-4 py-3 text-sm focus:border-neutral-900 focus:bg-white focus:outline-none"
        />

        <div className="mt-4 space-y-3">
          {PROMPT_GROUPS.map((group) => (
            <div key={group.label} className="flex flex-wrap items-center gap-2">
              <span className="w-16 shrink-0 text-xs font-medium text-neutral-500">
                {group.label}
              </span>
              {group.items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setPrompt(item.prompt)}
                  title={item.prompt}
                  className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs text-neutral-600 transition hover:border-neutral-400 hover:bg-neutral-50"
                >
                  {item.label}
                </button>
              ))}
            </div>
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 text-sm font-medium text-neutral-700">尺寸</div>
            <div className="flex flex-wrap gap-2">
              {SIZE_PRESETS.map((s) => {
                const active = s.id === sizeId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSizeId(s.id)}
                    className={`rounded-lg border px-3 py-2 text-xs transition ${
                      active
                        ? "border-neutral-900 bg-neutral-900 text-white"
                        : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400"
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-sm font-medium text-neutral-700">模型</div>
            <div className="flex flex-wrap gap-2">
              {MODEL_PRESETS.map((m) => {
                const active = m.id === modelId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModelId(m.id)}
                    className={`rounded-lg border px-3 py-2 text-xs transition ${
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
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3 transition hover:border-neutral-400">
            <input
              type="checkbox"
              checked={enhance}
              onChange={(e) => setEnhance(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-neutral-900"
            />
            <div>
              <div className="text-sm font-medium text-neutral-800">高清增强</div>
              <div className="mt-0.5 text-xs text-neutral-500">
                让上游自动优化 prompt,细节更丰富(略慢)
              </div>
            </div>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3 transition hover:border-neutral-400">
            <input
              type="checkbox"
              checked={qualityBoost}
              onChange={(e) => setQualityBoost(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-neutral-900"
            />
            <div>
              <div className="text-sm font-medium text-neutral-800">质量关键词</div>
              <div className="mt-0.5 text-xs text-neutral-500">
                自动追加 highly detailed / 8k / sharp focus 等
              </div>
            </div>
          </label>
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
          disabled={loading}
          className="w-full rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 px-6 py-3.5 text-base font-semibold text-white shadow-md transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? "生成中,首次约 10-20 秒…" : "✨ 生成图片"}
        </button>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="font-medium text-neutral-700">
                {loading ? "⏳ 加载中…" : "✅ 生成结果"}
              </span>
              <span className="text-xs text-neutral-400">
                seed: {result.seed}
              </span>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={result.url}
              src={result.url}
              alt={result.prompt}
              width={result.width}
              height={result.height}
              onLoad={() => setLoading(false)}
              onError={() => {
                setLoading(false);
                setError("图片加载失败,请稍后重试或换一段描述。");
              }}
              className="w-full rounded-xl border border-neutral-200 bg-neutral-100 shadow-sm"
            />
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={handleDownload}
                className="flex-1 rounded-xl bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800"
              >
                ⬇ 下载图片
              </button>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="rounded-xl border border-neutral-300 px-4 py-2.5 text-sm text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-40"
              >
                换一张
              </button>
            </div>
          </div>
        )}
      </section>

      <footer className="py-6 text-center text-xs text-neutral-400">
        Powered by Pollinations.ai · 免费、开源、无需 API Key
      </footer>
    </main>
  );
}
