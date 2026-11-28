import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Simran Kalkeri — Data, AI & Connected Hardware",
  description: "Projects by Simran Kalkeri in data pipelines, AI agents and connected hardware, with a project guide you can ask questions.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,600..800&family=Caveat:wght@600&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
