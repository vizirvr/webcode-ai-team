import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leadSchema, sendLead } from '../src/core.js';
const lead=leadSchema.parse({requestId:'123e4567-e89b-42d3-a456-426614174000',name:'Test',phone:'+7 900 123-45-67',message:'<b>plain</b>',consent:true,website:''});
test('rejects missing consent, honeypot and invalid phone',()=>{
  for(const patch of [{consent:false},{website:'spam'},{phone:'abc'},{phone:'-------'},{phone:'+1234567890123456'}])assert.equal(leadSchema.safeParse({...lead,...patch}).success,false);
});
test('Telegram sends plain text and checks the API ok flag',async()=>{
  const fake:typeof fetch=async(_url,init)=>{
    const body=JSON.parse(String(init?.body));assert.equal(body.parse_mode,undefined);assert.ok(body.text.includes('<b>plain</b>'));
    return Response.json({ok:true,result:{message_id:7}});
  };
  assert.equal(await sendLead(lead,{provider:'telegram',telegramToken:'test',telegramChat:'1'},fake),'7');
  await assert.rejects(()=>sendLead(lead,{provider:'telegram',telegramToken:'test',telegramChat:'1'},async()=>Response.json({ok:false})));
});
test('Bitrix HTTP 200 containing provider error is not delivery',async()=>{
  await assert.rejects(()=>sendLead(lead,{provider:'bitrix24',bitrixWebhook:'https://example.bitrix24.ru/rest/1/test/'},async()=>Response.json({error:'INVALID_CREDENTIALS'})));
});
test('amoCRM contact contains phone and validates created lead ID',async()=>{
  const fake:typeof fetch=async(url,init)=>{const body=JSON.parse(String(init?.body));if(String(url).endsWith('/notes')){assert.equal(body[0].params.text,lead.message);return Response.json({_embedded:{notes:[{id:31}]}});}assert.ok(String(url).endsWith('/api/v4/leads/complex'));assert.equal(body[0]._embedded.contacts[0].custom_fields_values[0].field_code,'PHONE');return Response.json([{id:21}]);};
  assert.equal(await sendLead(lead,{provider:'amocrm',amoOrigin:'https://test.amocrm.ru',amoToken:'test'},fake),'21');
});
