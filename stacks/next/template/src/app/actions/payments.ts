'use server';
import { auth } from '@/auth';
import { database } from '@/db';
import { orders,payments,orderItems } from '@/db/schema';
import { receiptSchema,type Receipt } from '@/lib/payments/receipt';
import { provider } from '@/lib/payments/service';
import { and,eq } from 'drizzle-orm';
import { z } from 'zod';
export async function startPayment(id:unknown){
  const session=await auth();if(!session?.user?.id)return {ok:false as const,error:'unauthorized'};
  const parsed=z.uuid().safeParse(id);if(!parsed.success)return {ok:false as const,error:'invalid_order'};
  // No checkout until the merchant has deliberately chosen a fiscalization strategy.
  if(!['provider','not-required'].includes(process.env.PAYMENT_RECEIPT_MODE||''))return {ok:false as const,error:'receipt_configuration_required'};
  try{
    const db=database();const order=await db.query.orders.findFirst({where:and(eq(orders.id,parsed.data),eq(orders.userId,session.user.id))});
    if(!order||order.status!=='pending')return {ok:false as const,error:'order_not_payable'};
    let receipt:Receipt|undefined;
    if(process.env.PAYMENT_RECEIPT_MODE==='provider'){
      const items=await db.select({name:orderItems.name,quantity:orderItems.quantity,unitKopecks:orderItems.unitKopecks}).from(orderItems).where(eq(orderItems.orderId,order.id));
      receipt=receiptSchema.parse({email:session.user.email,items,yooVatCode:process.env.YOOKASSA_VAT_CODE?Number(process.env.YOOKASSA_VAT_CODE):undefined,tbankTaxation:process.env.TBANK_TAXATION,tbankTax:process.env.TBANK_TAX});
    }
    const name=process.env.PAYMENT_PROVIDER||'yookassa';
    if(!['yookassa','tbank'].includes(name))throw new Error('Invalid provider');
    const [inserted]=await db.insert(payments).values({orderId:order.id,provider:name}).onConflictDoNothing().returning();
    const payment=inserted??await db.query.payments.findFirst({where:eq(payments.orderId,order.id)});
    if(!payment)throw new Error('Missing payment');
    if(payment.confirmationUrl)return {ok:true as const,url:payment.confirmationUrl};
    // T-Bank Init has no YooKassa-style idempotency key. Do not retry an uncertain Init blindly.
    if(payment.provider==='tbank'&&!inserted)return {ok:false as const,error:'payment_reconciliation_required'};
    if(Date.now()-payment.createdAt.getTime()>23*60*60*1000)return {ok:false as const,error:'payment_reconciliation_required'};
    const origin=new URL(process.env.APP_ORIGIN||'');
    const result=await provider(payment.provider).create({orderId:order.id,amountKopecks:order.totalKopecks,idempotencyKey:payment.idempotencyKey,returnUrl:new URL('/payment/result',origin).href,receipt});
    await db.update(payments).set({providerId:result.id,confirmationUrl:result.url}).where(eq(payments.id,payment.id));
    return {ok:true as const,url:result.url};
  }catch{return {ok:false as const,error:'payment_unavailable'};}
}
