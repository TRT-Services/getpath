/** Personal totals use unique source IDs. Applications never count as solved questions. */
export function progressOverview({items,getProgress,profile={},directory=[],bank,streak=0}){
 const parents=new Set(items.map(item=>item.parentTopicId).filter(Boolean));
 const count=scope=>({done:scope.filter(item=>getProgress(item.id).solved).length,total:scope.length});
 const topics=items.filter(item=>item.type!=='problem'&&!parents.has(item.id));
 const fullstack=count(topics.filter(item=>item.collections.includes('fullstack')));
 const solving=count(topics.filter(item=>!item.collections.includes('fullstack')));
 const coding=count(items.filter(item=>item.type==='problem'));
 const interview={done:Object.entries(profile.interviewChecks||{}).filter(([id,entry])=>entry.checked&&bank?.byId.has(id)).length,total:bank?.total||0};
 const applications={done:directory.filter(record=>profile.applications?.[record.id]?.checked).length,total:directory.length};
 return {fullstack,solving,coding,interview,applications,streak};
}
export function renderProgressOverview(summary){
 const number=value=>Number(value||0).toLocaleString();
 const ring=(id,label)=>{const stat=summary[id],percent=stat.total?Math.min(100,Math.max(0,stat.done/stat.total*100)):0,text=percent>0&&percent<1?'&lt;1%':Math.round(percent)+'%';return '<div class="metric-ring"><svg viewBox="0 0 80 80" role="img" aria-label="'+label+': '+number(stat.done)+' of '+number(stat.total)+' completed"><circle class="metric-ring-track" cx="40" cy="40" r="32"/><circle class="metric-ring-fill" cx="40" cy="40" r="32" pathLength="100" stroke-dasharray="'+percent+' 100" transform="rotate(-90 40 40)"/></svg><span aria-hidden="true">'+text+'</span></div>';};
 const recent=Array.from({length:7},(_,index)=>{const date=new Date();date.setDate(date.getDate()-6+index);const day=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');return {day,count:summary.contributions?.[day]?.total||0};}),max=Math.max(1,...recent.map(day=>day.count));
 const bars='<svg class="metric-sparkline" viewBox="0 0 90 56" role="img" aria-label="Recorded activity over the last seven days">'+recent.map((day,index)=>'<rect x="'+(index*13)+'" y="'+(52-Math.max(2,day.count/max*44))+'" width="8" height="'+Math.max(2,day.count/max*44)+'" rx="2" class="'+(day.count?'active':'')+'"><title>'+day.day+': '+day.count+' recorded actions</title></rect>').join('')+'</svg>';
 return '<div class="global-progress-grid">'+[['fullstack','Full Stack topics'],['solving','Problem Solving topics'],['coding','Coding problems solved'],['interview','Interview questions practiced'],['applications','Companies applied']].map(([id,label])=>'<div class="global-progress-metric" data-progress-metric="'+id+'"><div class="metric-copy"><span>'+label+'</span><strong data-progress-value="'+id+'">'+number(summary[id].done)+'</strong><small>of '+number(summary[id].total)+'</small></div>'+ring(id,label)+'</div>').join('')+'<div class="global-progress-metric"><div class="metric-copy"><span>Learning streak</span><strong>'+number(summary.streak)+'</strong><small>'+(summary.streak===1?'day':'days')+'</small></div><div class="metric-recent">'+bars+'<small>Last 7 days</small></div></div></div>'+(summary.books?'<p class="library-progress-summary"><a href="/learn/">Your library</a> · <strong>'+number(summary.books.completed)+'</strong> books finished · '+number(summary.books.started)+' started · '+number(summary.books.notes)+' notes · '+number(summary.books.highlights)+' highlights · '+number(summary.books.minutes)+' min read. Saved on this device.</p>':'');
}
