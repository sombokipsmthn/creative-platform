import type { Metadata, Viewport } from 'next';
import './globals.css';

import { CreatorProvider } from '@/context/CreatorContext';
import ThemeScript from '@/components/ThemeScript';
import QueryProvider from '@/components/QueryProvider';
import { DesignSystemProvider } from '@/components/ui/DesignSystemProvider';
import { MobileKeyboardAware } from '@/components/ui/MobileKeyboardAware';
import { validateEnv } from '@/lib/env';
import { Analytics } from '@vercel/analytics/next';
import { Outfit } from "next/font/google";
import { cn } from "@/lib/utils";

const outfit = Outfit({ subsets: ['latin'], variable: '--font-sans' });


validateEnv();

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#09090b',
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: 'Kipsmthn | Creative Platform',
  description: 'Commercial Photography, Brand Films, Motion Graphics & Startup Ecosystem Storytelling.',
  openGraph: {
    title: 'Kipsmthn | Creative Platform',
    description: 'Creative infrastructure for photographers, filmmakers and studios in Nairobi.',
    images: [{ url: '/og-image.svg', width: 1200, height: 630, alt: 'KIPSMTHN — Creative Platform' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kipsmthn | Creative Platform',
    description: 'Creative infrastructure for photographers, filmmakers and studios in Nairobi.',
    images: ['/og-image.svg'],
  },
  icons: { icon: '/site-icon.svg', shortcut: '/site-icon.svg', apple: '/app-icon-192.png' },
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'Creative Platform', statusBarStyle: 'default' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={cn("dark", "font-sans", outfit.variable)} suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Creative Platform" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <ThemeScript />
        {process.env.NEXT_PUBLIC_GA_ID && (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID}`} />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments)} gtag('js', new Date()); gtag('config', '${process.env.NEXT_PUBLIC_GA_ID}', { send_page_view: false });`,
              }}
            />
          </>
        )}
      </head>
      <body className="font-sans antialiased selection:bg-primary selection:text-white">
        <QueryProvider>
          <DesignSystemProvider>
            <MobileKeyboardAware />
            <CreatorProvider>{children}</CreatorProvider>
          </DesignSystemProvider>
        </QueryProvider>
        <Analytics />
      </body>
    </html>
  );
}
