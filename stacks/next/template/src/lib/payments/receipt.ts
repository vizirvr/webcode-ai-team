import { z } from 'zod';
export const receiptSchema=z.object({
  email:z.email(), items:z.array(z.object({name:z.string().min(1).max(128),quantity:z.number().int().positive(),unitKopecks:z.number().int().positive()})).min(1),
  yooVatCode:z.number().int().min(1).max(12).optional(),
  tbankTaxation:z.string().min(1).optional(), tbankTax:z.string().min(1).optional(),
});
export type Receipt=z.infer<typeof receiptSchema>;
export function receiptTotal(receipt:Receipt){return receipt.items.reduce((sum,item)=>sum+item.quantity*item.unitKopecks,0);}
export function yookassaReceipt(receipt:Receipt){
  const r=receiptSchema.parse(receipt);if(!r.yooVatCode)throw new Error('Receipt VAT configuration required');
  return {customer:{email:r.email},items:r.items.map(i=>({description:i.name,quantity:String(i.quantity),amount:{value:`${Math.floor(i.unitKopecks/100)}.${String(i.unitKopecks%100).padStart(2,'0')}`,currency:'RUB'},vat_code:r.yooVatCode,payment_mode:'full_payment',payment_subject:'commodity'}))};
}
export function tbankReceipt(receipt:Receipt){
  const r=receiptSchema.parse(receipt);if(!r.tbankTax||!r.tbankTaxation)throw new Error('Receipt tax configuration required');
  return {Email:r.email,Taxation:r.tbankTaxation,Items:r.items.map(i=>({Name:i.name,Price:i.unitKopecks,Quantity:i.quantity,Amount:i.unitKopecks*i.quantity,Tax:r.tbankTax,PaymentMethod:'full_payment',PaymentObject:'commodity'}))};
}
