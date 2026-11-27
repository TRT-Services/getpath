const escape = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const keywords = new Set(('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long native new package private protected public record return short static strictfp super switch synchronized this throw throws transient try var void volatile while yield let function async await export from def elif except lambda None True False self in is not or and with as pass raise del global nonlocal select from where join left right inner outer on group by having order limit over partition distinct union all insert update delete create table null true false').split(' '));
export function highlightCode(source) {
  const tokens = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:0x[\da-f]+|\d+(?:\.\d+)?)[fLd]?\b|\b[A-Za-z_$][\w$]*\b/g;
  let html='', at=0;
  for(const match of source.matchAll(tokens)) {
    html+=escape(source.slice(at,match.index)); const token=match[0];
    const kind=/^(\/\/|\/\*|#|--)/.test(token)?'comment':/^["'`]/.test(token)?'string':/^\d/.test(token)?'number':keywords.has(token)||keywords.has(token.toLowerCase())?'keyword':/^[A-Z]/.test(token)?'type':'';
    html+=kind?'<span class="syntax-'+kind+'">'+escape(token)+'</span>':escape(token); at=match.index+token.length;
  }
  return html+escape(source.slice(at));
}
export function mountCodeEditors(root=document) {
  for(const pre of root.querySelectorAll('.public-code:has(code)')) {
    if(pre.closest('.code-editor'))continue;
    const code=pre.querySelector('code'),source=code.textContent.replace(/\n$/,''),label=pre.dataset.language||pre.previousElementSibling?.textContent||'';
    const language=/java(?!script)/i.test(label)?'Java':/python/i.test(label)?'Python':/sql/i.test(label)?'SQL':/c\+\+|cpp/i.test(label)?'C++':/css/i.test(label)?'CSS':/html/i.test(label)?'HTML':/typescript/i.test(label)?'TypeScript':/javascript|\b(const|let|function)\b/.test(label+' '+source)?'JavaScript':/class Solution/.test(source)?'Java':/output|expected|result/i.test(label)?'Output':'Code';
    const filename={Java:'Solution.java',Python:'example.py',SQL:'query.sql','C++':'solution.cpp',CSS:'styles.css',HTML:'index.html',TypeScript:'example.ts',JavaScript:'example.js',Output:'Console'}[language]||'Example';
    const editor=document.createElement('div');editor.className='code-editor';editor.dataset.language=language;
    const header=document.createElement('div');header.className='editor-titlebar';
    const tab=document.createElement('span');tab.className='editor-filename';tab.textContent=filename;
    const badge=document.createElement('span');badge.className='editor-language';badge.textContent=language;
    const copy=document.createElement('button');copy.type='button';copy.className='editor-copy';copy.textContent='Copy';copy.setAttribute('aria-label','Copy '+language+' code');
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(source);copy.textContent='Copied';}catch{copy.textContent='Select to copy';}setTimeout(()=>copy.textContent='Copy',2000);};
    header.append(tab,badge,copy);pre.before(editor);editor.append(header,pre);
    // Escape before highlighting; source markup is always displayed, never executed.
    code.innerHTML=highlightCode(source);pre.tabIndex=0;pre.setAttribute('aria-label',language+' code, scroll to read');
    const gutter=document.createElement('span');gutter.className='editor-gutter';gutter.setAttribute('aria-hidden','true');gutter.textContent=source.split('\n').map((_,index)=>index+1).join('\n');pre.prepend(gutter);
  }
}
