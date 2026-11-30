import type { CSSProperties } from 'react';

type PageIntroProps = {
  index: string;
  title: string;
  lede: string;
  /** A short monospaced fact line under the lede, e.g. the frame count. */
  meta?: string;
};

const stagger = (i: number) => ({ '--i': i }) as CSSProperties;

// The opening block of the two inner pages: index, title, lede.
export function PageIntro({ index, title, lede, meta }: PageIntroProps) {
  return (
    <header className="container intro">
      <p className="label fade-up">{index}</p>
      <h1 className="title">
        <span className="wipe">{title}</span>
      </h1>
      <p className="lede wipe" style={stagger(1)}>
        {lede}
      </p>
      {meta ? (
        <p className="label fade-up" style={stagger(2)}>
          {meta}
        </p>
      ) : null}
    </header>
  );
}
