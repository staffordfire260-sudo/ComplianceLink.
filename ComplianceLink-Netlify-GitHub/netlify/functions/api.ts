import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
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
  if (route === '/api/health' || route === '/health') return {statusCode:200, headers:{'content-type':'application/json'}, body:JSON.stringify({ok:true, storageConfigured:!!(process.env.FIREBASE_SERVICE_ACCOUNT_JSON && process.env.FIREBASE_STORAGE_BUCKET && process.env.JWT_SECRET)})};
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || !process.env.FIREBASE_SERVICE_ACCOUNT_JSON || !process.env.FIREBASE_STORAGE_BUCKET) return json(503,'Backend configuration incomplete. Set Firebase credentials, storage bucket and JWT_SECRET in Netlify.');
  try {
    const app = getApps()[0] || initializeApp({credential:cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)),storageBucket:process.env.FIREBASE_STORAGE_BUCKET});
    const bucket = getStorage(app).bucket();
    const prefix = 'compliancelink-netlify-v1/';
    const stateFile = bucket.file(prefix+'private/state.json');
    let generation: string|number = 0;
    let state:any = empty();
    try {
      const [meta] = await stateFile.getMetadata();
      generation = meta.generation!;
      const [bytes] = await bucket.file(prefix+'private/state.json',{generation:Number(generation)}).download();
      state = JSON.parse(bytes.toString('utf8'));
    } catch(e:any) { if (Number(e.code)!==404 || generation!==0) throw e; }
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
        try { await bucket.file(prefix+'attachments/'+name).download({destination:path.join(process.env.REPORT_UPLOAD_DIR!,name)}); }
        catch(e:any) {if(Number(e.code)!==404) throw e;}
      }
    }
    const handler = serverless(expressApp,{binary:['application/pdf','image/*','application/octet-stream']});
    const response = await handler({...event,path:route,rawUrl:undefined},context);
    if(response.statusCode < 400) {
      const after = JSON.stringify(dbInstance.snapshot());
      if(after!==before) {
        for(const name of fs.readdirSync(process.env.REPORT_UPLOAD_DIR!)) {
          if(!dbInstance.snapshot().reports.some(r=>r.fileName===name)) continue;
          if(match) continue;
          await bucket.upload(path.join(process.env.REPORT_UPLOAD_DIR!,name),{destination:prefix+'attachments/'+name,preconditionOpts:{ifGenerationMatch:0}});
        }
        await stateFile.save(after,{contentType:'application/json',resumable:false,preconditionOpts:{ifGenerationMatch:generation}});
      }
    }
    return response;
  } catch(e:any) {
    console.error('FireScan backend failure',e.code || e.name);
    return Number(e.code)===412 ? json(409,'Another update was saved first. Refresh and retry.') : json(503,'Persistent backend unavailable. No successful save was confirmed.');
  }
}
export const handler = (event:any,context:any) => {
  const result = queue.then(()=>run(event,context));
  queue = result.then(()=>{},()=>{});
  return result;
};
