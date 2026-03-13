import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SONAR — AI Scenario Analysis",
  description: "AI-powered scenario analyzer for Make.com",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} font-sans antialiased bg-[#1a1128] text-zinc-100 min-h-screen`}>
        <header className="border-b border-[#6d29d2]/20 bg-gradient-to-r from-[#1a1128] via-[#2d1a4e] to-[#1a1128] sticky top-0 z-50 backdrop-blur-sm">
          <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-3 group">
              <span className="text-xl font-bold tracking-tight text-gradient-purple group-hover:opacity-80 transition-opacity">
                SONAR
              </span>
              <span className="text-xs text-zinc-500 hidden sm:inline">
                AI Scenario Analysis for Make.com
              </span>
            </Link>
            <div className="flex items-center gap-2">
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#6d29d2]/20 text-[#c951ff] font-medium">
                Prototype
              </span>
            </div>
          </div>
        </header>
        <main className="max-w-6xl mx-auto px-6 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
