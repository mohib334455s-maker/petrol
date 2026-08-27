import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Turkman ERP',
  description: 'Turkman ERP',
};

/** Prevent FOUC: apply persisted theme and locale before first paint. */
const uiBootScript = `
(function(){
  try {
    var raw = localStorage.getItem('erp-ui-prefs');
    var parsed = raw ? JSON.parse(raw) : null;
    var state = parsed && parsed.state ? parsed.state : {};
    var mode = state.colorMode;
    var locale = state.locale === 'en' ? 'en' : 'fa';
    if (mode === 'emerald-dark') {
      document.documentElement.setAttribute('data-theme', 'emerald-dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
    }
    document.documentElement.setAttribute('lang', locale);
    document.documentElement.setAttribute('dir', locale === 'en' ? 'ltr' : 'rtl');
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: uiBootScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Vazirmatn:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased bg-[var(--background)] text-[var(--text-primary)]">
        {children}
      </body>
    </html>
  );
}
