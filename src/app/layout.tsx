import type { Metadata } from "next";
import { Geist, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import { AuthSessionProvider } from "@/components/AuthSessionProvider";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const metadataBaseUrl =
  process.env.AUTH_URL ??
  process.env.NEXT_PUBLIC_APP_URL ??
  "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(metadataBaseUrl),
  title: {
    default: "Dogollab — Write together, without the noise",
    template: "%s · Dogollab",
  },
  description:
    "A calm, fast collaborative document workspace with live CRDT co-editing, suggestions, comment threads, starter templates, and clear role-based sharing.",
  keywords: [
    "collaborative document editor",
    "live co-editing",
    "suggestion mode",
    "document sharing",
    "Dogollab",
  ],
  openGraph: {
    type: "website",
    title: "Dogollab — Write together, without the noise",
    description:
      "Write clearly, collaborate in real time, review suggestions, and share documents with granular permissions.",
    siteName: "Dogollab",
  },
  twitter: {
    card: "summary_large_image",
    title: "Dogollab — Write together, without the noise",
    description:
      "A calm, fast collaborative document workspace with live co-editing and clear sharing.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F7F8FC] text-[#0E152B]">
        <AuthSessionProvider>
          <SmoothScrollProvider>
            <ToastProvider>{children}</ToastProvider>
          </SmoothScrollProvider>
        </AuthSessionProvider>
      </body>
    </html>
  );
}
