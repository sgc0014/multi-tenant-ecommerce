import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { TRPCProvider } from "@/providers/trpc-provider";
import { SessionProvider } from "@/providers/session-provider";
import { Toaster } from "sonner";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Admin Dashboard" },
  description: "Store management dashboard",
  robots: { index: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <SessionProvider>
          <TRPCProvider>
            {children}
            <Toaster richColors position="top-right" />
          </TRPCProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
