import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VALTERRA — Karachi Property Market",
  description:
    "Interactive map of Karachi property listings with price, size and uncertainty-aware valuation context.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}