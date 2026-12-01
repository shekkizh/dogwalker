import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Willowbrook · A growing town',
  description:
    'Grow a riverside village with Maya and Mochi. Tend your fields, bake for your neighbors and settle the next district.',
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
