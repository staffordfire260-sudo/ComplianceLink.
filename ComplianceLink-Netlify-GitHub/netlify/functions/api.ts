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
  if (route === '/api/health' || route === '/health') return {statusCode:200, headers:{'content-type':'application/json'}, body:JSON.stringify({ok:true, storageConfigured:!!(process.env.FIREBASE_SERVICE_ACCOUNT_JSON && process.env.FIREBASE_STORAGE_BUCKET && process.env.JWT_SECRET)})};
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return json(503,'Backend configuration incomplete. Set Firebase credentials and JWT_SECRET in Netlify.');
  let stage = 'credentials';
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
        try { await bucket().file(prefix+'attachments/'+name).download({destination:path.join(process.env.REPORT_UPLOAD_DIR!,name)}); }
        catch(e:any) {if(Number(e.code)!==404) throw e;}
      }
    }
    stage = 'application-request';
    const handler = serverless(expressApp,{binary:['application/pdf','image/*','application/octet-stream']});
    const response = await handler({...event,path:route,rawUrl:undefined},context);
    if(response.statusCode < 400) {
      const after = JSON.stringify(dbInstance.snapshot());
      if(after!==before) {
        if (Buffer.byteLength(after, 'utf8') > 900000) return json(507,'Application state limit reached; database migration required.');
        stage = 'attachment-write';
        for(const name of fs.readdirSync(process.env.REPORT_UPLOAD_DIR!)) {
          if(!dbInstance.snapshot().reports.some(r=>r.fileName===name)) continue;
          if(match) continue;
          await bucket().upload(path.join(process.env.REPORT_UPLOAD_DIR!,name),{destination:prefix+'attachments/'+name,preconditionOpts:{ifGenerationMatch:0}});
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
