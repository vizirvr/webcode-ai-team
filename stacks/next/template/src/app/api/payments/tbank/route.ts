import { provider,applyVerifiedPayment } from '@/lib/payments/service';
import { verifyTbankToken } from '@/lib/payments/providers';
import { boundedJson } from '@/lib/bounded-json';
export const runtime='nodejs';
export async function POST(request:Request){
  try{
    const body:unknown=await boundedJson(request);
    if(!body||typeof body!=='object'||Array.isArray(body))return new Response(null,{status:400});
    const record=body as Record<string,unknown>;
    if(!process.env.TBANK_PASSWORD||record.TerminalKey!==process.env.TBANK_TERMINAL_KEY||!verifyTbankToken(record,process.env.TBANK_PASSWORD))return new Response(null,{status:403});
    if(typeof record.PaymentId!=='string'&&typeof record.PaymentId!=='number')return new Response(null,{status:400});
    await applyVerifiedPayment(await provider('tbank').verify(String(record.PaymentId)),'tbank');
    return new Response('OK');
  }catch{return new Response(null,{status:503});}
}
