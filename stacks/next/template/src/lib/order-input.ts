import { z } from 'zod';
export const orderInput=z.object({requestKey:z.uuid(),items:z.array(z.object({productId:z.uuid(),quantity:z.number().int().min(1).max(100)}).strict()).min(1).max(50)}).strict().superRefine((v,ctx)=>{
  if(new Set(v.items.map(i=>i.productId)).size!==v.items.length)ctx.addIssue({code:'custom',message:'Duplicate product'});
});
export function totalKopecks(items:{quantity:number;unitKopecks:number}[]):number{
  const total=items.reduce((sum,i)=>sum+i.quantity*i.unitKopecks,0);
  if(!Number.isSafeInteger(total)||total<=0||total>2147483647)throw new Error('Invalid total');
  return total;
}
