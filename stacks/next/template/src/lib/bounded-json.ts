export async function boundedJson(request:Request,limit=16384):Promise<unknown>{
  if(Number(request.headers.get('content-length')||0)>limit)throw new Error('Body too large');
  const reader=request.body?.getReader();if(!reader)throw new Error('Missing body');
  const parts:Uint8Array[]=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new Error('Body too large');}parts.push(value);}}
  finally{reader.releaseLock();}
  const body=new Uint8Array(size);let offset=0;for(const part of parts){body.set(part,offset);offset+=part.byteLength;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body));
}
