import type { ReactNode } from "react";
import type { Metadata } from "next";
import { StudioAppFrame } from "@/components/studio-app-frame";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 游戏自动化生产平台",
  description: "多页面纯前端 AI 游戏生产平台，支持剧本解析、角色生图、剧情树、可玩导出。"
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        <StudioAppFrame>{children}</StudioAppFrame>
      </body>
    </html>
  );
}
