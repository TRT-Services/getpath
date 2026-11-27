const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const headingId=value=>String(value).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function inline(text){
 const pattern=/`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^\s)]+)\)/g;let html='',start=0;
 for(const match of text.matchAll(pattern)){
  html+=escape(text.slice(start,match.index));
  if(match[1])html+='<code>'+escape(match[1])+'</code>';
  else if(match[2])html+='<strong>'+escape(match[2])+'</strong>';
  else{let safe='';try{const url=new URL(match[4],'https://learning.tecresearch.me');if(['https:','http:'].includes(url.protocol))safe=match[4];}catch{}html+=safe?'<a href="'+escape(safe)+'">'+escape(match[3])+'</a>':escape(match[3]);}
  start=match.index+match[0].length;
 }
 return html+escape(text.slice(start));
}
/** Deliberately small Markdown subset. Raw HTML is always displayed as text. */
export function renderTextbookMarkdown(source){
 const lines=source.replace(/\r\n/g,'\n').split('\n'),headings=[],ids=new Map();let html='',section=false;
 const cells=line=>line.trim().replace(/^\||\|$/g,'').split('|').map(value=>value.trim());
 for(let i=0;i<lines.length;){
  const line=lines[i];if(!line.trim()||/^# /.test(line)){i++;continue;}
  if(/^```/.test(line)){
   const language=line.slice(3).trim(),body=[];i++;while(i<lines.length&&!/^```/.test(lines[i]))body.push(lines[i++]);if(i===lines.length)throw new Error('Unclosed code fence');i++;
   if(language==='text')html+='<figure class="textbook-diagram"><pre>'+escape(body.join('\n'))+'</pre></figure>';
   else html+='<pre class="public-code" data-language="'+escape(language)+'"><code>'+escape(body.join('\n'))+'</code></pre>';
   continue;
  }
  const heading=line.match(/^(#{2,4}) (.+)$/);
  if(heading){const level=heading[1].length,base=headingId(heading[2]),occurrence=(ids.get(base)||0)+1;ids.set(base,occurrence);const id=base+(occurrence>1?'-'+occurrence:'');headings.push({id,title:heading[2],level});if(level===2){if(section)html+='</section>';html+='<section class="public-content-section textbook-section" id="'+id+'"><h2>'+inline(heading[2])+'</h2>';section=true;}else html+='<h'+level+' id="'+id+'">'+inline(heading[2])+'</h'+level+'>';i++;continue;}
  if(line.startsWith('|')&&/^\|[\s:|-]+\|\s*$/.test(lines[i+1]||'')){
   const header=cells(line);i+=2;const rows=[];while(i<lines.length&&lines[i].startsWith('|'))rows.push(cells(lines[i++]));
   html+='<div class="textbook-table-wrap"><table><thead><tr>'+header.map(cell=>'<th scope="col">'+inline(cell)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+inline(cell)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';continue;
  }
  const list=line.match(/^(\d+\. |[-*] )(.+)$/);
  if(list){const ordered=/^\d/.test(list[1]),tag=ordered?'ol':'ul',entries=[];while(i<lines.length){const item=lines[i].match(ordered?/^\d+\. (.+)$/:/^[-*] (.+)$/);if(!item)break;entries.push(item[1]);i++;}html+='<'+tag+'>'+entries.map(item=>'<li>'+inline(item)+'</li>').join('')+'</'+tag+'>';continue;}
  const paragraph=[];while(i<lines.length&&lines[i].trim()&&!/^#{2,4} |^```|^\||^\d+\. |^[-*] /.test(lines[i]))paragraph.push(lines[i++]);
  if(!paragraph.length){paragraph.push(lines[i++]);}html+='<p>'+inline(paragraph.join(' '))+'</p>';
 }
 if(section)html+='</section>';return {html,headings};
}
