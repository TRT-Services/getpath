export function element(tag,text='',className=''){
 const node=document.createElement(tag);if(text)node.textContent=text;if(className)node.className=className;return node;
}
export function button(text,action,className=''){
 const node=element('button',text,className);node.type='button';if(action)node.addEventListener('click',action);return node;
}
export function readingDialog(title,{wide=false}={}){
 document.querySelector('.reading-dialog[open]')?.close();
 const dialog=element('dialog','','reading-dialog'+(wide?' reading-dialog-wide':'')),header=element('header'),heading=element('h2',title),id='reading-dialog-'+crypto.randomUUID();
 heading.id=id;dialog.setAttribute('aria-labelledby',id);header.append(heading,button('Close',()=>dialog.close(),'dialog-close'));
 const body=element('div','','reading-dialog-body');dialog.append(header,body);document.body.append(dialog);
 dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
 const account=readingAccount(),accountChanged=()=>{if(account!==readingAccount())dialog.close();};window.addEventListener('storage',accountChanged);
 dialog.addEventListener('close',()=>{window.removeEventListener('storage',accountChanged);dialog.remove();},{once:true});dialog.showModal();return {dialog,body};
}
export function announceReading(message){
 const status=document.querySelector('#book-status,#library-shelf-status');if(status)status.textContent=message;
}
import {readingAccount} from './library-state.js';
