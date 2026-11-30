import { FC, ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { Barlow } from 'next/font/google';
import { SiteHeader } from 'components/site-header';
import { SiteFooter } from 'components/site-footer';
import { identity } from 'content/identity';
import 'styles/globals.css';

const barlow = Barlow({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  display: 'swap',
});

const title = `${identity.name} — ${identity.role} & photographer`;

export const metadata: Metadata = {
  metadataBase: new URL(identity.siteUrl),
  title: {
    default: title,
    template: `%s — ${identity.name}`,
  },
  description: identity.description,
  // The preview image is generated from a photograph by `npm run photos`.
  openGraph: {
    type: 'website',
    siteName: identity.name,
    images: [{ url: '/og/home.jpg', width: 1200, height: 630, alt: 'A photograph by Benny' }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og/home.jpg'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f4f1' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0c0e' },
  ],
};

const RootLayout: FC<{ children: ReactNode }> = ({ children }) => {
  return (
    <html lang="en">
      <body className={barlow.className}>
        {/* Without JavaScript nothing can fade the placeholders away. */}
        <noscript>
          <style>{`.photo::before{content:none}`}</style>
        </noscript>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
};

export default RootLayout;
