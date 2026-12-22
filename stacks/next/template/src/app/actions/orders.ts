'use server';
import { auth } from '@/auth';
import { database } from '@/db';
import { products,orders,orderItems } from '@/db/schema';
import { orderInput,totalKopecks } from '@/lib/order-input';
import { and,eq,inArray } from 'drizzle-orm';
import { createHash } from 'node:crypto';
export async function createOrder(input:unknown){
  const session=await auth();
  if(!session?.user?.id)return {ok:false as const,error:'unauthorized'};
  const userId=session.user.id;
  const parsed=orderInput.safeParse(input);
  if(!parsed.success)return {ok:false as const,error:'invalid_input'};
  const data=parsed.data; data.items.sort((a,b)=>a.productId.localeCompare(b.productId));
  const requestHash=createHash('sha256').update(JSON.stringify(data.items)).digest('hex');
  try{
    const order=await database().transaction(async tx=>{
      const existing=await tx.query.orders.findFirst({where:and(eq(orders.userId,userId),eq(orders.requestKey,data.requestKey))});
      if(existing){if(existing.requestHash!==requestHash)throw new Error('Key conflict');return existing;}
      const rows=await tx.select().from(products).where(and(inArray(products.id,data.items.map(i=>i.productId)),eq(products.active,true))).for('share');
      if(rows.length!==data.items.length)throw new Error('Unavailable product');
      const items=data.items.map(item=>{const p=rows.find(row=>row.id===item.productId);if(!p)throw new Error('Unavailable product');return {...item,name:p.name,unitKopecks:p.priceKopecks};});
      const [created]=await tx.insert(orders).values({userId,requestKey:data.requestKey,requestHash,totalKopecks:totalKopecks(items)}).onConflictDoNothing().returning();
      if(!created){const retry=await tx.query.orders.findFirst({where:and(eq(orders.userId,userId),eq(orders.requestKey,data.requestKey))});if(!retry||retry.requestHash!==requestHash)throw new Error('Key conflict');return retry;}
      await tx.insert(orderItems).values(items.map(i=>({...i,orderId:created.id})));
      return created;
    });
    return {ok:true as const,orderId:order.id};
  }catch{return {ok:false as const,error:'order_not_created'};}
}
export async function getMyOrder(id:unknown){
  const session=await auth();if(!session?.user?.id)return null;
  const parsed=orderInput.shape.requestKey.safeParse(id);if(!parsed.success)return null;
  return await database().query.orders.findFirst({where:and(eq(orders.id,parsed.data),eq(orders.userId,session.user.id)),columns:{id:true,status:true,totalKopecks:true,currency:true}})??null;
}
