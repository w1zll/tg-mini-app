import type { Metadata } from "next";
import "./globals.css";

const telegramThemeBootstrapScript = `
(() => {
  const params = new URLSearchParams(location.search);
  const hash = location.hash.startsWith("#") ? location.hash.slice(1) : location.hash;
  const hashParams = new URLSearchParams(hash);
  const rawThemeParams = params.get("tgWebAppThemeParams") || hashParams.get("tgWebAppThemeParams");

  if (!rawThemeParams) {
    return;
  }

  try {
    const theme = JSON.parse(decodeURIComponent(rawThemeParams));
    const root = document.documentElement;
    const set = (name, value) => {
      if (typeof value === "string" && value) {
        root.style.setProperty(name, value);
      }
    };

    set("--tg-bg", theme.bg_color);
    set("--tg-text", theme.text_color);
    set("--tg-hint", theme.hint_color);
    set("--tg-link", theme.link_color);
    set("--tg-button", theme.button_color);
    set("--tg-button-text", theme.button_text_color);
    set("--tg-section", theme.section_bg_color || theme.bg_color);
    set("--tg-section-alt", theme.secondary_bg_color || theme.bg_color);
    set("--tg-separator", theme.section_separator_color);
    set("--tg-accent", theme.accent_text_color || theme.link_color);
    set("--background", theme.bg_color);
    set("--foreground", theme.text_color);
    root.style.colorScheme = "dark";
  } catch {
  }
})();
`;

export const metadata: Metadata = {
  title: "Лаборатория Telegram Mini App",
  description:
    "Демо Telegram Mini App на Next.js: авторизация, нативные элементы, хранилища, датчики, sharing и готовность к деплою.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: telegramThemeBootstrapScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
