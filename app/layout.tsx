import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Telegram Mini App Capability Lab",
  description:
    "A Next.js Telegram Mini App demo for auth, native controls, storage, sensors, sharing, and deployment readiness.",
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
