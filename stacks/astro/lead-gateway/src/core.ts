import { z } from 'zod';
export const leadSchema = z.object({
  requestId: z.uuid(), name: z.string().trim().min(1).max(100),
  phone: z.string().trim().regex(/^\+?[\d ()-]{7,32}$/).refine(value=>{
    const digits=value.replace(/\D/g,'').length;return digits>=7&&digits<=15;
  },'Use a phone number with 7 to 15 digits'),
  message: z.string().trim().max(1500).default(''),
  consent: z.literal(true), website: z.literal('').default(''),
}).strict();
export type Lead = z.infer<typeof leadSchema>;
export type Provider = 'telegram' | 'amocrm' | 'bitrix24';
export type Config = { provider: Provider; telegramToken?: string; telegramChat?: string; amoOrigin?: string; amoToken?: string; bitrixWebhook?: string };

export async function sendLead(lead: Lead, config: Config, request: typeof fetch = fetch): Promise<string> {
  let url: string; let body: unknown; const headers: Record<string,string> = { 'Content-Type':'application/json' };
  switch (config.provider) {
    case 'telegram':
      if (!config.telegramToken || !config.telegramChat) throw new Error('Telegram configuration missing');
      url = `https://api.telegram.org/bot${config.telegramToken}/sendMessage`;
      body = { chat_id:config.telegramChat, text:`Заявка ${lead.requestId}\n${lead.name}\n${lead.phone}\n${lead.message}` };
      break;
    case 'amocrm': {
      if (!config.amoOrigin || !config.amoToken) throw new Error('amoCRM configuration missing');
      const origin = new URL(config.amoOrigin);
      if (origin.protocol !== 'https:' || !origin.hostname.endsWith('.amocrm.ru')) throw new Error('Invalid amoCRM origin');
      url = new URL('/api/v4/leads/complex', origin).href;
      headers.Authorization = `Bearer ${config.amoToken}`;
      body = [{ name:`Заявка ${lead.requestId}`, _embedded:{ contacts:[{ name:lead.name, custom_fields_values:[{ field_code:'PHONE', values:[{ value:lead.phone, enum_code:'WORK' }] }] }] } }];
      break;
    }
    case 'bitrix24': {
      if (!config.bitrixWebhook) throw new Error('Bitrix configuration missing');
      const webhook = new URL(config.bitrixWebhook);
      if (webhook.protocol !== 'https:') throw new Error('HTTPS is required');
      url = new URL('crm.lead.add.json', webhook.href.endsWith('/') ? webhook.href : webhook.href+'/').href;
      body = { fields:{ TITLE:`Заявка ${lead.requestId}`, NAME:lead.name, PHONE:[{ VALUE:lead.phone, VALUE_TYPE:'WORK' }], COMMENTS:lead.message } };
      break;
    }
  }
  const response = await request(url, { method:'POST', headers, body:JSON.stringify(body), signal:AbortSignal.timeout(10000), redirect:'error' });
  if (!response.ok) throw new Error(`Provider HTTP ${response.status}`);
  const data: unknown = await response.json();
  if (config.provider === 'telegram') {
    const result=z.object({ ok:z.literal(true), result:z.object({ message_id:z.number() }) }).parse(data);
    return String(result.result.message_id);
  }
  if (config.provider === 'amocrm') {
    const id=String(z.array(z.object({ id:z.number() })).min(1).parse(data)[0].id);
    if(lead.message){
      const note=await request(new URL(`/api/v4/leads/${id}/notes`,config.amoOrigin).href,{method:'POST',headers,body:JSON.stringify([{note_type:'common',params:{text:lead.message}}]),signal:AbortSignal.timeout(10000),redirect:'error'});
      if(!note.ok)throw new Error('Lead created but note requires reconciliation');
      z.object({_embedded:z.object({notes:z.array(z.object({id:z.number()})).min(1)})}).parse(await note.json());
    }
    return id;
  }
  return String(z.object({ result:z.number().positive() }).parse(data).result);
}
