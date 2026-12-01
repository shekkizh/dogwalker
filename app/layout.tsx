import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Sidewalk Stories — Maya & Mochi', description: 'A little walk. A big adventure. Guide Maya and her dog Mochi through New York, Paris and Tokyo in a charming 3D city adventure.' };
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) { return <html lang="en"><body>{children}</body></html>; }
