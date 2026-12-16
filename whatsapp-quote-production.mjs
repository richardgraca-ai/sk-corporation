import { randomUUID } from 'node:crypto';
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
export async function quoteHandler(req,res){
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
