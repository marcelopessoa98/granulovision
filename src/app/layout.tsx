import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GranuloVision",
  description: "Análise granulométrica experimental por imagem",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
