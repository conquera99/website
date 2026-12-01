import { socials } from 'content/site';
import { identity } from 'content/identity';
import { BrandIcon } from 'components/brand-icon';
import { Logo } from 'components/logo';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <Logo part="all" play="visible" label="林运昇 — JunTeng" className="site-footer__logo" />
        <div className="site-footer__aside">
          <ul className="socials" role="list">
            {socials.map((social) => (
              <li key={social.glyph}>
                <a href={social.href} target="_blank" rel="noreferrer" aria-label={social.label}>
                  <BrandIcon glyph={social.glyph} />
                </a>
              </li>
            ))}
          </ul>
          <p className="site-footer__meta">
            Est. {identity.founded} · {identity.location}
            <br />© {new Date().getFullYear()} {identity.name}
          </p>
        </div>
      </div>
    </footer>
  );
}
