import { randomUUID, createHash, createHmac, timingSafeEqual } from 'node:crypto';
const { WHATSAPP_TOKEN, CF_ACCOUNT_ID, CF_D1_DATABASE_ID, CF_D1_TOKEN, TURNSTILE_SECRET, SITE_ORIGIN, ENABLE_PUBLIC_QUOTES }=process.env;
const WABA='1477195083909506', PHONE='1545488275307651', TO='258873803866', TEMPLATE='sk_cotacao_imagem', LANG='pt_PT';
const GRAPH='https://graph.facebook.com/v25.0';
const LIMIT_MONTH=900,LIMIT_DAY=30,MAX_IMAGES=5;
const configured=()=>ENABLE_PUBLIC_QUOTES==='true'&&[WHATSAPP_TOKEN,CF_ACCOUNT_ID,CF_D1_DATABASE_ID,CF_D1_TOKEN,TURNSTILE_SECRET,SITE_ORIGIN].every(Boolean);
const json=(res,status,result)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(result));};
const call=async(url,opts={})=>{const r=await fetch(url,{...opts,signal:AbortSignal.timeout(20000)});const body=await r.json();if(!r.ok){if(url.includes('/message_templates')) console.info('SK template lookup',r.status,Number(body.error?.code),Number(body.error?.error_subcode));throw Error('upstream_'+r.status);}return body;};
const graph=(path,opts={})=>call(GRAPH+'/'+path,{...opts,headers:{Authorization:'Bearer '+WHATSAPP_TOKEN,...opts.headers}});
const d1=async(sql,params=[])=>{const endpoint='https://api.cloudflare.com/client/v4/accounts/'+CF_ACCOUNT_ID+'/d1/database/'+CF_D1_DATABASE_ID+'/query';const data=await call(endpoint,{method:'POST',headers:{Authorization:'Bearer '+CF_D1_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({sql,params})});if(!data.success||!data.result?.[0]?.success)throw Error('quota_unavailable');return data.result[0].results||[];};
export const quotaSchema='CREATE TABLE IF NOT EXISTS quote_quota (id TEXT PRIMARY KEY, month TEXT NOT NULL, day TEXT NOT NULL, units INTEGER NOT NULL CHECK(units BETWEEN 1 AND 5))';
const clean=(v,max)=>typeof v==='string'?v.replace(/[\r\n\t]+/g,' ').replace(/ {2,}/g,' ').trim():'';
async function body(req){let bytes=0;const chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>15*1024*1024)throw Error('too_large');chunks.push(chunk)}return JSON.parse(Buffer.concat(chunks));}
async function checkCaptcha(token){if(typeof token!=='string'||token.length>2048)return false;const p=new URLSearchParams({secret:TURNSTILE_SECRET,response:token});const x=await call('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:p});return x.success===true&&x.action==='sk_quote'&&x.hostname===new URL(SITE_ORIGIN).hostname;}
async function media(bytes,type){const form=new FormData();form.set('messaging_product','whatsapp');form.set('type',type);form.set('file',new Blob([bytes],{type}),type==='image/jpeg'?'referencia.jpg':'referencia.png');const x=await graph(PHONE+'/media',{method:'POST',body:form});if(!x.id)throw Error('upload_failed');return x.id;}
const textParam=text=>({type:'text',text});

const viewer="<!doctype html><html lang=\"pt\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Pedido de cotação | SK</title><style>body{background:#edf6f4;color:#103536;font:16px/1.5 system-ui;margin:0}main{max-width:860px;margin:auto;padding:20px}a{background:#12584d;color:white;display:inline-block;padding:12px 20px;border-radius:10px;text-decoration:none;margin-bottom:12px}iframe{width:100%;height:70vh;border:none}small{color:#146657;letter-spacing:2px}</style><main><small>SK CORPORATION · SK DECOR</small><h1>Pedido de cotação</h1><p id=\"msg\">A abrir o documento…</p></main><script>\n(async()=>{\nconst status=document.querySelector('#msg'),main=document.querySelector('main');\ntry{\nconst [id,key]=location.hash.slice(1).split('.');\nif(!/^[a-f0-9]{32}$/.test(id)||!/^[a-f0-9]{64}$/.test(key))throw Error();\nconst r=await fetch('/pdf/'+id);\nif(r.status===404){status.textContent='Link inválido ou expirado. Peça um novo link ao cliente.';return}\nif(!r.ok)throw Error();\nconst bytes=new Uint8Array(await r.arrayBuffer());\nconst k=await crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt']);\nconst pdf=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},k,bytes.slice(12));\nif(new TextDecoder().decode(pdf.slice(0,5))!=='%PDF-')throw Error();\nconst url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));\nconst a=document.createElement('a');a.href=url;a.download='SK-Pedido.pdf';a.textContent='Baixar PDF';main.append(a);\nstatus.textContent='Link válido até '+new Date(Number(r.headers.get('X-Expiry'))).toLocaleString('pt-PT')+'.';\nconst frame=document.createElement('iframe');frame.title='Pedido em PDF';frame.src=url;main.append(frame);\n}catch{status.textContent='Não foi possível abrir o PDF. Confirme o link completo e tente novamente.'}\n})()</script></html>";
const schema='CREATE TABLE IF NOT EXISTS sk_docs(id TEXT, part INTEGER, expires INTEGER, data TEXT, PRIMARY KEY(id,part))';
const ttl=72*3600000;
async function sweepDocs(){await d1('DELETE FROM sk_docs WHERE expires<=?',[Date.now()])}
if(CF_D1_TOKEN){
 d1(schema).then(sweepDocs).then(()=>console.info('SK documents ready')).catch(()=>console.warn('SK documents unavailable'));
 setInterval(()=>sweepDocs().catch(()=>{}),3600000).unref();
}
async function documents(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Content-Type-Options','nosniff');
 try{
 if(req.url==='/pedido'&&req.method==='GET'){
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-src blob:; frame-ancestors 'none'"});res.end(viewer);return}
 if(/^\/pdf\/[a-f0-9]{32}$/.test(req.url)&&req.method==='GET'){
 res.setHeader('Access-Control-Allow-Origin',SITE_ORIGIN);
 res.setHeader('Access-Control-Expose-Headers','X-Expiry');
 const rows=await d1('SELECT part,expires,data FROM sk_docs WHERE part>=0 AND id=? AND expires>? ORDER BY part',[req.url.slice(5),Date.now()]);
 if(!rows.length||rows[0].part!==0)return json(res,404,{});
 res.writeHead(200,{'Content-Type':'application/octet-stream','X-Expiry':String(rows[0].expires)});
 res.end(Buffer.from(rows.map(r=>r.data).join(''),'base64'));return}
 if(!SITE_ORIGIN||req.headers.origin!==SITE_ORIGIN)return json(res,403,{});
 res.setHeader('Access-Control-Allow-Origin',SITE_ORIGIN);
 if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Headers':'Content-Type, X-Check, X-Doc','Access-Control-Allow-Methods':'POST, GET, OPTIONS'});res.end();return}
 if(req.method==='GET')return json(res,200,{siteKey:process.env.TURNSTILE_SITE_KEY});
 if(req.method!=='POST'||!req.headers['x-check']||!await checkCaptcha(req.headers['x-check']))return json(res,403,{});
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>10485760)return json(res,413,{});chunks.push(chunk)}
 if(size<100)return json(res,400,{});
 const data=Buffer.concat(chunks).toString('base64'),id=req.headers['x-doc']||randomUUID().replaceAll('-',''),expires=Date.now()+ttl;
 if(!/^[a-f0-9]{32}$/.test(id))return json(res,400,{});
 const step=1000000;
 const reserved=await d1('INSERT INTO sk_docs SELECT ?, 0, ?, ? WHERE (SELECT COUNT(*) FROM sk_docs WHERE part=0 AND expires>?)<24 RETURNING part',[id,expires,data.slice(0,step),Date.now()]);
 if(!reserved.length)return json(res,429,{});
 try{
   for(let start=step;start<data.length;start+=step*3){
     const batch=[];
     for(let i=start;i<Math.min(data.length,start+step*3);i+=step)
       batch.push(d1('INSERT INTO sk_docs VALUES(?,?,?,?)',[id,i/step,expires,data.slice(i,i+step)]));
     if((await Promise.allSettled(batch)).some(x=>x.status==='rejected'))throw Error();
   }
 }catch(e){await d1('DELETE FROM sk_docs WHERE id=?',[id]);throw e}
 return json(res,200,{id,expires});
 }catch{console.warn('SK document operation failed');return json(res,503,{})}
}
export async function quoteHandler(req,res){
 if(req.url==='/pedido'||req.url==='/pdf'||req.url.startsWith('/pdf/')){await documents(req,res);return true}
 if(req.url.split('?')[0]==='/webhook')return webhook(req,res);
 if(!['/quote','/quote-status'].includes(req.url))return false;
 if(!SITE_ORIGIN||req.headers.origin!==SITE_ORIGIN){json(res,403,{ok:false,error:'origin'});return true}
 res.setHeader('Access-Control-Allow-Origin',SITE_ORIGIN);res.setHeader('Vary','Origin');
 if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.writeHead(204);res.end();return true}
 if(req.url==='/quote-status'&&req.method==='GET'){json(res,200,{enabled:configured()&&ready,siteKey:process.env.TURNSTILE_SITE_KEY});return true}
 if(!configured()||!ready){json(res,503,{ok:false,error:'disabled'});return true}
 if(req.url!=='/quote'||req.method!=='POST'||req.headers['content-type']!=='application/json'){json(res,415,{ok:false,error:'method'});return true}
 let sent=0, reference;
 try{
 const input=await body(req);
 const name=clean(input.name,100),contact=clean(input.contact,24),details=clean(input.details,600),id=input.id;
 if(name.length>100||details.length>600||contact.length>24){json(res,400,{ok:false,error:"text_too_long"});return true}
 if(input.consent!==true||!name||!/^\+?[\d ()-]{8,24}$/.test(contact)||!details||typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id)||!Array.isArray(input.images)||input.images.length<1||input.images.length>MAX_IMAGES){json(res,400,{ok:false,error:'invalid_quote'});return true}
 const images=input.images.map(i=>{if(!i||!['image/jpeg','image/png'].includes(i.type)||typeof i.data!=='string'||i.data.length>Math.ceil(2*1024*1024*4/3)+4||!/^[A-Za-z0-9+/]*={0,2}$/.test(i.data))throw Error('invalid_image');const bytes=Buffer.from(i.data,'base64');const valid=i.type==='image/jpeg'?bytes.subarray(0,3).equals(Buffer.from([255,216,255])):bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));if(!valid||bytes.length>2*1024*1024)throw Error('invalid_image');return {bytes,type:i.type}});
 if(!await checkCaptcha(input.challenge)){json(res,403,{ok:false,error:'captcha'});return true}
 const templates=await graph(WABA+'/message_templates?name='+TEMPLATE+'&fields=name,status,category,language');
 if(!templates.data?.some(t=>t.name===TEMPLATE&&t.status==='APPROVED'&&t.category==='UTILITY'&&t.language===LANG)){json(res,503,{ok:false,error:'template_not_approved_as_utility'});return true}
 const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Africa/Maputo'}),month=day.slice(0,7),units=images.length;
 // A single atomic SQLite write reserves all attempts before contacting Meta.
 const reservation=await d1('INSERT INTO quote_quota(id,month,day,units) SELECT ?,?,?,? WHERE COALESCE((SELECT SUM(units) FROM quote_quota WHERE month=?),0)+?<=? AND COALESCE((SELECT SUM(units) FROM quote_quota WHERE day=?),0)+?<=? ON CONFLICT(id) DO NOTHING RETURNING id',[id,month,day,units,month,units,LIMIT_MONTH,day,units,LIMIT_DAY]);
 if(!reservation.length){json(res,429,{ok:false,error:'quota_or_duplicate'});return true}
 reference='SK-'+day.replace(/-/g,'')+'-'+randomUUID().slice(0,8).toUpperCase();
 for(const [i,image] of images.entries()){
 const mediaId=await media(image.bytes,image.type);
 const result=await graph(PHONE+'/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:TO,type:'template',template:{name:TEMPLATE,language:{code:LANG},components:[{type:'header',parameters:[{type:'image',image:{id:mediaId}}]},{type:'body',parameters:[textParam(reference),textParam(name),textParam(contact),textParam(details+' | Imagem '+(i+1)+'/'+units)]}]}})});
 if(!result.messages?.[0]?.id)throw Error('message_failed');sent++;
 console.info('SK accepted',reference,i+1,messageTag(result.messages[0].id));
 }
 json(res,200,{ok:true,reference,accepted:sent,delivery:'pending'});return true;
 }catch(e){json(res,502,{ok:false,error:'quote_not_fully_accepted',reference,accepted:sent});return true}
}

let ready=false;
async function probe(){
 const tests=await Promise.allSettled([
 d1('SELECT COUNT(*) AS n FROM quote_quota'),
 graph(WABA+'/message_templates?name='+TEMPLATE+'&fields=name,status,category,language,components').then(x=>{console.info('SK template matches',x.data?.length);for(const t of x.data||[])console.info('SK template metadata',t.name,t.category,t.status,t.language,t.components?.map(c=>[c.type,c.format||'-',c.text?.match(/\{\{\d+\}\}/g)?.length||0].join(':')).join(','));return x.data?.some(t=>t.name===TEMPLATE&&t.status==='APPROVED'&&t.category==='UTILITY'&&t.language===LANG&&t.components?.some(c=>c.type==='HEADER'&&c.format==='IMAGE')&&t.components.some(c=>c.type==='BODY'&&[1,2,3,4].every(i=>c.text.includes('{{'+i+'}}'))))}),
 call('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:TURNSTILE_SECRET,response:'invalid'})}).then(x=>x['error-codes']?.includes('invalid-input-response'))
 ]);
 const flags=tests.map(t=>t.status==='fulfilled'?Boolean(t.value):false);
 ready=flags.every(Boolean)&&!!process.env.TURNSTILE_SITE_KEY;
 console.info('SK readiness d1 meta captcha',...flags);
 if(!ready)setTimeout(probe,300000).unref();
}
if(SITE_ORIGIN)probe();

// Only log non-reversible message tags and delivery metadata, never raw events.
const messageTag=id=>createHash('sha256').update(id).digest('hex').slice(0,24);
function sameToken(a,b){
 return typeof a==='string'&&typeof b==='string'&&b.length>=16&&
 timingSafeEqual(createHash('sha256').update(a).digest(),createHash('sha256').update(b).digest());
}
function signed(raw,header,secret){
 if(!secret||!/^sha256=[a-f0-9]{64}$/.test(header||''))return false;
 return timingSafeEqual(createHmac('sha256',secret).update(raw).digest(),Buffer.from(header.slice(7),'hex'));
}
function deliveryEvents(payload){
 const events=[];
 if(payload?.object!=='whatsapp_business_account')return events;
 for(const entry of payload.entry||[]){
  if(entry.id!==WABA)continue;
  for(const change of entry.changes||[]){
   const value=change.value;
   if(change.field!=='messages'||value?.metadata?.phone_number_id!==PHONE)continue;
   for(const event of value.statuses||[]){
    if(typeof event.id!=='string'||!event.id||!['sent','delivered','read','failed'].includes(event.status))continue;
    const codes=(event.errors||[]).map(e=>e.code).filter(Number.isSafeInteger);
    events.push([messageTag(event.id),event.status,codes.join(',')||'-']);
   }
  }
 }
 return events;
}
async function webhook(req,res,env=process.env,log=console.info){
 const {META_APP_SECRET:secret,WEBHOOK_VERIFY_TOKEN:verify}=env;
 const end=(code,msg='')=>{res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(msg);return true};
 try{
 if(req.method==='GET'){
  const q=new URL(req.url,'https://localhost').searchParams;
  if(!verify||verify.length<16||!secret)return end(503);
  const challenge=q.get('hub.challenge');
  if(q.get('hub.mode')!=='subscribe'||!challenge||!sameToken(q.get('hub.verify_token'),verify))return end(403);
  return end(200,challenge);
 }
 if(req.method!=='POST')return end(405);
 if(!secret)return end(503);
 const chunks=[];let size=0;
 for await(const part of req){size+=part.length;if(size>3*1024*1024)return end(413);chunks.push(part)}
 const raw=Buffer.concat(chunks);
 if(!signed(raw,req.headers['x-hub-signature-256'],secret))return end(403);
 for(const event of deliveryEvents(JSON.parse(raw.toString('utf8'))))log('SK delivery',...event);
 return end(200,'OK');
 }catch{return end(400)}
}

async function checkWebhook(){
 const env={META_APP_SECRET:randomUUID(),WEBHOOK_VERIFY_TOKEN:randomUUID()};
 const data=Buffer.from(JSON.stringify({object:'whatsapp_business_account',entry:[{id:WABA,changes:[{field:'messages',value:{metadata:{phone_number_id:PHONE},statuses:[{id:'mock',status:'failed',errors:[{code:123}]}]}}]}]}));
 const signature='sha256='+createHmac('sha256',env.META_APP_SECRET).update(data).digest('hex');
 const calls=[];
 async function run(method,url,header){
 const res={writeHead(code){this.code=code},end(body){this.body=body}};
 await webhook(Object.assign([data],{method,url,headers:{'x-hub-signature-256':header}}),res,env,(...v)=>calls.push(v));
 return res;
 }
 const url='/webhook?hub.mode=subscribe&hub.challenge=789&hub.verify_token=';
 const ok=await run('GET',url+env.WEBHOOK_VERIFY_TOKEN);
 if(ok.code!==200||ok.body!=='789'||(await run('GET',url+'wrong')).code!==403||
 (await run('POST','/webhook','sha256='+'0'.repeat(64))).code!==403||
 (await run('POST','/webhook',signature)).code!==200||
 calls.length!==1||calls[0].join(' ')!=='SK delivery '+messageTag('mock')+' failed 123')throw Error('webhook self-check failed');
 console.info('SK webhook self-check passed');
}
await checkWebhook();
console.info('SK webhook configured',Boolean(process.env.META_APP_SECRET&&process.env.WEBHOOK_VERIFY_TOKEN?.length>=16));
