import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const json = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const tree = await json('docs/doocs-tree.json');
const catalog = await json('dsa/data/catalog.json');
const records = [], missing = [], mismatches = [];
const languages = ['java', 'sql', 'mysql', 'bash', 'sh', 'javascript', 'js', 'typescript', 'ts', 'python', 'cpp'];
for (const item of catalog.items.filter(item => item.type === 'problem')) {
  const number = Number(item.id.split(':')[1]);
  const sourcePath = tree.tree.find(entry => new RegExp('/0*' + number + '\\.[^/]+/README_EN\\.md$').test(entry.path) && entry.path.startsWith('solution/'))?.path;
  const source = await readFile(resolve(root, 'docs/source-cache/doocs/' + number + '.md'), 'utf8');
  const problemURL = source.match(/^# \[.*?\]\((https:\/\/leetcode\.com\/problems\/[^)]+)\)/m)?.[1];
  if (!sourcePath || !problemURL || new URL(problemURL).pathname.replace(/\/$/, '') !== new URL(item.url).pathname.replace(/\/$/, '')) {
    mismatches.push({id:item.id,title:item.title,problemURL}); continue;
  }
  const solutionText = source.split('## Solutions')[1]?.split('<!-- problem:end -->')[0] || '';
  const alternatives = solutionText.split(/(?=^### Solution)/m).filter(text => /^### Solution/.test(text.trim()));
  const implementations = [];
  for (const alternative of alternatives) {
    const approach = alternative.match(/^### (.+)/m)?.[1] || 'Solution';
    const explanation = alternative.split('<!-- tabs:start -->')[0].replace(/^### .+\n/, '').replace(/<!--[\s\S]*?-->/g, '').trim();
    for (const [, language, sourceCode] of alternative.matchAll(/```([^\s\n]*)[^\n]*\n([\s\S]*?)```/g)) {
      const code = sourceCode.trim();
      if (!languages.includes(language.toLowerCase()) || code.length < 20 || /^(\/\/.*\n?)*$/.test(code) || /not implemented|TODO: implement/i.test(code)) continue;
      if (implementations.some(entry => entry.language === language.toLowerCase())) continue;
      implementations.push({ language:({js:'javascript',ts:'typescript'}[language.toLowerCase()]||language.toLowerCase()), code, approach, explanation });
    }
  }
  const selected = languages.map(language => implementations.find(entry => entry.language === ({js:'javascript',ts:'typescript'}[language]||language))).find(Boolean);
  if (!selected) { missing.push({id:item.id,title:item.title,url:item.url}); continue; }
  // Only the independently authored solution section is retained. LeetCode's statement is not republished.
  records.push({id:item.id,title:item.title,url:item.url,...selected,
    source:{author:'Doocs community',repository:'https://github.com/doocs/leetcode',commit:tree.sha,
      url:'https://github.com/doocs/leetcode/blob/'+tree.sha+'/'+sourcePath.split('/').map(encodeURIComponent).join('/'),
      license:'CC-BY-SA-4.0',licenseURL:'https://creativecommons.org/licenses/by-sa/4.0/',
      changes:'Solution section selected, other languages and the original problem statement omitted; presentation reformatted.'},
    verification:'reference'});
}
if (mismatches.length) throw new Error('Source identity mismatches: '+JSON.stringify(mismatches));
await mkdir(resolve(root,'content'),{recursive:true});
await mkdir(resolve(root,'dsa/licenses'),{recursive:true});
await writeFile(resolve(root,'content/leetcode-references.json'),JSON.stringify({version:1,commit:tree.sha,records}));
await writeFile(resolve(root,'dsa/licenses/doocs-CC-BY-SA-4.0.txt'),await readFile(resolve(root,'docs/source-cache/doocs/LICENSE.txt')));
const counts=Object.fromEntries([...new Set(records.map(record=>record.language))].map(language=>[language,records.filter(record=>record.language===language).length]));
await writeFile(resolve(root,'docs/solution-reference-coverage.json'),JSON.stringify({total:3920,implemented:records.length,languages:counts,missing},null,2)+'\n');
console.log(JSON.stringify({total:3920,implemented:records.length,languages:counts,missing:missing.length}));
