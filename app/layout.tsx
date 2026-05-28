import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Token中转站 - 多模型 API 网关',
  description: '统一 API 网关，支持 OpenAI / Claude / DeepSeek / Gemini，按 token 计费',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}