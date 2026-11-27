const normalize=value=>String(value??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/c\+\+/g,' cpp ').replace(/[^a-z0-9]+/g,' ').trim();
const text=value=>Array.isArray(value)?value.join(' '):value&&typeof value==='object'?Object.keys(value).join(' '):value||'';
const intents=new Set(['apply','application','applications','careers','career','jobs','job','hiring','vacancies','vacancy','at','in','for','to','the','find','show','me','please']);
const fields=new Set(['company','role','skill','location','source','applied']);
export function parseCareerQuery(query){
 const clauses=[];
 for(const [,negative,field,phrase,word] of String(query||'').matchAll(/(-?)(?:([a-z]+):)?(?:"([^"]+)"|(\S+))/gi)){
  const name=fields.has(field?.toLowerCase())?field.toLowerCase():'',value=normalize(phrase??word);
  if(!value||(!name&&!negative&&!phrase&&intents.has(value)))continue;
  clauses.push({negative:negative==='-',field:name,value,phrase:phrase!==undefined});
 }
 return clauses;
}
export function searchCareers(records,query,{application='all',source='all',isApplied=()=>false}={}){
 const clauses=parseCareerQuery(query),result=[];
 for(const record of records){
  const applied=isApplied(record.id),official=!!record.careerPage;
  if(application==='applied'&&!applied||application==='not-applied'&&applied||source==='official'&&!official||source==='search'&&official)continue;
  const fields={company:normalize([record.company,...(record.aliases||[])].join(' ')),role:normalize([record.role,record.title].join(' ')),skill:normalize(text(record.requiredSkills||record.skills)),location:normalize(text(record.location)),source:official?'official':'search',applied:applied?'yes true applied':'no false not applied'};
  const body=normalize(Object.values(fields).join(' ')+' '+text(record.description)+' '+text(record.tags));let score=0,matched=true;
  for(const clause of clauses){
   const haystack=clause.field?fields[clause.field]:body;
   const hit=clause.phrase?(' '+haystack+' ').includes(' '+clause.value+' '):clause.value.split(' ').every(token=>haystack.split(' ').some(word=>word===token||token.length>=3&&word.startsWith(token)));
   if(clause.negative?hit:!hit){matched=false;break;}
   if(!clause.negative)score+=fields.company===clause.value?100:fields.company.includes(clause.value)?40:fields.role.includes(clause.value)?20:4;
  }
  if(matched)result.push({record,score});
 }
 return result.sort((a,b)=>b.score-a.score||String(a.record.company||a.record.title).localeCompare(String(b.record.company||b.record.title))).map(entry=>entry.record);
}
