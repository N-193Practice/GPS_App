import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navigation from "./components/Navigation";
import ThemeProvider from "./components/ThemeProvider";
import SidebarWrapper from "./components/SidebarWrapper";
import { DashboardProvider } from "./contexts/DashboardContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GPS行動記録",
  description: "位置情報と行動記録を可視化するアプリケーション",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <ThemeProvider>
          <DashboardProvider>
            <Navigation />
            <SidebarWrapper />
            <main
              style={{
                minHeight: "calc(100vh - 64px)",
                backgroundColor: "#f5f5f5",
                paddingTop: "64px", // AppBarの高さ分のパディング
              }}
            >
              {children}
            </main>
          </DashboardProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
