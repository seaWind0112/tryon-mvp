"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { STYLE_PRESETS } from "@/lib/styles";

const MAX_SIZE = 10 * 1024 * 1024; // 10MB

type UploadedImage = {
  dataUrl: string; // data:image/...;base64,xxx
  base64: string;
  mimeType: string;
  name: string;
  sizeKB: number;
};

export default function HomePage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<UploadedImage | null>(null);
  const [styleId, setStyleId] = useState<string>(STYLE_PRESETS[0].id);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ dataUrl: string } | null>(null);

  const selectedStyle = useMemo(
    () => STYLE_PRESETS.find((s) => s.id === styleId) ?? STYLE_PRESETS[0],
    [styleId],
  );

  const handlePickFile = useCallback(
    async (file: File) => {
      setError(null);
      setResult(null);
      if (!file.type.startsWith("image/")) {
        setError("只支持图片文件。");
        return;
      }
      if (file.size > MAX_SIZE) {
        setError(
          `图片太大(${(file.size / 1024 / 1024).toFixed(2)} MB),请控制在 10MB 以内。`,
        );
        return;
      }
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("读取文件失败"));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.split(",")[1] ?? "";
      setImage({
        dataUrl,
        base64,
        mimeType: file.type,
        name: file.name,
        sizeKB: Math.round(file.size / 1024),
      });
    },
    [],
  );

  const handleGenerate = useCallback(async () => {
    if (!image) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const resp = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: image.base64,
          mimeType: image.mimeType,
          styleId,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error ?? `请求失败:${resp.status}`);
      }
      const mime: string = data.mimeType ?? "image/png";
      setResult({ dataUrl: `data:${mime};base64,${data.imageBase64}` });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [image, styleId]);

  const handleDownload = useCallback(() => {
    if (!result) return;
    const a = document.createElement("a");
    a.href = result.dataUrl;
    a.download = `tryon-${selectedStyle.id}-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, [result, selectedStyle]);

  const handleReset = useCallback(() => {
    setImage(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:py-14">
      {/* Header */}
      <header className="mb-10 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          AI 一键换装 <span className="text-neutral-400">·</span>{" "}
          <span className="bg-gradient-to-r from-pink-500 to-orange-500 bg-clip-text text-transparent">
            Try-On MVP
          </span>
        </h1>
        <p className="mt-3 text-sm text-neutral-500 sm:text-base">
          上传一张人像 → 选一个风格 → 一键生成新造型
        </p>
      </header>

      {/* Step 1: Upload */}
      <section className="mb-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white">
            1
          </span>
          <h2 className="text-lg font-semibold">上传你的照片</h2>
          <span className="ml-auto text-xs text-neutral-400">
            不超过 10MB · jpg / png / webp
          </span>
        </div>

        {!image ? (
          <label
            htmlFor="file-input"
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 px-6 py-12 text-center transition hover:border-neutral-400 hover:bg-neutral-100"
          >
            <svg
              className="h-10 w-10 text-neutral-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12l-4.5-4.5m0 0L7.5 12m4.5-4.5v13.5"
              />
            </svg>
            <span className="text-sm font-medium text-neutral-700">
              点击选择图片,或拖拽到这里
            </span>
            <span className="text-xs text-neutral-400">
              建议使用光线充足、人脸清晰的正面照
            </span>
            <input
              id="file-input"
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handlePickFile(f);
              }}
            />
          </label>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.dataUrl}
              alt="preview"
              className="h-48 w-full rounded-xl object-cover sm:h-40 sm:w-40"
            />
            <div className="flex-1 text-sm">
              <div className="font-medium text-neutral-900">{image.name}</div>
              <div className="text-neutral-500">
                {image.sizeKB} KB · {image.mimeType}
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="mt-3 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs text-neutral-600 transition hover:bg-neutral-100"
              >
                换一张
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Step 2: Style */}
      <section className="mb-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white">
            2
          </span>
          <h2 className="text-lg font-semibold">选一个风格</h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {STYLE_PRESETS.map((s) => {
            const active = s.id === styleId;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStyleId(s.id)}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? "border-neutral-900 bg-neutral-900 text-white shadow-md"
                    : "border-neutral-200 bg-white hover:border-neutral-400 hover:bg-neutral-50"
                }`}
              >
                <div className="mb-1 text-2xl">{s.emoji}</div>
                <div className="text-sm font-semibold">{s.label}</div>
                <div
                  className={`mt-1 text-xs ${
                    active ? "text-neutral-300" : "text-neutral-500"
                  }`}
                >
                  {s.description}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 3: Generate */}
      <section className="mb-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white">
            3
          </span>
          <h2 className="text-lg font-semibold">生成并下载</h2>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={!image || loading}
          className="w-full rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 px-6 py-3.5 text-base font-semibold text-white shadow-md transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? "生成中,大概需要 10-30 秒…" : `✨ 生成「${selectedStyle.label}」造型`}
        </button>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-6">
            <div className="mb-3 text-sm font-medium text-neutral-700">
              ✅ 生成结果
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={result.dataUrl}
              alt="generated"
              className="w-full rounded-xl border border-neutral-200 shadow-sm"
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
                重新生成
              </button>
            </div>
          </div>
        )}
      </section>

      <footer className="py-6 text-center text-xs text-neutral-400">
        Powered by Google Gemini 2.5 Flash Image · 本应用仅做娱乐,请勿用于违法用途
      </footer>
    </main>
  );
}
