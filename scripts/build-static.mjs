import {checkTextbookQuality} from './check-textbook-quality.mjs';
import { lstat, mkdir, readFile, readdir, realpath, rm, copyFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSearchData } from './build-search-index.mjs';
import { writeSEO } from './build-seo.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'dist');
const marker = 'getpath-static-release-v1';
const extensions = new Set(['.html', '.css', '.js', '.mjs', '.json', '.xml', '.txt', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.woff', '.woff2', '.webmanifest']);
const publicRoots = ['index.html', '404.html', '_headers', 'robots.txt', 'sitemap.xml', 'llms.txt', 'dsa', 'learn'];

/** Only this fixed, marked build directory can be replaced. Never follows links. */
async function resetOutput() {
  if (dirname(output) !== root || output !== join(root, 'dist')) throw new Error('Invalid release output path.');
  try {
    const info = await lstat(output);
    if (!info.isDirectory() || info.isSymbolicLink() || await realpath(output) !== output) throw new Error('dist must be a real directory inside this workspace.');
    const previous = JSON.parse(await readFile(join(output, 'release.json'), 'utf8'));
    if (previous.builder !== marker) throw new Error('dist contains files not owned by this builder.');
    await rm(output, { recursive: true });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    // Missing marker in an existing directory is not permission to overwrite it.
    try { await lstat(output); throw new Error('Existing dist has no build marker; choose a different location for its files before building.'); }
    catch (check) { if (check.code !== 'ENOENT') throw check; }
  }
  await mkdir(output);
  await writeFile(join(output, 'release.json'), JSON.stringify({ builder: marker, status: 'building' }));
}

export async function buildStatic() {
  const seo = await writeSEO();
  await checkTextbookQuality();
  const search = await buildSearchData();
  await writeFile(join(root, 'dsa/data/search-manifest.json'), JSON.stringify(search.manifest));
  await writeFile(join(root, 'dsa/data/search-documents.json'), JSON.stringify(search.documents));
  await resetOutput();
  const files = [];
  async function copyPublic(relative) {
    if (relative.split('/').some(part => part.startsWith('.') || part === 'legacy' || part === 'node_modules')) return;
    const source = resolve(root, relative), destination = resolve(output, relative);
    if (!destination.startsWith(output + sep)) throw new Error('Invalid release destination.');
    const info = await lstat(source);
    if (info.isSymbolicLink()) throw new Error('Release source must not be a symbolic link: ' + relative);
    if (info.isDirectory()) {
      await mkdir(destination, { recursive: true });
      for (const name of (await readdir(source)).sort()) await copyPublic(relative + '/' + name);
    } else if (info.isFile() && (extensions.has(extname(source)) || relative === '_headers')) {
      await copyFile(source, destination);
      files.push({ path: relative, bytes: info.size });
    }
  }
  for (const entry of publicRoots) await copyPublic(entry);
  const manifest = { builder: marker, status: 'ready', siteUrl: seo.siteUrl, publicPages: seo.pages, sitemapURLs: seo.sitemapURLs,
    searchableRecords: search.documents.records.length, files: files.length,
    bytes: files.reduce((sum, file) => sum + file.bytes, 0) };
  await writeFile(join(output, 'release.json'), JSON.stringify(manifest, null, 2) + '\n');
  return { output, ...manifest };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildStatic().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => { console.error(error); process.exitCode = 1; });
}
