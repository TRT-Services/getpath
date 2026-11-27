import {inflateRawSync} from 'node:zlib';
/** Read selected files only. Archive names are never used as filesystem destinations. */
export function selectedZipEntries(archive,select){
 let end=archive.length-22;
 while(end>=Math.max(0,archive.length-65558)&&archive.readUInt32LE(end)!==0x06054b50)end--;
 if(end<0||archive.readUInt32LE(end)!==0x06054b50)throw new Error('Invalid ZIP directory');
 let offset=archive.readUInt32LE(end+16);const entries=archive.readUInt16LE(end+10),result=[];
 for(let i=0;i<entries;i++){
  if(archive.readUInt32LE(offset)!==0x02014b50)throw new Error('Invalid ZIP entry');
  const method=archive.readUInt16LE(offset+10),size=archive.readUInt32LE(offset+20),expected=archive.readUInt32LE(offset+24),length=archive.readUInt16LE(offset+28),extra=archive.readUInt16LE(offset+30),comment=archive.readUInt16LE(offset+32),local=archive.readUInt32LE(offset+42);
  const path=archive.subarray(offset+46,offset+46+length).toString('utf8');offset+=46+length+extra+comment;if(!select(path))continue;
  if(expected>1000000||archive.readUInt32LE(local)!==0x04034b50)throw new Error('Invalid source entry');
  const start=local+30+archive.readUInt16LE(local+26)+archive.readUInt16LE(local+28),compressed=archive.subarray(start,start+size);
  const data=method===8?inflateRawSync(compressed,{maxOutputLength:1000000}):method===0?compressed:null;
  if(!data||data.length!==expected)throw new Error('Invalid extracted length');
  result.push({path,text:data.toString('utf8')});
 }
 return result;
}
