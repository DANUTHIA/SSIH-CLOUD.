import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Footer from "../components/Footer";
import NetworkStatusBanner from "../components/NetworkStatusBanner";
import Providers from "./providers";
import LanguageInitializer from "@/features/ui/LanguageInitializer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Sovereign Spatial Intelligence Hub",
  description: "Secure workspace for Kenya's national spatial data catalogue and tools.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>
          <NetworkStatusBanner />
          <LanguageInitializer>
            <div className="flex min-h-screen flex-col">{children}</div>
          </LanguageInitializer>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
