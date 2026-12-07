import type { Metadata } from 'next';
import { Lexend, Source_Sans_3 } from 'next/font/google';
import './globals.css';

const lexend = Lexend({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-lexend',
  display: 'optional',
});

const sourceSans = Source_Sans_3({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-source-sans',
  display: 'optional',
});

export const metadata: Metadata = {
  title: 'Trắc nghiệm',
  description: 'Site thi trắc nghiệm online cho học viên và giáo viên.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="vi" className={`${lexend.variable} ${sourceSans.variable}`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
