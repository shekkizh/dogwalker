import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sidewalk Stories · Maya & Mochi',
  description:
    'Walk through New York, Paris and Tokyo with Maya and Mochi, and bring a reward home to Willowbrook.',
};

export default function WalkLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
