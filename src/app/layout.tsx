import { FC, ReactNode } from 'react';
import type { Metadata, Viewport } from 'next';
import { Barlow } from 'next/font/google';
import { SiteHeader } from 'components/site-header';
import { SiteFooter } from 'components/site-footer';
import { identity } from 'content/identity';
import { themeColors, themeScript } from 'lib/theme';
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
    { media: '(prefers-color-scheme: light)', color: themeColors.light },
    { media: '(prefers-color-scheme: dark)', color: themeColors.dark },
  ],
};

const RootLayout: FC<{ children: ReactNode }> = ({ children }) => {
  // The script at the top of the body may have given <html> a `data-theme`
  // that the server knows nothing about.
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={barlow.className}>
        {/* First of all, so that no palette but the right one is ever painted. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Without JavaScript nothing can fade the placeholders away, and the theme switch has nothing to do. */}
        <noscript>
          <style>{`.photo::before{content:none}.theme-switch{display:none}`}</style>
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
