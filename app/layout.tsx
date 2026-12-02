import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Willowbrook · A growing town',
  description:
    'Help Maya and Mochi bring the neighbors together. Give Riverbend a community kitchen or a lantern garden, then spend time with the people who use it.',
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
