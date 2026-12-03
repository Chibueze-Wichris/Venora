import type { Metadata } from 'next';
import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './globals.css';
import { TopNav } from '@/components/top-nav';

export const metadata: Metadata = {
  title: {
    default: 'Venora — Venue sourcing for corporate events',
    template: '%s · Venora',
  },
  description:
    'Venora connects corporate event organisers with Manchester\u2019s best event spaces. Brief your event, receive quotations, book with confidence — a human closes every transaction.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <TopNav />
        <main className="min-h-[calc(100vh-4rem)]">{children}</main>
        <footer className="border-t border-hairline bg-canvas">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-6 py-8 sm:flex-row sm:items-center">
            <p className="t-caption text-ink-secondary">
              Venora — intelligent venue procurement · Manchester
            </p>
            <p className="t-micro text-ink-secondary">
              Brief → enquiry → quote → booked · every transaction human-closed
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}