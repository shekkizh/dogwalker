import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Willowbrook · The Last Ferry',
  description:
    'Join Maya and Mochi on a four-chapter adventure. Trace the night ferry’s secret route, solve Gran’s puzzles and save her boat.',
  icons: { icon: '/town/ui/crest.webp' },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
