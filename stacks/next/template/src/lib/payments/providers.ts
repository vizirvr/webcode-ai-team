import { createHash,timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { type Receipt,receiptTotal,yookassaReceipt,tbankReceipt } from './receipt';
export type PaymentRequest={orderId:string;amountKopecks:number;idempotencyKey:string;returnUrl:string;receipt?:Receipt};
export type VerifiedPayment={id:string;orderId:string;amountKopecks:number;currency:'RUB';status:'pending'|'paid'|'cancelled'};
export type PaymentProvider={create(input:PaymentRequest):Promise<{id:string;url:string}>;verify(id:string):Promise<VerifiedPayment>};
export function rubles(kopecks:number){if(!Number.isSafeInteger(kopecks)||kopecks<=0)throw new Error('Invalid amount');return `${Math.floor(kopecks/100)}.${String(kopecks%100).padStart(2,'0')}`;}
export function fromRubles(value:string){if(!/^\d+\.\d{2}$/.test(value))throw new Error('Invalid decimal');const n=Number(value.replace('.',''));if(!Number.isSafeInteger(n)||n<=0)throw new Error('Invalid amount');return n;}
function safeUrl(value:string){const url=new URL(value);if(url.protocol!=='https:')throw new Error('Invalid confirmation URL');return url.href;}
export function yookassa(shop:string,secret:string,request:typeof fetch=fetch):PaymentProvider{
  const headers={'Content-Type':'application/json',Authorization:'Basic '+Buffer.from(`${shop}:${secret}`).toString('base64')};
  async function call(path:string,init:RequestInit={}){const r=await request('https://api.yookassa.ru/v3/'+path,{...init,headers:{...headers,...init.headers},signal:AbortSignal.timeout(12000),redirect:'error'});if(!r.ok)throw new Error('Payment provider unavailable');return r.json() as Promise<unknown>;}
  const shape=z.object({id:z.string(),status:z.enum(['pending','waiting_for_capture','succeeded','canceled']),paid:z.boolean(),amount:z.object({value:z.string(),currency:z.literal('RUB')}),metadata:z.object({orderId:z.string()}),confirmation:z.object({confirmation_url:z.string()}).optional()});
  return {
    async create(p){if(p.receipt&&receiptTotal(p.receipt)!==p.amountKopecks)throw new Error('Receipt total mismatch');const result=shape.parse(await call('payments',{method:'POST',headers:{'Idempotence-Key':p.idempotencyKey},body:JSON.stringify({amount:{value:rubles(p.amountKopecks),currency:'RUB'},capture:true,confirmation:{type:'redirect',return_url:p.returnUrl},metadata:{orderId:p.orderId},description:`Order ${p.orderId}`,...(p.receipt?{receipt:yookassaReceipt(p.receipt)}:{})})}));if(!result.confirmation)throw new Error('Missing confirmation');return {id:result.id,url:safeUrl(result.confirmation.confirmation_url)};},
    async verify(id){const p=shape.parse(await call('payments/'+encodeURIComponent(id)));return {id:p.id,orderId:p.metadata.orderId,amountKopecks:fromRubles(p.amount.value),currency:'RUB',status:p.status==='succeeded'&&p.paid?'paid':p.status==='canceled'?'cancelled':'pending'};},
  };
}
export function tbankToken(input:Record<string,unknown>,password:string){
  const fields:Record<string,unknown>={...input,Password:password};delete fields.Token;
  const joined=Object.keys(fields).filter(k=>fields[k]!==null && typeof fields[k]!=='object' && fields[k]!==undefined).sort().map(k=>String(fields[k])).join('');
  return createHash('sha256').update(joined).digest('hex');
}
export function verifyTbankToken(body:Record<string,unknown>,password:string){
  const supplied=body.Token;if(typeof supplied!=='string'||!/^[a-f0-9]{64}$/i.test(supplied))return false;
  return timingSafeEqual(Buffer.from(supplied,'hex'),Buffer.from(tbankToken(body,password),'hex'));
}
export function tbank(terminal:string,password:string,request:typeof fetch=fetch):PaymentProvider{
  async function call(method:string,fields:Record<string,unknown>){const body={...fields,TerminalKey:terminal};const r=await request('https://securepay.tinkoff.ru/v2/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,Token:tbankToken(body,password)}),signal:AbortSignal.timeout(12000),redirect:'error'});if(!r.ok)throw new Error('Payment provider unavailable');return r.json() as Promise<unknown>;}
  const shape=z.object({Success:z.literal(true),PaymentId:z.union([z.string(),z.number()]).transform(String),OrderId:z.string(),Amount:z.number().int().positive(),Status:z.string(),PaymentURL:z.string().optional()});
  return {
    async create(p){if(p.receipt&&receiptTotal(p.receipt)!==p.amountKopecks)throw new Error('Receipt total mismatch');const data=shape.parse(await call('Init',{Amount:p.amountKopecks,OrderId:p.orderId,Description:`Order ${p.orderId}`,SuccessURL:p.returnUrl,FailURL:p.returnUrl,...(p.receipt?{Receipt:tbankReceipt(p.receipt)}:{})}));if(!data.PaymentURL)throw new Error('Missing confirmation');return {id:data.PaymentId,url:safeUrl(data.PaymentURL)};},
    async verify(id){const p=shape.parse(await call('GetState',{PaymentId:id}));return {id:p.PaymentId,orderId:p.OrderId,amountKopecks:p.Amount,currency:'RUB',status:p.Status==='CONFIRMED'?'paid':['CANCELED','REJECTED','DEADLINE_EXPIRED'].includes(p.Status)?'cancelled':'pending'};},
  };
}
