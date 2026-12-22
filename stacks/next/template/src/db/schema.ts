import { pgTable, text, timestamp, integer, primaryKey, uuid, boolean, uniqueIndex, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { AdapterAccountType } from 'next-auth/adapters';
export const users=pgTable('users',{
  id:text('id').primaryKey().$defaultFn(()=>crypto.randomUUID()), name:text('name'),
  email:text('email').unique(), emailVerified:timestamp('email_verified',{mode:'date'}), image:text('image'),
});
export const accounts=pgTable('accounts',{
  userId:text('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
  type:text('type').$type<AdapterAccountType>().notNull(), provider:text('provider').notNull(), providerAccountId:text('provider_account_id').notNull(),
  refresh_token:text('refresh_token'), access_token:text('access_token'), expires_at:integer('expires_at'), token_type:text('token_type'), scope:text('scope'), id_token:text('id_token'), session_state:text('session_state'),
},t=>[primaryKey({columns:[t.provider,t.providerAccountId]})]);
export const sessions=pgTable('sessions',{
  sessionToken:text('session_token').primaryKey(),userId:text('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),expires:timestamp('expires',{mode:'date'}).notNull(),
});
export const verificationTokens=pgTable('verification_tokens',{
  identifier:text('identifier').notNull(),token:text('token').notNull(),expires:timestamp('expires',{mode:'date'}).notNull(),
},t=>[primaryKey({columns:[t.identifier,t.token]})]);
export const products=pgTable('products',{
  id:uuid('id').defaultRandom().primaryKey(),name:text('name').notNull(),priceKopecks:integer('price_kopecks').notNull(),active:boolean('active').notNull().default(true),
},t=>[check('positive_product_price',sql`${t.priceKopecks}>0`)]);
export const orders=pgTable('orders',{
  id:uuid('id').defaultRandom().primaryKey(),userId:text('user_id').notNull().references(()=>users.id),requestKey:uuid('request_key').notNull(),requestHash:text('request_hash').notNull(),
  totalKopecks:integer('total_kopecks').notNull(),currency:text('currency').notNull().default('RUB'),status:text('status').notNull().default('pending'),createdAt:timestamp('created_at',{withTimezone:true}).notNull().defaultNow(),
},t=>[uniqueIndex('orders_user_request').on(t.userId,t.requestKey),check('positive_order_total',sql`${t.totalKopecks}>0`),check('order_currency',sql`${t.currency}='RUB'`),check('order_status',sql`${t.status} IN ('pending','paid','cancelled')`)]);
export const orderItems=pgTable('order_items',{
  orderId:uuid('order_id').notNull().references(()=>orders.id,{onDelete:'cascade'}),productId:uuid('product_id').notNull().references(()=>products.id),name:text('name').notNull(),quantity:integer('quantity').notNull(),unitKopecks:integer('unit_kopecks').notNull(),
},t=>[primaryKey({columns:[t.orderId,t.productId]}),check('positive_quantity',sql`${t.quantity}>0`),check('positive_item_price',sql`${t.unitKopecks}>0`)]);
export const payments=pgTable('payments',{
  id:uuid('id').defaultRandom().primaryKey(),orderId:uuid('order_id').notNull().unique().references(()=>orders.id),provider:text('provider').notNull(),
  idempotencyKey:uuid('idempotency_key').defaultRandom().notNull().unique(),providerId:text('provider_id'),confirmationUrl:text('confirmation_url'),status:text('status').notNull().default('pending'),createdAt:timestamp('created_at',{withTimezone:true}).defaultNow().notNull(),
},t=>[uniqueIndex('payment_provider_id').on(t.provider,t.providerId),check('payment_provider',sql`${t.provider} IN ('yookassa','tbank')`),check('payment_status',sql`${t.status} IN ('pending','paid','cancelled')`)]);
