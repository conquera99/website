import { Gallery } from 'components/gallery';
import { PageIntro } from 'components/page-intro';
import { photography } from 'content/site';
import { pageMetadata } from 'lib/metadata';
import { photos } from 'lib/photos';

const years = photos
  .map((photo) => photo.year)
  .filter((year): year is number => year !== null)
  .sort((a, b) => a - b);
const span = years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : String(years[0] ?? '');
// Most-used camera first.
const usage = new Map<string, number>();
for (const camera of photos.map((photo) => photo.camera).filter(Boolean)) {
  usage.set(camera, (usage.get(camera) ?? 0) + 1);
}
const cameras = [...usage.keys()].sort((a, b) => (usage.get(b) ?? 0) - (usage.get(a) ?? 0));

export const metadata = pageMetadata('Photographs', photography.lede);

const Page = () => {
  return (
    <main id="main" className="page">
      <PageIntro
        index="02 — Photography"
        title="Photographs."
        lede={photography.lede}
        meta={[`${photos.length} frames`, span, cameras.join(' & ')].join(' · ')}
      />
      <div className="container gallery-wrap">
        <Gallery photos={photos} />
      </div>
    </main>
  );
};

export default Page;
