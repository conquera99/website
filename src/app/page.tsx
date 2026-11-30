import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Arrow } from 'components/icons';
import { Lens } from 'components/lens';
import { PhotoImage } from 'components/photo-image';
import { Reveal } from 'components/reveal';
import { developer, home, identity } from 'content/site';
import { photos } from 'lib/photos';

const doorways = [
  {
    index: '01',
    href: '/developer',
    title: 'Developer',
    meta: `Fullstack work with ${developer.stack.slice(0, 3).join(', ')}.`,
  },
  {
    index: '02',
    href: '/photograph',
    title: 'Photography',
    meta: `Travel and landscape. ${photos.length} frames.`,
  },
];

const stagger = (i: number) => ({ '--i': i }) as CSSProperties;

const Page = () => {
  return (
    <main id="main" className="page">
      <section className="container hero" aria-labelledby="greeting">
        <p className="label hero__label fade-up">{identity.role} · Photographer</p>
        <h1 id="greeting" className="display hero__title">
          <span className="wipe">Hi, I’m</span>
          <span className="wipe font-medium" style={stagger(1)}>
            {identity.name}.
          </span>
        </h1>
        <p className="lede hero__lede wipe" style={stagger(2)}>
          {home.lede.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </p>
        <div className="hero__photo unveil">
          <PhotoImage
            photo={home.hero.photo}
            alt={home.hero.alt}
            sizes="(min-width: 768px) min(40vw, 52vh), 92vw"
            priority
          />
        </div>
        <p className="hero__intro fade-up" style={stagger(3)}>
          {home.intro}
        </p>
      </section>

      <section className="container focus" aria-label="Software and photography">
        <div className="focus__ends">
          <span className="label">Software</span>
          <span className="label">Photography</span>
        </div>
        <Lens photo={home.lens} />
      </section>

      <section aria-labelledby="explore">
        <div className="container">
          <Reveal>
            <h2 id="explore" className="label">
              Explore
            </h2>
          </Reveal>
          <nav className="rows" aria-label="Explore">
            {doorways.map((doorway, i) => (
              <Reveal key={doorway.href} delay={i * 90}>
                <Link href={doorway.href} className="row">
                  <span className="label row__index">{doorway.index}</span>
                  <span className="row__title">{doorway.title}</span>
                  <span className="row__meta">{doorway.meta}</span>
                  <span className="row__arrow">
                    <Arrow />
                  </span>
                </Link>
              </Reveal>
            ))}
          </nav>
        </div>
      </section>

      <section className="section" aria-labelledby="selected">
        <div className="container section__head">
          <Reveal>
            <h2 id="selected" className="heading">
              Selected frames
            </h2>
          </Reveal>
          <Reveal delay={90}>
            <Link href="/photograph" className="link">
              All {photos.length} photographs <Arrow />
            </Link>
          </Reveal>
        </div>
        <ul className="strip" role="list">
          {home.featured.map(({ photo, alt }) => (
            <li key={photo.id}>
              <Link href={`/photograph#${photo.id}`} className="block">
                <PhotoImage
                  photo={photo}
                  alt={alt}
                  sizes="(min-width: 768px) 340px, 72vw"
                  thumbnail
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
};

export default Page;
