import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { leadSchema, sendLead, type Config } from './core.js';
const env=z.object({ PUBLIC_ORIGIN:z.url(), LEAD_PROVIDER:z.enum(['telegram','amocrm','bitrix24']), PORT:z.coerce.number().int().min(1).max(65535).default(8787), DATA_DIR:z.string().default('./data'), TRUST_LOCAL_PROXY:z.enum(['true','false']).default('false') }).parse(process.env);
const origin=new URL(env.PUBLIC_ORIGIN).origin;
const config:Config={ provider:env.LEAD_PROVIDER, telegramToken:process.env.TELEGRAM_BOT_TOKEN, telegramChat:process.env.TELEGRAM_CHAT_ID, amoOrigin:process.env.AMO_ORIGIN, amoToken:process.env.AMO_ACCESS_TOKEN, bitrixWebhook:process.env.BITRIX_WEBHOOK_URL };
if (config.provider==='telegram' && (!config.telegramToken || !config.telegramChat)) throw new Error('Set Telegram credentials');
if (config.provider==='amocrm' && (!config.amoOrigin || !config.amoToken)) throw new Error('Set amoCRM credentials');
if (config.provider==='bitrix24' && !config.bitrixWebhook) throw new Error('Set Bitrix credentials');
mkdirSync(resolve(env.DATA_DIR),{ recursive:true, mode:0o700 });
const db=new DatabaseSync(resolve(env.DATA_DIR,'leads.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, hash TEXT NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, receipt TEXT); UPDATE jobs SET status='needs_attention' WHERE status='processing';`);
const limits=new Map<string,{count:number,until:number}>();
const server=createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json'); res.setHeader('Cache-Control','no-store');
  const reply=(code:number,data:unknown)=>{ res.writeHead(code);res.end(JSON.stringify(data)); };
  if(req.method!=='POST'||req.url!=='/api/leads') return reply(404,{error:'not_found'});
  if(req.headers.origin!==origin) return reply(403,{error:'origin'});
  if(!req.headers['content-type']?.startsWith('application/json')) return reply(415,{error:'content_type'});
  const now=Date.now();
  for(const [key,value] of limits) if(value.until<now) limits.delete(key);
  // Trust only a local reverse proxy that REPLACES this header, never an internet-facing listener.
  const ip=env.TRUST_LOCAL_PROXY==='true' ? String(req.headers['x-forwarded-for']||req.socket.remoteAddress) : String(req.socket.remoteAddress);
  if(!limits.has(ip)&&limits.size>=10000) return reply(429,{error:'rate_limit'});
  const limit=limits.get(ip)||{count:0,until:now+60000}; limit.count++;limits.set(ip,limit);
  if(limit.count>10) return reply(429,{error:'rate_limit'});
  try {
    let size=0;const parts:Buffer[]=[];
    for await(const chunk of req){size+=chunk.length;if(size>8192)return reply(413,{error:'too_large'});parts.push(Buffer.from(chunk));}
    const lead=leadSchema.parse(JSON.parse(Buffer.concat(parts).toString('utf8')));
    const payload=JSON.stringify(lead);const hash=createHash('sha256').update(payload).digest('hex');
    const existing=db.prepare('SELECT hash FROM jobs WHERE id=?').get(lead.requestId);
    if(existing && existing.hash!==hash)return reply(409,{error:'id_conflict'});
    db.prepare("INSERT OR IGNORE INTO jobs(id,hash,payload,status,created) VALUES(?,?,?,'pending',?)").run(lead.requestId,hash,payload,now);
    return reply(202,{status:'accepted',requestId:lead.requestId});
  }catch(error){
    if(error instanceof z.ZodError || error instanceof SyntaxError) return reply(400,{error:'invalid_request'});
    console.error(JSON.stringify({event:'lead_storage_unavailable'}));
    return reply(503,{error:'unavailable'});
  }
});
let busy=false;
const timer=setInterval(async()=>{
  if(busy)return;busy=true;
  try {
    const job=db.prepare("SELECT id,payload FROM jobs WHERE status='pending' ORDER BY created LIMIT 1").get();
    if(!job)return;
    db.prepare("UPDATE jobs SET status='processing' WHERE id=?").run(String(job.id));
    try {
      const receipt=await sendLead(leadSchema.parse(JSON.parse(String(job.payload))),config);
      db.prepare("UPDATE jobs SET status='delivered',receipt=? WHERE id=?").run(receipt,String(job.id));
    }catch{
      db.prepare("UPDATE jobs SET status='needs_attention' WHERE id=?").run(String(job.id));
      console.error(JSON.stringify({event:'lead_needs_attention',id:job.id}));
    }
  } finally {busy=false;}
},500);
server.requestTimeout=15000;server.headersTimeout=10000;
server.listen(env.PORT,'127.0.0.1',()=>console.log('Lead gateway listening on localhost'));
function shutdown(){clearInterval(timer);server.close(()=>{const drain=setInterval(()=>{if(!busy){clearInterval(drain);db.close();process.exit(0);}},50);});}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
