import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Try-On",
  description: "上传照片,选一个风格,一键生成新造型。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-gradient-to-b from-neutral-50 to-neutral-100 text-neutral-900 antialiased">
        <nav className="border-b border-neutral-200 bg-white/70 backdrop-blur">
          <div className="mx-auto flex w-full max-w-5xl items-center gap-4 px-4 py-3 text-sm">
            <Link href="/" className="font-semibold tracking-tight">
              ✨ AI Studio
            </Link>
            <Link
              href="/"
              className="rounded-md px-2 py-1 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              一键换装
            </Link>
            <Link
              href="/text-to-image"
              className="rounded-md px-2 py-1 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              文本生图
            </Link>
            <Link
              href="/text-to-video"
              className="rounded-md px-2 py-1 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              Veo 视频
            </Link>
            <Link
              href="/free-video"
              className="rounded-md px-2 py-1 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900"
            >
              免费视频
            </Link>
          </div>
        </nav>
        {children}
      </body>
    </html>
  );
}
