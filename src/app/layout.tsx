import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SQL Vault",
  description: "A private, organized home for your Microsoft Fabric SQL queries.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#f1efe9",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable} h-full antialiased`}>
      <body className="h-full overflow-hidden">
        <Providers>
          <div className="h-dvh">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
