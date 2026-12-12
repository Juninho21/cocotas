import type { Metadata, Viewport } from "next";
import "./globals.css";
import ConditionalHeader from "@/components/ConditionalHeader";
import { AuthProvider } from "@/components/AuthProvider";
import AuthGate from "@/components/AuthGate";

export const metadata: Metadata = {
  title: "Cocotas VIP - Deslize e Conecte",
  description: "O melhor lugar para conhecer novas pessoas.",
};

export const viewport: Viewport = {
  themeColor: "#111418",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>
        <AuthProvider>
          <AuthGate>
            <ConditionalHeader />
            {children}
          </AuthGate>
        </AuthProvider>
      </body>
    </html>
  );
}
