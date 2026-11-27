import {localDate} from './store.js';
const number=value=>Number(value||0).toLocaleString();
const validDay=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&localDate(new Date(value+'T12:00:00'))===value;

/** Count unique recorded checks, with no fabricated history or cross-category duplicates. */
export function buildContributions({activity={},profile={},items=[],bank,directory=[],today=localDate()}){
 const known=new Set(items.map(item=>item.id)),companies=new Set(directory.map(record=>record.id)),days={};
 const add=(day,id,kind)=>{if(!validDay(day)||day>today)return;const entry=days[day]||={ids:new Set(),learning:0,interview:0,applications:0,total:0};if(entry.ids.has(id))return;entry.ids.add(id);entry[kind]++;entry.total++;};
 for(const [day,ids]of Object.entries(activity))if(Array.isArray(ids))for(const id of ids)if(known.has(id))add(day,id,'learning');
 for(const [field,kind,allowed]of [['interviewChecks','interview',id=>bank?.byId.has(id)],['applications','applications',id=>companies.has(id)]]){
  for(const [id,record]of Object.entries(profile[field]||{}))if(record.checked&&Number.isFinite(record.updatedAt)&&record.updatedAt>0&&allowed(id))add(localDate(new Date(record.updatedAt)),id,kind);
 }
 return Object.fromEntries(Object.entries(days).map(([day,{ids,...totals}])=>[day,totals]));
}
export function contributionCalendar(year,days={},today=localDate()){
 const currentYear=Number(today.slice(0,4));if(!Number.isInteger(year)||year<2000||year>currentYear)year=currentYear;
 const first=new Date(year,0,1,12),offset=(first.getDay()+6)%7,daysInYear=Math.round((new Date(year+1,0,1,12)-first)/86400000),weeks=Math.ceil((offset+daysInYear)/7),cells=[];
 const months=[];for(let month=0;month<12;month++){const date=new Date(year,month,1,12),index=Math.round((date-first)/86400000);months.push({label:date.toLocaleDateString('en',{month:'short'}),column:Math.floor((offset+index)/7)+1});}
 let total=0,activeDays=0,bestDay=0;
 for(let index=0;index<weeks*7;index++){
  const date=new Date(year,0,1-offset+index,12),day=localDate(date),inside=date.getFullYear()===year,future=day>today,entry=inside&&!future?days[day]:null,count=entry?.total||0;
  if(count){total+=count;activeDays++;bestDay=Math.max(bestDay,count);}
  cells.push({day,inside,future,count,level:count===0?0:count<3?1:count<6?2:count<10?3:4,learning:entry?.learning||0,interview:entry?.interview||0,applications:entry?.applications||0});
 }
 return {year,weeks,cells,months,total,activeDays,bestDay};
}
export function renderContributionCalendar(days={},selectedYear=new Date().getFullYear()){
 const current=new Date().getFullYear(),years=[...new Set([current,...Object.keys(days).filter(validDay).map(day=>Number(day.slice(0,4))).filter(year=>year>=2000&&year<=current)])].sort((a,b)=>b-a);
 const calendar=contributionCalendar(years.includes(selectedYear)?selectedYear:current,days);
 const dayLabel=cell=>new Date(cell.day+'T12:00:00').toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'})+': '+number(cell.count)+' recorded actions · '+cell.learning+' learned / solved, '+cell.interview+' interview, '+cell.applications+' applications';
 return '<section class="contribution-panel" aria-labelledby="contribution-title"><div class="contribution-heading"><div><h3 id="contribution-title">Contribution calendar</h3><p>'+number(calendar.total)+' recorded actions · '+calendar.activeDays+' active '+(calendar.activeDays===1?'day':'days')+'</p></div><label>Year<select id="contribution-year">'+years.map(year=>'<option '+(year===calendar.year?'selected':'')+'>'+year+'</option>').join('')+'</select></label></div><div class="contribution-scroll" tabindex="0" role="region" aria-label="Contribution calendar; scroll horizontally on smaller screens"><div class="contribution-chart" style="--weeks:'+calendar.weeks+'"><div class="contribution-months">'+calendar.months.map(month=>'<span style="grid-column:'+month.column+' / span 3">'+month.label+'</span>').join('')+'</div><div class="contribution-grid-wrap"><div class="contribution-weekdays" aria-hidden="true"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span>Sun</span></div><div class="contribution-grid">'+calendar.cells.map(cell=>!cell.inside?'<span class="contribution-day outside"></span>':'<button class="contribution-day" data-level="'+cell.level+'" data-contribution-date="'+cell.day+'" data-contribution-label="'+dayLabel(cell)+'" '+(cell.future?'disabled':'')+' title="'+dayLabel(cell)+'" aria-label="'+dayLabel(cell)+'"></button>').join('')+'</div></div></div></div><div class="contribution-footer"><p id="contribution-detail" aria-live="polite">Select a day to see its activity.</p><div class="contribution-legend" aria-label="Activity intensity: less to more"><span>Less</span>'+[0,1,2,3,4].map(level=>'<i data-level="'+level+'"></i>').join('')+'<span>More</span></div></div><p class="contribution-note">Learning history, plus interview and application checks on their saved dates.</p></section>';
}
