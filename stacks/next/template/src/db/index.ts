import 'server-only';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';
const globalDb=globalThis as unknown as {webcodePool?:Pool};
export function database(){
  if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is required');
  const pool=globalDb.webcodePool ||= new Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:5000,idleTimeoutMillis:30000});
  return drizzle(pool,{schema});
}
