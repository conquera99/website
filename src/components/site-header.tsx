'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { identity } from 'content/identity';
import { Logo } from 'components/logo';
import { ThemeSwitch } from 'components/theme-switch';

const links = [
  { href: '/developer', label: 'Developer' },
  { href: '/photograph', label: 'Photography' },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link href="/" className="site-header__brand">
          <Logo part="monogram" play="load" seconds={1.4} className="site-header__mark" />
          <span>{identity.name}</span>
        </Link>
        <div className="site-header__aside">
          <nav className="site-header__nav" aria-label="Primary">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="site-header__link"
                aria-current={pathname === link.href ? 'page' : undefined}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <ThemeSwitch />
        </div>
      </div>
    </header>
  );
}
