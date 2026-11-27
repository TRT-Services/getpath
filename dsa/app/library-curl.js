// A deformable paper surface. Pointer displacement controls the fold continuously;
// release velocity decides whether the leaf settles forward or returns to its binding.
export function curlPoint(x,y,width,height,progress,corner=.5){
 const radius=Math.max(1,width*.095*Math.sin(Math.PI*progress));
 const slope=(corner-.5)*.25*Math.sin(Math.PI*progress);
 const hinge=width*(1-2*progress)+(y-height/2)*slope;
 const distance=x-hinge;
 if(distance<=0)return {x,y,z:0,back:false};
 const angle=Math.min(Math.PI,distance/radius),tail=Math.max(0,distance-Math.PI*radius);
 return {x:hinge+Math.sin(angle)*radius-tail,y:y+(height/2-y)*Math.sin(angle)*.015,z:radius*(1-Math.cos(angle)),back:angle>Math.PI/2};
}
export const PAGE_TURN_CONFIG=Object.freeze({distance:.4,velocity:.45,cooldown:180,wheelQuiet:260});
export function curlRelease(distance,velocity){return distance>=PAGE_TURN_CONFIG.distance||velocity>=PAGE_TURN_CONFIG.velocity;}
export function createPageTurnState({now=()=>performance.now(),cooldown=PAGE_TURN_CONFIG.cooldown,onChange=()=>{}}={}){
 let state='IDLE',until=0;
 const set=next=>{state=next;onChange(next);};
 const current=()=>{if(state==='PAGE_SETTLED'&&now()>=until)set('IDLE');return state;};
 return {get state(){return current();},start(){if(current()!=='IDLE')return false;set('PAGE_DRAGGING');return true;},release(){if(state!=='PAGE_DRAGGING')return false;set('PAGE_RELEASED');return true;},animate(){if(state!=='PAGE_RELEASED')return false;set('PAGE_ANIMATING');return true;},settle(){until=now()+cooldown;set('PAGE_SETTLED');},cancel(){until=now()+cooldown;set('PAGE_SETTLED');}};
}

export function mountPageCurl({paper,flow,canTurn,commit,columns,disabled=()=>false}){
 let gesture,leaf,context,snapshot,preview,frame,progress=0,direction=1,corner=.5,generation=0,prepared,animationToken=0,animationResolve,unlockTimer;
 const lock=createPageTurnState({onChange:state=>paper.dataset.pageTurnState=state});paper.dataset.pageTurnState='IDLE';
 const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const styles=()=>[...document.styleSheets].map(sheet=>{try{return [...sheet.cssRules].map(rule=>rule.cssText).join('\n');}catch{return '';}}).join('\n');
 async function prepare(){
  const token=++generation,rect=paper.getBoundingClientRect(),clone=paper.cloneNode(true);
  clone.querySelectorAll('.book-curl,.book-curl-underlay,.book-note-layer').forEach(node=>node.remove());
  clone.style.cssText=paper.style.cssText+';width:'+rect.width+'px;height:'+rect.height+'px;margin:0;box-sizing:border-box;box-shadow:none;';
  clone.classList.add('curl-snapshot');
  const originalStyle=getComputedStyle(paper),vars=['--paper','--paper-ink','--paper-line','--reading-size','--book-font','--editor-bg','--editor-ink','--reading-leading','--reading-margin'];
  vars.forEach(key=>clone.style.setProperty(key,originalStyle.getPropertyValue(key)));
  const clonedFlow=clone.querySelector('.book-flow');clonedFlow.style.width=flow.clientWidth+'px';clonedFlow.style.height=flow.clientHeight+'px';
  const html=document.createElement('div');html.setAttribute('xmlns','http://www.w3.org/1999/xhtml');html.setAttribute('data-theme',document.documentElement.dataset.theme||'light');html.append(clone);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+rect.width+'" height="'+rect.height+'"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>'+styles().replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</style>'+new XMLSerializer().serializeToString(html)+'</div></foreignObject></svg>';
  const image=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});if(token===generation){prepared={image,width:rect.width,height:rect.height};paper.dataset.curlTexture='ready';}}catch{if(token===generation){prepared=null;paper.dataset.curlTexture='unavailable';}}finally{URL.revokeObjectURL(url);}
 }
 function cleanup(){cancelAnimationFrame(frame);leaf?.remove();preview?.remove();leaf=null;preview=null;paper.classList.remove('is-curling');progress=0;}
 function begin(dir,y){
  if(disabled()||!canTurn(dir)||!lock.start())return false;
  direction=dir;corner=y;progress=0;
  if(reduce())return true;
  const rect=paper.getBoundingClientRect();leaf=document.createElement('canvas');leaf.className='book-curl';leaf.setAttribute('aria-hidden','true');
  const scale=Math.min(devicePixelRatio||1,1.5);leaf.width=Math.round(rect.width*scale);leaf.height=Math.round(rect.height*scale);context=leaf.getContext('2d');context.scale(scale,scale);
  snapshot=prepared;paper.append(leaf);paper.classList.add('is-curling');
  // A single bounded clone supplies the exposed next leaf; no DOM work per frame.
  preview=flow.cloneNode(true);preview.className='book-flow book-curl-preview';preview.inert=true;preview.setAttribute('aria-hidden','true');preview.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
  preview.style.width=flow.clientWidth+'px';preview.style.height=flow.clientHeight+'px';preview.style.left=getComputedStyle(paper).paddingLeft;preview.style.top=getComputedStyle(paper).paddingTop;
  // The preview is clipped in the paper's coordinate space by a fixed wrapper.
  const previewFrame=document.createElement('div');previewFrame.className='book-curl-underlay';previewFrame.inert=true;previewFrame.setAttribute('aria-hidden','true');previewFrame.style.clipPath=columns()===2?(dir>0?'inset(0 0 0 50%)':'inset(0 50% 0 0)'):'none';
  const current=new DOMMatrixReadOnly(getComputedStyle(flow).transform).m41,gap=parseFloat(getComputedStyle(flow).columnGap)||48;
  preview.style.transform='translateX('+(current-dir*(flow.clientWidth+gap))+'px)';previewFrame.append(preview);paper.insertBefore(previewFrame,leaf);preview=previewFrame;draw();return true;
 }
 function draw(){
  if(!leaf)return;const rect=paper.getBoundingClientRect(),width=rect.width,height=rect.height,dual=columns()===2,w=dual?width/2:width,origin=dual?width/2:direction>0?0:width;
  context.clearRect(0,0,width,height);context.save();context.translate(origin,0);context.scale(direction,1);
  const paperColor=getComputedStyle(paper).getPropertyValue('--paper').trim()||'#fffdf7';
  context.fillStyle=paperColor;context.fillRect(0,0,w,height);
  // Reveal the neighbouring content underneath as the outer edge moves.
  const edge=curlPoint(w,height/2,w,height,progress,corner).x;
  context.clearRect(Math.max(0,edge),0,w-Math.max(0,edge),height);
  const strips=32;
  for(let i=0;i<strips;i++){
   const x=i*w/strips,x2=(i+1)*w/strips,a=curlPoint(x,0,w,height,progress,corner),b=curlPoint(x2,0,w,height,progress,corner),bottom=curlPoint(x,height,w,height,progress,corner),span=b.x-a.x;
   if(Math.abs(span)<.1)continue;
   context.save();context.transform(span/(x2-x),(b.y-a.y)/(x2-x),(bottom.x-a.x)/height,(bottom.y-a.y)/height,a.x,a.y);
   if(snapshot&&!a.back){const sx=direction>0?(dual?w:0)+x:(dual?w:width)-x2;context.drawImage(snapshot.image,sx* snapshot.width/width,0,(x2-x)*snapshot.width/width,snapshot.height,0,0,x2-x+.7,height);}
   else{context.fillStyle=paperColor;context.fillRect(0,0,x2-x+1,height);}
   context.fillStyle='rgba(62,47,25,'+(a.back?.09:Math.min(.23,a.z/w*.8))+')';context.fillRect(0,0,x2-x+1,height);context.restore();
  }
  const hinge=w*(1-2*progress);context.shadowColor='rgba(25,25,18,.25)';context.shadowBlur=18*Math.sin(Math.PI*progress);context.fillStyle='rgba(50,40,24,.035)';context.fillRect(hinge-1,0,2,height);context.restore();
  paper.dataset.curlProgress=progress.toFixed(3);
 }
 function unlockLater(){clearTimeout(unlockTimer);unlockTimer=setTimeout(()=>{void lock.state;},PAGE_TURN_CONFIG.cooldown+2);}
 async function settle(advance){
  if(!lock.release())return;lock.animate();const token=++animationToken;
  const start=progress,target=advance?1:0,startTime=performance.now(),duration=reduce()?0:Math.max(140,340*Math.abs(target-start));
  await new Promise(resolve=>{animationResolve=resolve;const tick=now=>{if(token!==animationToken){resolve();return;}const t=duration?Math.min(1,(now-startTime)/duration):1;progress=start+(target-start)*(1-Math.pow(1-t,3));draw();if(t<1)frame=requestAnimationFrame(tick);else resolve();};tick(startTime);});
  animationResolve=null;if(token!==animationToken)return;
  try{if(advance)await commit(direction);}finally{if(token===animationToken){cleanup();lock.settle();unlockLater();void prepare();}}
 }
 async function turn(dir){if(gesture)return;if(begin(dir,.85))await settle(true);}

 paper.addEventListener('pointerdown',event=>{
  if(disabled()||lock.state!=='IDLE'||gesture||event.isTrusted&&!event.isPrimary||event.button!==0||event.target.closest('a,button,input,select,textarea,pre')||getSelection()?.toString())return;
  const box=paper.getBoundingClientRect(),x=event.clientX-box.left;
  if(event.pointerType==='mouse'&&x>56&&x<box.width-56)return;
  gesture={id:event.pointerId,x:event.clientX,y:event.clientY,last:event.clientX,time:event.timeStamp,startedAt:event.timeStamp,velocity:0,distance:0,started:false};
 });
 paper.addEventListener('pointermove',event=>{
  if(!gesture||gesture.id!==event.pointerId)return;const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
  if(!gesture.started){if(Math.abs(dy)>20&&Math.abs(dy)>Math.abs(dx)){gesture=null;return;}if(Math.abs(dx)<8)return;const box=paper.getBoundingClientRect();if(!begin(dx<0?1:-1,(gesture.y-box.top)/box.height)){gesture=null;return;}gesture.started=true;try{paper.setPointerCapture(event.pointerId);}catch{}getSelection()?.removeAllRanges();}
  event.preventDefault();const elapsed=Math.max(1,event.timeStamp-gesture.time);const velocity=Math.max(-3,Math.min(3,(gesture.last-event.clientX)*direction/elapsed));gesture.velocity=gesture.velocity*.35+velocity*.65;gesture.last=event.clientX;gesture.time=event.timeStamp;
  gesture.distance=Math.max(0,-dx*direction/(paper.clientWidth/(columns()===2?2:1)));progress=Math.max(0,Math.min(1,gesture.distance/1.45));draw();
 });
 const release=event=>{
  if(!gesture||gesture.id!==event.pointerId)return;const current=gesture;gesture=null;
  if(event.type==='pointercancel'){if(current.started)void settle(false);return;}
  if(!current.started){const dx=event.clientX-current.x,dy=event.clientY-current.y,elapsed=Math.max(1,event.timeStamp-current.startedAt),distance=Math.abs(dx)/(paper.clientWidth/(columns()===2?2:1));if(Math.abs(dx)>=8&&Math.abs(dx)>Math.abs(dy)*1.5&&curlRelease(distance,Math.abs(dx)/elapsed))void turn(dx<0?1:-1);return;}
  void settle(curlRelease(current.distance,event.timeStamp-current.time<100?current.velocity:0));
 };
 paper.addEventListener('pointerup',release);paper.addEventListener('pointercancel',release);
 let wheel=0,wheelTimer,wheelConsumed=false;
 paper.addEventListener('wheel',event=>{
  if(disabled()||Math.abs(event.deltaX)<Math.abs(event.deltaY)||event.target.closest('pre'))return;
  event.preventDefault();clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>{wheel=0;wheelConsumed=false;},PAGE_TURN_CONFIG.wheelQuiet);
  if(wheelConsumed)return;
  if(lock.state!=='IDLE'||gesture){wheelConsumed=true;return;}
  wheel+=event.deltaX;if(Math.abs(wheel)>=80){wheelConsumed=true;void turn(wheel>0?1:-1);}
 },{passive:false});
 document.addEventListener('library-page-change',()=>{if(lock.state==='IDLE')void prepare();});
 void prepare();return {turn,prepare,cancel:()=>{gesture=null;animationToken++;animationResolve?.();animationResolve=null;cleanup();lock.cancel();unlockLater();},get busy(){return lock.state!=='IDLE';},get state(){return lock.state;}};
}
