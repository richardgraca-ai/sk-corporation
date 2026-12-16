import {quoteHandler} from './whatsapp-quote-production.mjs';
import {createServer} from 'node:http';
import {timingSafeEqual,createHash} from 'node:crypto';
const {PORT=10000,WHATSAPP_TOKEN,SK_TEST_PASSWORD}=process.env;
const to='258873803866', phoneId='1545488275307651', base='https://graph.facebook.com/v25.0/'+phoneId;
const hash=s=>createHash('sha256').update(s).digest();
let count=0, until=0, running=false;
const page=`<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>SK Corporation | Teste privado</title><style>body{font:16px system-ui;background:#eff8f7;color:#103e48;margin:2rem auto;padding:1rem;max-width:640px}label{display:block;margin:1rem 0}input,button{font:inherit;padding:.7rem;max-width:95%}button{background:#80c1b7;border:0;border-radius:9px;color:#103e48;font-weight:bold}p{line-height:1.5}</style><h1>Teste privado de imagem</h1><p>Destinatário fixo: Comercial SK, +258 87 380 3866. Não está disponível para visitantes do catálogo. Envie apenas uma imagem de teste autorizada durante a janela de atendimento.</p><form id="f"><label>Senha de teste <input id="p" type="password" required autocomplete="off"></label><label>Imagem JPEG ou PNG <input id="photo" type="file" accept="image/jpeg,image/png" required></label><button>Enviar imagem de teste</button></form><p id="status" role="status"></p><script>f.onsubmit=async e=>{e.preventDefault();const button=f.querySelector('button');button.disabled=true;statusEl=document.getElementById('status');statusEl.textContent='A enviar...';try{const file=photo.files[0];if(!file||file.size>5*1024*1024)throw Error('Limite: 5 MB');const r=await fetch('/test-image',{method:'POST',headers:{'Content-Type':file.type,'X-SK-Test-Password':p.value},body:file});const j=await r.json();statusEl.textContent=j.ok?'Aceite pela Meta. Confirme a entrega no WhatsApp.':('Não enviado: '+j.error);}catch(e){statusEl.textContent='Falha no teste.'}finally{button.disabled=false;p.value=''}};</script></html>`;
createServer(async(req,res)=>{
 if(await quoteHandler(req,res))return;
 const reply=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))};
 if(req.method==='GET'&&req.url==='/health')return reply(200,{ok:true});
 if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});return res.end(page)}
 if(req.method!=='POST'||req.url!=='/test-image')return reply(404,{ok:false,error:'not_found'});
 if(!WHATSAPP_TOKEN||!SK_TEST_PASSWORD||SK_TEST_PASSWORD.length<20)return reply(503,{ok:false,error:'not_configured'});
 const password=req.headers['x-sk-test-password'];if(typeof password!=='string'||!timingSafeEqual(hash(password),hash(SK_TEST_PASSWORD)))return reply(403,{ok:false,error:'unauthorized'});
 if(Date.now()>until){count=0;until=Date.now()+3600000} if(count>=3||running)return reply(429,{ok:false,error:'test_limit'});
 const type=req.headers['content-type'];if(!['image/jpeg','image/png'].includes(type))return reply(415,{ok:false,error:'image_type'});
 running=true;count++;
 try{
  let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>5242880){return reply(413,{ok:false,error:'too_large'})}chunks.push(chunk)}
  const bytes=Buffer.concat(chunks);
  const valid=type==='image/jpeg'?bytes.subarray(0,3).equals(Buffer.from([255,216,255])):bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if(!valid)return reply(400,{ok:false,error:'invalid_image'});
  const fd=new FormData();fd.set('messaging_product','whatsapp');fd.set('file',new Blob([bytes],{type}),type==='image/jpeg'?'teste.jpg':'teste.png');fd.set('type',type);
  const auth={Authorization:'Bearer '+WHATSAPP_TOKEN};
  const upload=await fetch(base+'/media',{method:'POST',headers:auth,body:fd,signal:AbortSignal.timeout(20000)});
  const media=await upload.json();if(!upload.ok||!media.id)return reply(502,{ok:false,error:'media_upload_'+(media.error?.code||upload.status)});
  const send=await fetch(base+'/messages',{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to,type:'image',image:{id:media.id,caption:'SK Corporation - fotografia de teste da integração de cotações.'}}),signal:AbortSignal.timeout(20000)});
  const result=await send.json();if(!send.ok||!result.messages?.[0]?.id)return reply(502,{ok:false,error:'message_'+(result.error?.code||send.status)});
  return reply(200,{ok:true});
 }catch{return reply(502,{ok:false,error:'network_or_api'})}finally{running=false}
}).listen(Number(PORT),'0.0.0.0');
