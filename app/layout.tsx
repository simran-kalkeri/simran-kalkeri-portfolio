import type { Metadata } from "next";
import "./globals.css";
import "./illustrated-sections.css";

export const metadata: Metadata = {
  title: "Simran Kalkeri — Code, Data & Connected Systems",
  description: "Explore Simran Kalkeri’s projects in data, software, AI and connected hardware, with a source-backed project guide.",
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
      <body className="antialiased">{children}</body>
    </html>
  );
}
