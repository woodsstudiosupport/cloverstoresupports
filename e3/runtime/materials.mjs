import { CatalogueClient, validateFeed } from './content.mjs';

const platforms = new Set(['web', 'android', 'tv', 'wear']);
const base = 'https://raw.githubusercontent.com/woodsstudiosupport/cloverstoresupports/main/e3/content/materials2/';

export function materialsCatalogue(store, platform) {
  if (!platforms.has(platform)) throw Error('Unsupported Materials 2 platform');
  const key = 'materials2:' + platform;
  return new CatalogueClient({
    read: () => store.read(key),
    write: snapshot => store.write(snapshot, key),
  }, base + platform + '.json', {
    bundled: new URL('../content/materials2/' + platform + '.json', import.meta.url),
    check(data) {
      validateFeed(data);
      const front = data.materials;
      if (front?.platform !== platform ||
          typeof front.headline !== 'string' || !front.headline || front.headline.length > 80 ||
          ![front.accent, front.surface].every(value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value)) ||
          !Number.isInteger(front.featuredCount) || front.featuredCount < 1 || front.featuredCount > 30) {
        throw Error('Invalid Materials 2 storefront configuration');
      }
    },
  });
}
