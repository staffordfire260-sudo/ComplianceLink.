import { getStore, connectLambda } from '@netlify/blobs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import serverless from 'serverless-http';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'firescan-'));
process.env.FIRESCAN_SERVERLESS = '1';
process.env.FIRESCAN_DATA_DIR = path.join(root, 'data');
process.env.REPORT_UPLOAD_DIR = path.join(root, 'uploads');
const empty = () => ({companies: [], passwords: {}, panels: [], reports: [], ahjOfficials: [], ahjPasswords: {}});
const json = (statusCode: number, error: string) => ({statusCode, headers: {'content-type':'application/json','cache-control':'no-store'}, body: JSON.stringify({error})});
let queue = Promise.resolve();
async function run(event: any, context: any) {
  const original = event.path || '/';
  const route = original.replace(/^\/\.netlify\/functions\/api(?=\/|$)/, '/api');
  if (route === '/api/health' || route === '/health') return {statusCode:200, headers:{'content-type':'application/json'}, body:JSON.stringify({ok:true, storageConfigured:!!(process.env.FIREBASE_SERVICE_ACCOUNT_JSON && process.env.JWT_SECRET)})};
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return json(503,'Backend configuration incomplete. Set Firebase credentials and JWT_SECRET in Netlify.');
  let stage = 'credentials';
  let stagedKeys: string[] = [];
  try { if (event.blobs) connectLambda(event); } catch { /* modern runtime supplies context */ }
  const store = () => getStore({name:'compliancelink-report-files', consistency:'eventual'});
  const auth = () => {
    const token = (event.headers?.authorization || event.headers?.Authorization || '').replace(/^Bearer /i,'');
    const claims = jwt.verify(token, process.env.JWT_SECRET!) as any;
    if (!claims.id || claims.role === 'ahj') throw new Error('Contractor session required');
    return crypto.createHash('sha256').update(token).digest('hex');
  };
  const bodyBuffer = () => Buffer.from(event.body || '', event.isBase64Encoded ? 'base64' : 'utf8');
  const chunkSize = 2 * 1024 * 1024;
  const maxSize = 50 * 1024 * 1024;
  if (route === '/api/report-chunk' && event.httpMethod === 'POST') {
    try {
      const owner = auth();
      const {id,index,data} = JSON.parse(bodyBuffer().toString());
      if (!/^[a-f0-9-]{36}$/.test(id) || !Number.isInteger(index) || index<0 || index>=25 || typeof data!=='string' || data.length>Math.ceil(chunkSize/3)*4) return json(400,'Invalid upload chunk');
      const bytes = Buffer.from(data,'base64');
      if (!bytes.length || bytes.length>chunkSize) return json(400,'Invalid chunk size');
      await store().set(`pending/${owner}/${id}/${index}`, new Uint8Array(bytes));
      return {statusCode:200,body:'{"ok":true}'};
    } catch(e:any) { console.error('Chunk upload failure',e.code || e.name); return json(503,'Chunk upload failed; check session and storage.'); }
  }
  try {
    const app = getApps()[0] || initializeApp({credential:cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)),storageBucket:process.env.FIREBASE_STORAGE_BUCKET});
    stage = 'firestore-read';
    const firestore = getFirestore(app);
    const stateRef = firestore.collection('compliancelink_private').doc('state_v1');
    const snapshot = await stateRef.get();
    const revision = snapshot.exists ? snapshot.get('revision') : 0;
    const state = snapshot.exists ? JSON.parse(snapshot.get('payload')) : empty();
    if (!Number.isSafeInteger(revision)) throw new Error('Invalid state revision');
    const prefix = 'compliancelink-netlify-v1/';
    const bucket = () => {
      if (!process.env.FIREBASE_STORAGE_BUCKET) throw new Error('Storage bucket not configured');
      return getStorage(app).bucket();
    };
    stage = 'application-init';
    const {app: expressApp} = await import('../../server');
    const {dbInstance} = await import('../../server-db');
    fs.rmSync(process.env.REPORT_UPLOAD_DIR!, {recursive:true,force:true});
    fs.mkdirSync(process.env.REPORT_UPLOAD_DIR!,{recursive:true});
    dbInstance.replaceState(state);
    const before = JSON.stringify(dbInstance.snapshot());
    const match = route.match(/^\/api\/reports\/download\/([^/]+)$/);
    if (match) {
      const report = dbInstance.snapshot().reports.find(r=>r.id===decodeURIComponent(match[1]));
      if(report?.fileName && report.fileName !== 'mock_nj_fire_compliance_report.pdf') {
        const name = path.basename(report.fileName);
        stage = 'attachment-read';
        try { const data=await store().get('attachments/'+name,{type:'arrayBuffer'}); if(data) fs.writeFileSync(path.join(process.env.REPORT_UPLOAD_DIR!,name),Buffer.from(data)); else await bucket().file(prefix+'attachments/'+name).download({destination:path.join(process.env.REPORT_UPLOAD_DIR!,name)}); }
        catch(e:any) {if(Number(e.code)!==404) throw e;}
      }
    }
    stage = 'application-request';
    const marker = event.headers?.['x-compliancelink-chunked'];
    if (marker === '1') {
      if (event.httpMethod !== 'POST' || !/^\/api\/(reports\/direct-transfer|panels\/[^/]+\/reports)$/.test(route)) return json(400,'Unsupported chunked upload route');
      const owner = auth();
      const {id,count,size,name,mime,fields} = JSON.parse(bodyBuffer().toString());
      if (!/^[a-f0-9-]{36}$/.test(id) || !Number.isInteger(size) || size<1 || size>maxSize || count!==Math.ceil(size/chunkSize) || !fields || typeof fields!=='object' || typeof name!=='string' || !['application/pdf','image/jpeg','image/png','image/webp'].includes(mime)) return json(400,'Invalid upload manifest');
      const chunks: Buffer[] = [];
      for(let i=0;i<count;i++) {
        const key = `pending/${owner}/${id}/${i}`;
        const data = await store().get(key,{type:'arrayBuffer'});
        if (!data || data.byteLength!==Math.min(chunkSize,size-i*chunkSize)) return json(400,'Missing or invalid upload chunk');
        chunks.push(Buffer.from(data)); stagedKeys.push(key);
      }
      const boundary = 'cl-'+crypto.randomUUID();
      const parts: Buffer[] = [];
      for(const [key,value] of Object.entries(fields)) {
        if (!/^[a-zA-Z0-9_]+$/.test(key) || typeof value!=='string' || value.length>20000) return json(400,'Invalid report field');
        parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`));
      }
      const filename = path.basename(name).replace(/["\r\n\\]/g,'_');
      parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="reportFile"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`),...chunks,Buffer.from(`\r\n--${boundary}--\r\n`));
      const payload=Buffer.concat(parts);
      const headers={...event.headers}; delete headers['content-type']; delete headers['content-length'];
      event={...event,multiValueHeaders:undefined,headers:{...headers,'content-type':`multipart/form-data; boundary=${boundary}`,'content-length':String(payload.length)},body:payload.toString('base64'),isBase64Encoded:true};
    }
    const handler = serverless(expressApp,{binary:['application/pdf','image/jpeg','image/png','image/webp','application/octet-stream']});
    const response = await handler({...event,path:route,rawUrl:undefined},context);
    if(response.statusCode < 400) {
      const after = JSON.stringify(dbInstance.snapshot());
      if(after!==before) {
        if (Buffer.byteLength(after, 'utf8') > 900000) return json(507,'Application state limit reached; database migration required.');
        stage = 'attachment-write';
        for(const name of fs.readdirSync(process.env.REPORT_UPLOAD_DIR!)) {
          if(!dbInstance.snapshot().reports.some(r=>r.fileName===name)) continue;
          if(match) continue;
          await store().set('attachments/'+name,new Uint8Array(fs.readFileSync(path.join(process.env.REPORT_UPLOAD_DIR!,name))));
        }
        stage = 'firestore-write';
        await firestore.runTransaction(async tx => {
          const current = await tx.get(stateRef);
          if ((current.exists ? current.get('revision') : 0) !== revision) {
            throw Object.assign(new Error('Concurrent update'), {code:412});
          }
          tx.set(stateRef, {payload:after, revision:revision+1});
        });
      }
    }
    if(response.statusCode<400 && stagedKeys.length) await Promise.allSettled(stagedKeys.map(key=>store().delete(key)));
    if(match && response.statusCode===200 && event.queryStringParameters?.part!==undefined) {
      const index=Number(event.queryStringParameters.part);
      const bytes=Buffer.from(response.body,response.isBase64Encoded?'base64':'utf8');
      if(!Number.isInteger(index)||index<0||index*chunkSize>=bytes.length) return json(416,'Invalid document part');
      const part=bytes.subarray(index*chunkSize,(index+1)*chunkSize);
      return {statusCode:200,headers:{'content-type':'application/json','cache-control':'no-store'},body:JSON.stringify({data:part.toString('base64'),size:bytes.length,mime:response.headers?.['content-type'] || response.multiValueHeaders?.['content-type']?.[0],source:response.headers?.['x-document-source'] || response.multiValueHeaders?.['x-document-source']?.[0]})};
    }
    return response;
  } catch(e:any) {
    console.error('FireScan backend failure', stage, e.code || e.name);
    return Number(e.code)===412 ? json(409,'Another update was saved first. Refresh and retry.') : json(503,'Persistent backend unavailable. No successful save was confirmed.');
  }
}
export const handler = (event:any,context:any) => {
  const result = queue.then(()=>run(event,context));
  queue = result.then(()=>{},()=>{});
  return result;
};
