import {libraryPath} from '../dsa/app/library-paths.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function inline(text){
 const tokens=[];
 const keep=html=>'\u0000'+(tokens.push(html)-1)+'\u0000';
 text=text.replace(/`([^`]+)`/g,(_,code)=>keep('<code>'+escape(code)+'</code>'));
 text=escape(text).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
 text=text.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g,(_,label,url)=>'<a href="'+url+'" rel="noopener noreferrer">'+label+'</a>');
 text=text.replace(/\$([^$\n]+)\$/g,(_,math)=>'<span class="math-expression">'+math.replace(/\\(?:textit|text|mathrm|operatorname)\{([^{}]*)\}/g,'$1').replace(/\\leq?\b/g,'≤').replace(/\\geq?\b/g,'≥').replace(/\\times\b/g,'×').replace(/\\cdot\b/g,'·').replace(/\\(?:to|rightarrow)\b/g,'→').replace(/\\neq\b/g,'≠').replace(/\\log\b/g,'log').replace(/\\sum\b/g,'∑').replace(/\\infty\b/g,'∞').replace(/\\(?:left|right)/g,'').replace(/\\,/g,' ')+'</span>');
 return text.replace(/\u0000(\d+)\u0000/g,(_,id)=>tokens[+id]);
}
/** Small escaped renderer for the licensed explanation subset; never evaluates source HTML. */
export function referenceMarkdown(text){
 const blocks=String(text||'').replace(/<!--[\s\S]*?-->/g,'').replace(/^> ?/gm,'').split(/\n\s*\n/);
 return blocks.map(block=>{
  block=block.trim();if(!block||/^\*\*Thinking\*\*$/.test(block))return '';
  if(/^#{1,6} /.test(block))return '<h3>'+inline(block.replace(/^#{1,6} /,''))+'</h3>';
  if(/^(?:[-*]|\d+\.) /.test(block))return '<ul>'+block.split(/\n(?=(?:[-*]|\d+\.) )/).map(line=>'<li>'+inline(line.replace(/^(?:[-*]|\d+\.) /,''))+'</li>').join('')+'</ul>';
  return '<p>'+inline(block.replace(/\n/g,' '))+'</p>';
 }).join('');
}
export function referenceBody(item,reference){
 const language={java:'Java',sql:'SQL',mysql:'MySQL',bash:'Bash',sh:'Shell',javascript:'JavaScript',typescript:'TypeScript',python:'Python'}[reference.language]||reference.language;
 const attribution=reference.source?'<aside class="library-attribution"><p>Solution by <a href="'+escape(reference.source.url)+'">'+escape(reference.source.author)+'</a>, shared under <a rel="license" href="'+escape(reference.source.licenseURL)+'">'+escape(reference.source.license)+'</a>. '+escape(reference.source.changes)+'</p><p>Reference implementation; not submitted to the LeetCode judge by Getpath.</p></aside>':'<p class="public-note">Getpath reference implementation. Local checks are documented with the source; this is not a LeetCode acceptance claim.</p>';
 return '<nav class="solution-learning-actions" aria-label="Learn this solution"><a data-google-ai data-solution-context="/'+escape(libraryPath(item))+'" href="https://www.google.com/aimode?q='+encodeURIComponent('Explain '+item.title+' using the supplied '+language+' reference solution. Teach the reasoning, dry run, complexity and edge cases.')+'">Google AI Mode ↗</a><a href="https://www.youtube.com/results?search_query='+encodeURIComponent(item.title+' '+language+' solution explanation')+'" target="_blank" rel="noopener noreferrer">YouTube ↗</a></nav><p class="library-problem-reference"><a href="'+escape(item.url)+'">Original problem · LeetCode ↗</a></p>'+
 '<section class="public-content-section" id="approach"><h2>'+escape(reference.approach||'Approach')+'</h2>'+referenceMarkdown(reference.explanation)+'</section>'+
 '<section class="public-content-section" id="implementation"><h2>'+language+' implementation</h2>'+
 (reference.language==='java'?'<p class="public-note">Java implementation. Node and interface types follow the original judge contract.</p>':'<p class="public-note">This problem uses '+language+' in its original judge; the implementation retains that required language.</p>')+
 '<pre class="public-code" data-language="'+language+'"><code>'+escape(reference.code)+'</code></pre></section>'+attribution;
}
