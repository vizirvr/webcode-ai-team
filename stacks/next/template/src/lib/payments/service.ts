import 'server-only';
import { database } from '@/db';
import { orders,payments } from '@/db/schema';
import { and,eq } from 'drizzle-orm';
import { yookassa,tbank,type VerifiedPayment } from './providers';
export function provider(name:string){
  if(name==='yookassa'&&process.env.YOOKASSA_SHOP_ID&&process.env.YOOKASSA_SECRET_KEY)return yookassa(process.env.YOOKASSA_SHOP_ID,process.env.YOOKASSA_SECRET_KEY);
  if(name==='tbank'&&process.env.TBANK_TERMINAL_KEY&&process.env.TBANK_PASSWORD)return tbank(process.env.TBANK_TERMINAL_KEY,process.env.TBANK_PASSWORD);
  throw new Error('Payment provider not configured');
}
export async function applyVerifiedPayment(p:VerifiedPayment,name:string){
  return database().transaction(async tx=>{
    const [order]=await tx.select().from(orders).where(eq(orders.id,p.orderId)).for('update');
    if(!order||order.totalKopecks!==p.amountKopecks||order.currency!==p.currency)throw new Error('Payment does not match order');
    const [payment]=await tx.select().from(payments).where(and(eq(payments.orderId,order.id),eq(payments.provider,name))).for('update');
    if(!payment||payment.providerId!==p.id)throw new Error('Unknown payment');
    if(order.status==='paid'||p.status==='pending')return;
    if(p.status==='paid'){
      await tx.update(payments).set({status:'paid'}).where(eq(payments.id,payment.id));
      await tx.update(orders).set({status:'paid'}).where(eq(orders.id,order.id));
      // Fulfillment must be an idempotent durable job keyed by order.id; never send email inside this transaction.
    }else if(order.status==='pending'){
      await tx.update(payments).set({status:'cancelled'}).where(eq(payments.id,payment.id));
      await tx.update(orders).set({status:'cancelled'}).where(eq(orders.id,order.id));
    }
  });
}
