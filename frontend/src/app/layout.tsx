import type { Metadata, Viewport } from "next";
import { DM_Sans, DM_Serif_Display } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";
import { env } from "@/lib/env";
import "@/styles/globals.css";

// Body, navigation and buttons.
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin", "latin-ext"] });
// Page and section titles only (see styles/globals.css). Single weight.
const dmSerif = DM_Serif_Display({
  variable: "--font-dm-serif",
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: `${APP_NAME}: community spaces for everyone`, template: `%s · ${APP_NAME}` },
  description: `${APP_TAGLINE} Find free and affordable halls, classrooms and meeting rooms for workshops, training and community programmes, including women-friendly spaces.`,
};

export const viewport: Viewport = {
  themeColor: "#086b58",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${dmSerif.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        {/* Offset below the sticky 64px header so a toast never covers the account menu. */}
        <Toaster
          position="top-center"
          richColors
          closeButton
          theme="light"
          offset={{ top: 76 }}
          mobileOffset={{ top: 72, left: 12, right: 12 }}
        />
      </body>
    </html>
  );
}
