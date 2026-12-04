const CHUNK = 2 * 1024 * 1024;
function encode(bytes: Uint8Array) {
  let text = '';
  for(let i=0;i<bytes.length;i+=8192) text+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(text);
}
export async function uploadReport(endpoint: string, options: RequestInit) {
  const form = options.body as FormData;
  const file = form.get('reportFile');
  if (!(file instanceof File) || file.size <= CHUNK) return fetch(endpoint,options);
  const headers = new Headers(options.headers);
  if (!headers.has('Authorization') || endpoint.includes('/fire-prev/')) throw new Error('Large files require a signed-in contractor. Bureau uploads currently support up to 2 MB.');
  const id=crypto.randomUUID(), count=Math.ceil(file.size/CHUNK);
  headers.set('Content-Type','application/json');
  for(let index=0;index<count;index++) {
    const data=encode(new Uint8Array(await file.slice(index*CHUNK,(index+1)*CHUNK).arrayBuffer()));
    const res=await fetch('/api/report-chunk',{method:'POST',headers,body:JSON.stringify({id,index,data})});
    if(!res.ok) throw new Error('Document transfer failed at part '+(index+1)+'. Please retry.');
  }
  const fields: Record<string,string>={};
  form.forEach((v,k)=>{if(typeof v==='string') fields[k]=v;});
  headers.set('x-compliancelink-chunked','1');
  const mime=file.type || ({pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'} as Record<string,string>)[file.name.split('.').pop()?.toLowerCase()||''];
  return fetch(endpoint,{method:'POST',headers,body:JSON.stringify({id,count,size:file.size,name:file.name,mime,fields})});
}
export async function readReport(id:string) {
  const chunks: Uint8Array<ArrayBuffer>[]=[];
  let size=0,mime='',source='';
  for(let index=0;index===0||index*CHUNK<size;index++) {
    const res=await fetch(`/api/reports/download/${encodeURIComponent(id)}?part=${index}`);
    const data=await res.json();
    if(!res.ok) throw new Error(data.error||'Document retrieval failed');
    if(index===0) {size=data.size;mime=data.mime;source=data.source;}
    if(!Number.isInteger(size)||size<1||size>50*1024*1024||data.size!==size) throw new Error('Invalid document size');
    const bytes=Uint8Array.from(atob(data.data),c=>c.charCodeAt(0));
    if(bytes.length!==Math.min(CHUNK,size-index*CHUNK)) throw new Error('Incomplete document');
    chunks.push(bytes);
  }
  return {blob:new Blob(chunks,{type:mime}),mime,source};
}
