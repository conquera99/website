import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Arrow, ArrowUpRight } from 'components/icons';
import { PageIntro } from 'components/page-intro';
import { Reveal } from 'components/reveal';
import { developer, identity, photography } from 'content/site';
import { pageMetadata } from 'lib/metadata';
import { photos } from 'lib/photos';

const stagger = (i: number) => ({ '--i': i }) as CSSProperties;

export const metadata = pageMetadata('Developer', developer.lede);

const Page = () => {
  return (
    <main id="main" className="page">
      <PageIntro
        index="01 — Developer"
        title="Fullstack developer."
        lede={developer.lede}
        meta={`${identity.location} · github.com/${identity.handle}`}
      />

      <section className="container" aria-labelledby="stack">
        <Reveal>
          <h2 id="stack" className="label">
            Stack
          </h2>
        </Reveal>
        <Reveal className="stagger" delay={100}>
          <ul className="tags" role="list">
            {developer.stack.map((item, i) => (
              <li key={item} className="tag" style={stagger(i)}>
                {item}
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      <section className="container section" aria-labelledby="work">
        <Reveal className="section__lede">
          <h2 id="work" className="label">
            Selected work
          </h2>
          <p className="muted">What I pin on GitHub.</p>
        </Reveal>
        <ol className="projects" role="list">
          {developer.projects.map((project, i) => (
            <li key={project.name}>
              <Reveal delay={i * 80}>
                <article className="project">
                  <span className="label project__index">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="project__name">
                    <a href={project.source} target="_blank" rel="noreferrer" className="link">
                      {project.name}
                    </a>
                  </h3>
                  <div className="project__body">
                    <p className="project__description">{project.description}</p>
                    <ul className="tags" role="list">
                      {project.stack.map((item) => (
                        <li key={item} className="tag">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="project__links">
                    <a href={project.source} target="_blank" rel="noreferrer" className="link">
                      Source <ArrowUpRight />
                    </a>
                    {project.demo ? (
                      <a href={project.demo} target="_blank" rel="noreferrer" className="link">
                        Live <ArrowUpRight />
                      </a>
                    ) : null}
                  </div>
                </article>
              </Reveal>
            </li>
          ))}
        </ol>
        <Reveal>
          <p className="section__more">
            <a
              className="link"
              href={`https://github.com/${identity.handle}?tab=repositories`}
              target="_blank"
              rel="noreferrer"
            >
              Everything else on GitHub <ArrowUpRight />
            </a>
          </p>
        </Reveal>
      </section>

      <section className="container" aria-labelledby="elsewhere">
        <Reveal>
          <h2 id="elsewhere" className="label">
            Away from the keyboard
          </h2>
        </Reveal>
        <Reveal delay={90}>
          <Link href="/photograph" className="row">
            <span className="label row__index">02</span>
            <span className="row__title">Photography</span>
            <span className="row__meta">{photography.lede}</span>
            <span className="row__arrow">
              <Arrow />
            </span>
          </Link>
        </Reveal>
      </section>
    </main>
  );
};

export default Page;
