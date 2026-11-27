import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const read=async path=>JSON.parse(await readFile(new URL('../dsa/'+path,import.meta.url),'utf8'));
const key=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const slug=value=>String(value).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const aliases={Meta:['Facebook','Facebook/Meta','Meta (Facebook)'], 'Walmart Labs':['Walmart'], 'J.P. Morgan':['JPMorganChase'],HCL:['HCLTech'],LTI:['LTIMindtree / LTM'],MindTree:['LTIMindtree / LTM']};
export async function buildCompanyDirectory(){
 const [raw,catalog,sources]=await Promise.all([read('companies.json'),read('data/catalog.json'),read('data/career-sources.json')]);
 const names=new Set(raw.companies.map(company=>company.name));
 for(const item of catalog.items)for(const name of item.companies)if(name!=='Facebook/Meta')names.add(name);
 const records=[...names].sort((a,b)=>a.localeCompare(b)).map(company=>{
  const candidates=new Set([company,...(aliases[company]||[])].map(key));
  const source=sources.records.find(record=>[record.company,...(record.aliases||[])].some(name=>candidates.has(key(name))));
  const careerPage=source?.careerPage||null,careerSearch='https://www.google.com/search?q='+encodeURIComponent('"'+company+'" official careers jobs');
  return {id:'career-link:'+slug(company),kind:'career-link',title:company+' careers',company,aliases:[...new Set([...(aliases[company]||[]),...(source?.aliases||[])])],description:company+' careers and company question progress',tags:['careers','company',company],careerPage,careerSearch,url:careerPage||careerSearch,verificationStatus:source?.verificationStatus||'not-yet-verified',lastVerified:source?.lastVerified||null,sources:source?.sources||[],sourceLabel:'Company names from the original archive',hiringPattern:null,eligibility:null,interviewProcess:null,requiredSkills:null,action:{type:'career',company}};
 });
 const result={id:'career-links',title:'Company careers',kind:'career-link',description:'Every company in the supplied archive. Official links are distinguished from career searches.',sourceCompanyCount:raw.companies.length,records};
 await writeFile(new URL('../dsa/data/ecosystem/career-links.json',import.meta.url),JSON.stringify(result,null,2)+'\n');return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const data=await buildCompanyDirectory();console.log(JSON.stringify({companies:data.records.length,officialLinks:data.records.filter(r=>r.careerPage).length,careerSearches:data.records.filter(r=>!r.careerPage).length}));}
