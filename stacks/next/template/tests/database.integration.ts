import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { readdir,readFile } from 'node:fs/promises';
import { users,products,orders,orderItems,sessions } from '../src/db/schema';
import { eq } from 'drizzle-orm';

test('PostgreSQL migrations, constraints, transaction rollback and sessions',async()=>{
  const url=process.env.TEST_DATABASE_URL;
  assert.ok(url,'Set TEST_DATABASE_URL to a disposable PostgreSQL database ending in _test');
  assert.match(new URL(url).pathname,/_test$/,'Refusing a non-test database');
  // The database must be dedicated and empty. Never reset an existing schema silently.
  const pool=new Pool({connectionString:url,max:2});
  const db=drizzle(pool);
  try{
    const tables=await pool.query("SELECT tablename FROM pg_tables WHERE schemaname='public'");
    assert.equal(tables.rowCount,0,'Use a new empty database for this migration test');
    for(const filename of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort())await pool.query(await readFile('drizzle/'+filename,'utf8'));
    const [user]=await db.insert(users).values({email:'test@example.com'}).returning();
    const [product]=await db.insert(products).values({name:'Product',priceKopecks:101}).returning();
    await assert.rejects(()=>db.insert(products).values({name:'Invalid',priceKopecks:-1}));
    const key=crypto.randomUUID();
    const [order]=await db.insert(orders).values({userId:user.id,requestKey:key,requestHash:'cart',totalKopecks:202}).returning();
    await assert.rejects(()=>db.insert(orders).values({userId:user.id,requestKey:key,requestHash:'cart',totalKopecks:202}));
    await assert.rejects(()=>db.transaction(async tx=>{await tx.insert(orderItems).values({orderId:order.id,productId:product.id,name:product.name,quantity:2,unitKopecks:101});throw new Error('Rollback');}));
    assert.equal((await db.select().from(orderItems).where(eq(orderItems.orderId,order.id))).length,0);
    await db.insert(sessions).values({sessionToken:'test-session',userId:user.id,expires:new Date(Date.now()+60000)});
    assert.equal((await db.select().from(sessions).where(eq(sessions.sessionToken,'test-session')))[0].userId,user.id);
  }finally{await pool.end();}
});
