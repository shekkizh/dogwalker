import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Willowbrook · A village with a story',
  description:
    'Walk with Maya and Mochi through Willowbrook. Meet the neighbors, hear their stories, and decide what each village green becomes.',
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
