import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Trampos", template: "%s · Trampos" },
  description: "Organize e acompanhe suas candidaturas em vagas de emprego.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} dark h-full`}>
      <body className="min-h-full font-sans text-sm">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
