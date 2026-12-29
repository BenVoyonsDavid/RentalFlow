import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const pages = [
  'my-page', 'equipment', 'reservation-extras', 'catalog',
  'calendar', 'categories', 'customers', 'reservations', 'settings',
];

const dir = await mkdtemp(join(process.cwd(), '.wix-metadata-inspect-'));
const config = [];
try {
  for (const name of pages) {
    const file = join(dir, name + '.mjs');
    await build({
      entryPoints: [`src/extensions/dashboard/pages/${name}/${name}.extension.ts`],
      outfile: file,
      format: 'esm',
      platform: 'node',
      bundle: true,
      packages: 'external',
      logLevel: 'silent',
    });
    const { default: extension } = await import(pathToFileURL(file).href);
    const shape = extension && typeof extension === 'object' ? Object.keys(extension) : [];
    config.push({
      name,
      type: typeof extension,
      shape,
      metaData: extension?.metaData ?? null,
      dataMetaData: extension?.data?.metaData ?? null,
      optionsMetaData: extension?.options?.metaData ?? null,
      configMetaData: extension?.config?.metaData ?? null,
      repr: JSON.stringify(extension)?.slice(0, 750),
    });
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
console.log('DASHBOARD_BUILDER_RUNTIME_AUDIT');
console.log(JSON.stringify(config, null, 2));
const misses = config.filter(x => !(
  x.metaData?.searchable === true ||
  x.dataMetaData?.searchable === true ||
  x.optionsMetaData?.searchable === true ||
  x.configMetaData?.searchable === true
));
console.log(`MISSING_FROM_WIX_BUILDER_RESULT=${misses.length}/${config.length}`);

assert.equal(misses.length, 0, 'Wix builder lost metadata before app component registration');
for (const page of config) {
  const meta = page.optionsMetaData;
  assert(meta?.searchable === true, `Builder missing searchable metadata for ${page.name}`);
  assert(typeof meta?.title === 'string' && meta.title.length > 0);
  assert(typeof meta?.description === 'string' && meta.description.length > 20);
  assert(meta.description.length <= 200);
}
console.log('PASS: Nine Wix dashboard builder options contain metadata. Wix API component draft must also be checked after release.');


// The Wix SDK event callbacks are exercised separately with a controlled test
// stub. Here use the real Wix event builders to check registration options and
// ensure the live IDs/source paths remain stable during the next build.
const lifecycleExtensions = [
  ['app-installed', '2bf9190d-1a7e-4cde-8f18-c6741959ea37'],
  ['app-plan-changed', 'bc9082f2-0ff9-48df-b9e4-164ee2b253e0'],
  ['app-removed', '9708cf40-4529-44f4-9e0b-f49630668ba5'],
];
const { access } = await import('node:fs/promises');
const eventDir = await mkdtemp(join(process.cwd(), '.wix-events-inspect-'));
try {
  for (const [name, expectedId] of lifecycleExtensions) {
    const source = `./extensions/backend/events/${name}/${name}.ts`;
    const sourceFile = `src/${source.slice(2)}`;
    await access(sourceFile);
    const file = join(eventDir, name + '.mjs');
    await build({
      entryPoints: [sourceFile.replace(/\.ts$/, '.extension.ts')],
      outfile: file,
      format: 'esm',
      platform: 'node',
      bundle: true,
      packages: 'external',
      logLevel: 'silent',
    });
    const { default: extension } = await import(pathToFileURL(file).href);
    assert.equal(extension?.options?.id, expectedId, `Unexpected builder ID for ${name}`);
    assert.equal(extension?.options?.source, source, `Unexpected handler source for ${name}`);
  }
} finally {
  await rm(eventDir, { recursive: true, force: true });
}
console.log('PASS: All three real Wix event builders preserve their registered IDs and handler sources. Live delivery must still be checked.');
