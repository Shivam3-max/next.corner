import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import "./globals.css";
import AppBridge from "@/components/AppBridge";
import Installer from "@/components/Installer";
import { ThemeWatch } from "@/components/Theme";
import { THEME_SCRIPT } from "@/lib/theme";

const font = Onest({ subsets: ["latin"], variable: "--font" });
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: "NextCorner: your corner shops, in minutes", template: "%s | NextCorner" },
  description: "Order from the shops around your corner. One Bag, one Runner, at your door in 15 to 30 minutes.",
  applicationName: "NextCorner",
  appleWebApp: { capable: true, title: "NextCorner", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/icon-180.png" },
};
export const viewport: Viewport = { themeColor: "#2434d6", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head><body className={font.variable}>{children}<Installer /><ThemeWatch /><AppBridge /></body></html>;
}
