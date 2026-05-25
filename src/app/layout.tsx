import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "헬스 루틴",
  description: "건강 루틴을 놓치지 않게 알려주는 개인 PWA 알림 앱입니다.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "루틴",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
