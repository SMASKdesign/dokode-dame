import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Dela_Gothic_One, DotGothic16, Zen_Kaku_Gothic_New } from "next/font/google";
import "./globals.css";

const display = Dela_Gothic_One({ weight: "400", preload: false, display: "swap", variable: "--font-display" });
const dot = DotGothic16({ weight: "400", preload: false, display: "swap", variable: "--font-dot" });
const body = Zen_Kaku_Gothic_New({ weight: ["400", "700"], preload: false, display: "swap", variable: "--font-body" });

export const metadata: Metadata = {
  title: "どこでダメ？｜日本の食品・化粧品を、海外の決まりに当ててみる",
  description:
    "バーコードか成分表示から、EU・アメリカ・韓国などで決まりがちがう成分を探して、地図と掲示板に出します。試作です。",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#f3efe6",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja" className={`${display.variable} ${dot.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
