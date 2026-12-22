import { z } from 'zod';
import { provider,applyVerifiedPayment } from '@/lib/payments/service';
import { boundedJson } from '@/lib/bounded-json';
export const runtime='nodejs';
export async function POST(request:Request){
  try{
    const body=z.object({object:z.object({id:z.string().min(1).max(128)})}).parse(await boundedJson(request));
    // YooKassa notification bodies are not accepted as proof of payment: fetch authenticated provider state.
    const payment=await provider('yookassa').verify(body.object.id);
    await applyVerifiedPayment(payment,'yookassa');
    return Response.json({ok:true});
  }catch{return new Response(null,{status:503});}
}
