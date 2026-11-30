'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { identity } from 'content/identity';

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
          {identity.name}
        </Link>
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
      </div>
    </header>
  );
}
