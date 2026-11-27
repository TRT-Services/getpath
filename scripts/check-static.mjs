import assert from 'node:assert/strict';
import { lstat, readFile, readdir } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');

export async function checkStatic() {
  const manifest = JSON.parse(await readFile(join(output, 'release.json'), 'utf8'));
  assert.equal(manifest.status, 'ready');
  const files = new Set();
  async function walk(relative = '') {
    for (const name of await readdir(join(output, relative))) {
      const path = [relative, name].filter(Boolean).join('/');
      assert.ok(!name.startsWith('.') && !['legacy', 'tests', 'docs', 'scripts', 'node_modules'].includes(name), 'Private/development file: ' + path);
      const info = await lstat(join(output, path));
      assert.ok(!info.isSymbolicLink(), 'Unexpected symlink: ' + path);
      if (info.isDirectory()) await walk(path); else files.add(path);
    }
  }
  await walk();
  assert.equal(files.size, manifest.files + 1);
  const required = ['index.html', '404.html', '_headers', 'dsa/index.html', 'dsa/app/app.js', 'dsa/data/catalog.json', 'dsa/privacy.html', 'dsa/terms.html', 'learn/index.html', 'robots.txt', 'sitemap.xml', 'llms.txt'];
  required.forEach(path => assert.ok(files.has(path), 'Missing release file: ' + path));
  const site = new URL(manifest.siteUrl);
  function localTarget(reference, from) {
    const url = new URL(reference.replaceAll('&amp;', '&'), new URL(from, site));
    if (url.origin !== site.origin) return;
    let path = decodeURIComponent(url.pathname).replace(/^\//, '');
    if (!path || path.endsWith('/')) path += 'index.html';
    assert.ok(files.has(path), from + ' references missing ' + path);
  }
  let pages = 0, modules = 0;
  for (const path of files) {
    if (extname(path) === '.html') {
      const html = await readFile(join(output, path), 'utf8');
      for (const [, reference] of html.matchAll(/(?:href|src)=["']([^"']+)["']/g)) localTarget(reference, path);
      if (path.startsWith('learn/')) pages++;
    }
    if (path.startsWith('dsa/app/') && /\.(?:m?js)$/.test(path)) {
      const js = await readFile(join(output, path), 'utf8');
      for (const [, reference] of js.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.[^'"]+)['"]/g)) localTarget(reference, path);
      modules++;
    }
  }
  assert.equal(pages, manifest.publicPages);
  const sitemap = await readFile(join(output, 'sitemap.xml'), 'utf8');
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)];
  for (const [, reference] of urls) {
    assert.equal(new URL(reference).origin, site.origin);
    localTarget(reference, 'sitemap.xml');
  }
  assert.equal(urls.length, manifest.sitemapURLs);
  assert.match(await readFile(join(output, '404.html'), 'utf8'), /noindex,follow/);
  assert.match(await readFile(join(output, '_headers'), 'utf8'), /Cache-Control: no-cache/);
  for (const kind of ['privacy', 'terms']) {
    const html = await readFile(join(output, 'dsa/' + kind + '.html'), 'utf8');
    assert.match(html, /id="legal-document"/);
    assert.doesNotMatch(html, /DSArchive|January 2025|Logout at any time to clear/);
    assert.match(html, /Powered by Tecresearch/);
  }
  return { files: files.size, publicPages: pages, sitemapURLs: urls.length, modules, status: 'PASS' };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  checkStatic().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => { console.error(error); process.exitCode = 1; });
}
