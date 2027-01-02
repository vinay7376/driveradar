import type { Metadata, Viewport } from 'next';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://driveradar.in';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f7f9' },
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'DriveRadar — India-First Career Co-Pilot & Live Opportunity Radar',
  description:
    'Find verified MNC jobs, early-stage startups, off-campus drives, and tech walk-ins in one place. Tailor resumes truthfully to each JD, autofill fast, and track every application snapshot.',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: SITE_URL,
    siteName: 'DriveRadar',
    title: 'DriveRadar — Stop Applying. Start Preparing.',
    description:
      'Verified MNC jobs, early-stage startups, campus drives & tech-only walk-ins across India. Truthful JD resume tailoring + 1-click autofill + snapshot tracker.',
  },
  twitter: {
    card: 'summary',
    title: 'DriveRadar — India-First Career Co-Pilot & Opportunity Radar',
    description:
      'One verified feed for Indian engineering students: ATS jobs, startups, walk-ins, truthful resume tailor & tracker.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body className="font-sans antialiased">
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
