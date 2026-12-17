const form = document.querySelector('#quote');
if (form) {
  const service = document.querySelector('#service');
  const requested = new URLSearchParams(location.search).get('solucao');
  if ([...service.options].some(option => option.value === requested)) service.value = requested;
  const model = document.querySelector('#gate-model');
  const reference = new URLSearchParams(location.search).get('modelo') || '';
  if (/^(?:AMI(?:10(?:0[1-9]|[12][0-9]|3[0-2])|20(?:0[1-8]|1[7-9]|2[0-4])|30(?:0[1-9]|1[0-9]|20))|Exemplo [1-6])$/.test(reference)) model.value = reference;
  function hasModel() {
    return ['Portões eléctricos', 'Serralharia'].includes(service.value);
  }
  function updateReference() {
    document.querySelector('#gate-reference').hidden = !hasModel();
  }
  service.addEventListener('change', updateReference);
  updateReference();
  const output = document.querySelector('#quote-text');
  const status = document.querySelector('#status');
  const whatsapp = document.querySelector('#quote-whatsapp');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const details = document.querySelector('#details').value.trim();
    output.value = 'Olá, SK Corporation. Gostaria de solicitar uma cotação para ' + service.value + (hasModel() && model.value.trim() ? ' (modelo: ' + model.value.trim() + ')' : '') + '.' + (details ? '\n\n' + details : '');
    document.querySelector('#message').hidden = false;
    status.textContent = '';
    whatsapp.href = 'https://wa.me/258873803866?text=' + encodeURIComponent(output.value);
    whatsapp.focus();
    whatsapp.click();
  });
  document.querySelector('#copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      status.textContent = 'Mensagem copiada.';
    } catch {
      output.focus();
      output.select();
      status.textContent = 'Texto seleccionado. Prima Ctrl+C ou use a opção Copiar.';
    }
  });
}


const gatePreview = document.querySelector('#gate-preview');
if (gatePreview && typeof gatePreview.showModal === 'function') {
  const enlargedImage = gatePreview.querySelector('img');
  document.querySelectorAll('.gate-photo').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      enlargedImage.src = link.href;
      enlargedImage.alt = link.querySelector('img').alt;
      gatePreview.showModal();
    });
  });
  gatePreview.querySelector('button').addEventListener('click', () => gatePreview.close());
  gatePreview.addEventListener('close', () => enlargedImage.removeAttribute('src'));
}

const homeLink = document.querySelector('[data-home-link]');
const aboutLink = document.querySelector('[data-about-link]');
const aboutSection = document.querySelector('#quem-somos');
if (homeLink && aboutLink && aboutSection) {
  const header = document.querySelector('header');
  let frame = 0;

  function updateActiveHomeLink() {
    frame = 0;
    const bounds = aboutSection.getBoundingClientRect();
    const visibleTop = header?.getBoundingClientRect().bottom ?? 0;
    const readingLine = visibleTop + (window.innerHeight - visibleTop) * 0.3;
    if (bounds.top <= readingLine && bounds.bottom > visibleTop) {
      homeLink.removeAttribute('aria-current');
      aboutLink.setAttribute('aria-current', 'location');
    } else {
      aboutLink.removeAttribute('aria-current');
      homeLink.setAttribute('aria-current', 'page');
    }
  }

  function scheduleActiveLinkUpdate() {
    if (!frame) frame = window.requestAnimationFrame(updateActiveHomeLink);
  }

  updateActiveHomeLink();
  window.addEventListener('scroll', scheduleActiveLinkUpdate, { passive: true });
  window.addEventListener('resize', scheduleActiveLinkUpdate);
  window.addEventListener('hashchange', scheduleActiveLinkUpdate);
  window.addEventListener('pageshow', scheduleActiveLinkUpdate);
}

(() => {
  const main = document.querySelector('main');
  const dialog = document.createElement('dialog');
  if (!main || typeof dialog.showModal !== 'function') return;

  const storageKey = 'sk-quote-cart-v1';
  const whatsapp = 'https://wa.me/258873803866?text=';
  let items = [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved)) {
      items = saved.filter(item => item && typeof item.name === 'string' &&
        ['SK Corporation', 'SK Decor'].includes(item.brand) &&
        Number.isSafeInteger(item.quantity) && item.quantity > 0 && item.quantity <= 999);
    }
  } catch {
    // The cart still works during this visit if browser storage is unavailable.
  }

  const attachmentDB = () => new Promise((resolve,reject) => {
    const req = indexedDB.open('sk-quote-attachments',1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  async function attachmentAction(mode,key,value) {
    const db = await attachmentDB();
    try { return await new Promise((resolve,reject) => {
      const tx=db.transaction('files',mode==='get'?'readonly':'readwrite');
      const store=tx.objectStore('files');
      const req=mode==='get'?store.get(key):mode==='put'?store.put(value,key):store.delete(key);
      tx.oncomplete=()=>resolve(req.result);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    }); } finally {db.close();}
  }
  main.addEventListener('sk:store-attachments',event => {
    const {files,resolve,reject}=event.detail;
    (async()=>{const records=[]; try {
      for(const file of files){const id=crypto.randomUUID();await attachmentAction('put',id,file);records.push({id,name:file.name,size:file.size,type:file.type});}
      resolve(records);
    }catch(error){for(const record of records)await attachmentAction('delete',record.id).catch(()=>{});reject(error)}})();
  });
  const opener = document.createElement('button');
  opener.className = 'button quote-cart-open';
  opener.type = 'button';
  opener.setAttribute('aria-haspopup', 'dialog');
  dialog.className = 'quote-cart';
  dialog.setAttribute('aria-labelledby', 'quote-cart-title');
  dialog.innerHTML = `
    <form method="dialog" class="quote-cart-header">
      <h2 id="quote-cart-title">Carrinho de cota&ccedil;&atilde;o</h2>
      <button type="submit" class="button quote-outline" autofocus>Fechar</button>
    </form>
    <p data-cart-empty>Adicione itens dos cat&aacute;logos para preparar o seu pedido.</p>
    <ul data-cart-items></ul>
    <details class="quote-registration">
      <summary><strong>10% de desconto</strong> no valor total do primeiro or&ccedil;amento</summary>
        <p class="quote-registration-offer"><strong>10% de desconto</strong> sobre o valor total do primeiro or&ccedil;amento</p>
      <form data-cart-registration>
        <label>Nome completo <input name="customer" autocomplete="name" required maxlength="100"></label>
        <div class="quote-registration-phone">
          <label>Pa&iacute;s / indicativo <select name="country" autocomplete="country"></select></label>
          <label>N&uacute;mero de WhatsApp <input name="phone" type="tel" inputmode="tel" autocomplete="tel-national" aria-describedby="registration-phone-hint" required maxlength="24"></label>
          <small id="registration-phone-hint"></small>
        </div>
        <label>E-mail <input name="email" type="email" autocomplete="email" required maxlength="254"></label>
        <label class="quote-registration-address">Cidade ou morada <input name="address" autocomplete="street-address" required maxlength="180"></label>
        <div class="quote-registration-submit"><button type="submit" class="button">Preparar envio</button><small>Confirme o envio no WhatsApp e no e-mail.</small></div>
        <div class="quote-registration-result" data-registration-fallback hidden><p role="status">Mensagem preparada. Confirme o envio em cada aplica&ccedil;&atilde;o.</p><div class="service-actions"><a class="button quote-outline" data-registration-wa target="_blank" rel="noopener">Abrir WhatsApp</a><a class="button quote-outline" data-registration-mail>Abrir e-mail</a></div></div>
      </form>
    </details>
    <div data-cart-send hidden>
      <label>Detalhes do pedido (opcional)
        <textarea rows="2" maxlength="750"></textarea>
      </label>
      <div class="service-actions"><button class="button" type="button" data-cart-share hidden>Partilhar cotação com anexos</button><a class="button" data-cart-whatsapp target="_blank" rel="noopener">Pedir cota&ccedil;&atilde;o pelo WhatsApp</a></div><p data-cart-share-status role="status" hidden style="font-size:.9rem;margin:.5rem 0 0"></p>
    </div>`;
  const feedback = document.createElement('div');
  feedback.className = 'quote-cart-feedback';
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  document.body.append(opener, dialog, feedback);

  const list = dialog.querySelector('[data-cart-items]');
  const empty = dialog.querySelector('[data-cart-empty]');
  const send = dialog.querySelector('[data-cart-send]');
  const details = send.querySelector('textarea');
  const submit = send.querySelector('a');
  const shareButton = send.querySelector('[data-cart-share]');
  const shareStatus = send.querySelector('[data-cart-share-status]');
  const download=document.createElement('button');
  download.type='button'; download.className='button'; download.textContent='Baixar PDF';download.hidden=true;
  shareButton.after(download);
  shareButton.textContent='Partilhar PDF';
  let generation=0, pdfFile=null, busy=false;
  const setShareStatus = message => { shareStatus.hidden = !message; shareStatus.textContent = message; };
  const toggle=(node,on)=>{node.hidden=!on;node.style.display=on?'':'none'};
function skPDF(details,photos){
 const objects=['','<< /Type /Catalog /Pages 2 0 R >>','','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>']
 const add=s=>objects.push(s)-1, kids=[]
 const literal=s=>Array.from(s.normalize('NFC').replace(/[–—]/g,'-').replace(/•/g,'·').replace(/[’‘]/g,"'").replace(/[“”]/g,'"')).map(c=>(c.charCodeAt(0)>255?63:c.charCodeAt(0)).toString(16).padStart(2,'0')).join('')
 const allLines=details.replace(/\s+/g,' ').trim().match(/.{1,56}(?:\s|$)|.{1,56}/gu)||['']
 const pages=[]
 if(allLines.length>5)for(let k=0;k<allLines.length;k+=60)pages.push({lines:allLines.slice(k,k+60),pair:[],i:0})
 for(let i=0;i<photos.length;i+=2)pages.push({lines:allLines.length>5?[]:allLines,pair:photos.slice(i,i+2),i})
 for(const {lines,pair,i} of pages){
  const wide=pair.length===2||(pair.length===1&&pair[0].w>pair[0].h)
  const [W,H]=wide?[841.89,595.28]:[595.28,841.89]
  let cmd='',refs=''
  const teal='0.03 0.37 0.34',ink='0.06 0.2 0.22'
  function label(x,y,size,t,bold=false,color=ink){cmd+=`BT ${color} rg /F${bold?2:1} ${size} Tf ${x} ${H-y} Td <${literal(t)}> Tj ET\n`}
  label(14,23,14,(items.every(it=>it.brand==='SK Decor')?'SK DECOR':items.some(it=>it.brand==='SK Decor')?'SK CORPORATION + SK DECOR':'SK CORPORATION'),true,teal)
  label(W-122,23,11,'Pedido de cotação',true)
  cmd+=teal+' rg 14 '+(H-29)+' '+(W-28)+' 1 re f\n'
  lines.forEach((l,k)=>label(14,42+12*k,10,l))
  const top=36+12*lines.length, height=H-top-22, width=(W-28-6*(pair.length-1))/pair.length
  pair.forEach(({w,h,src},n)=>{
   const bytes=atob(src.split(',')[1])
   const id=add(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n${bytes}\nendstream`)
   refs+='/Im'+n+' '+id+' 0 R '
   const scale=Math.min(width/w,height/h),x=14+n*(width+6)
   cmd+=`q ${w*scale} 0 0 ${h*scale} ${x+(width-w*scale)/2} ${22+(height-h*scale)/2} cm /Im${n} Do Q\n`
   label(x,H-10,8,'Imagem '+(i+n+1)+' de '+photos.length,true,teal)
  })
  label(W-94,H-10,8,'Pág. '+(kids.length+1)+' / '+pages.length)
  const stream=add(`<< /Length ${cmd.length} >>\nstream\n${cmd}endstream`)
  kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${refs} >> >> /Contents ${stream} 0 R >>`)+' 0 R')
 }
 objects[2]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.join(' ')+'] >>'
 let out='%PDF-1.4\n',xref='xref\n0 '+objects.length+'\n0000000000 65535 f \n'
 for(let i=1;i<objects.length;i++){
  xref+=String(out.length).padStart(10,'0')+' 00000 n \n'
  out+=i+' 0 obj\n'+objects[i]+'\nendobj\n'
 }
 out+=xref+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+out.length+'\n%%EOF'
 const bytes=new Uint8Array(out.length)
 for(let i=0;i<out.length;i++)bytes[i]=out.charCodeAt(i)
 return bytes
}

  async function photoForPDF(record){
    const blob=await attachmentAction('get',record.id);
    if(!blob)throw Error();
    const b=await createImageBitmap(blob);
    try{
      const s=Math.min(1,1920/Math.max(b.width,b.height)),canvas=document.createElement('canvas');
      const w=canvas.width=Math.max(1,Math.round(b.width*s)),h=canvas.height=Math.max(1,Math.round(b.height*s));
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.drawImage(b,0,0,w,h);
      const src=canvas.toDataURL('image/jpeg',.84);
      if(!src.startsWith('data:image/jpeg;base64,'))throw Error();
      return {w,h,src};
    }finally{b.close()}
  }
  let timer;
  function prepareQuoteShare(){
    const seq=++generation;
    clearTimeout(timer);pdfFile=null;resetPDF();
    const records=items.flatMap(it=>it.attachments||[]);
    toggle(download,false);toggle(shareButton,false);toggle(submit,!records.length);
    submit.textContent=records.length?'Abrir WhatsApp':'Pedir cotação pelo WhatsApp';
    setShareStatus('');
    if(!records.length||!dialog.open||dialog.dataset.view!=='cart')return;
    warmPDF();
    setShareStatus('A preparar o PDF…');
    timer=setTimeout(async()=>{
      try{
        const photos=[];
        for(const record of records){
          let photo=photoCache.get(record);
          if(!photo){photo=await photoForPDF(record);photoCache.set(record,photo)}
          photos.push(photo);
          if(seq!==generation)return;
        }
        let n=0;
        const summary=items.map(it=>{
          const refs=(it.attachments||[]).map(()=>++n);
          return it.quantity+' x '+it.name+' ('+it.brand+')'+(refs.length?' · Foto '+refs.join(', '):'');
        }).concat(details.value.trim()||[]).join(' | ');
        pdfFile=new File([skPDF(summary,photos)],'SK-Pedido-de-cotacao.pdf',{type:'application/pdf'});
        shareButton.textContent='Enviar cotação pelo WhatsApp';
        download.className='button quote-outline';
        toggle(shareButton,true);noticePDF();
      }catch{if(seq===generation)setShareStatus('Não foi possível preparar o PDF. Remova e volte a adicionar as fotos.')}
    },200);
  }
  download.onclick=()=>{
    if(!pdfFile)return;
    const url=URL.createObjectURL(pdfFile),a=document.createElement('a');
    a.href=url;a.download=pdfFile.name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    toggle(shareButton,false);toggle(download,false);toggle(submit,true);
    setShareStatus('No WhatsApp, anexe o PDF em Documento antes de enviar.');
    const retry=document.createElement('button');
    retry.type='button';retry.textContent='Baixar novamente';retry.style.cssText='display:block;background:none;border:0;text-decoration:underline;color:inherit;cursor:pointer;padding:.5rem 0';
    retry.onclick=()=>download.click();shareStatus.append(retry);
  };
  const apiPDF='https://sk-corporation-whatsapp-api.onrender.com';
  const checker=document.createElement('div');
  shareStatus.before(checker);
  let widgetPDF,loadingPDF,connectionPDF,connectedAt=0;
  const photoCache=new WeakMap();
  function warmPDF(){
    if(!connectionPDF||Date.now()-connectedAt>240000){
      connectedAt=Date.now();
      connectionPDF=fetch(apiPDF+'/pdf',{cache:'no-store',signal:AbortSignal.timeout(90000)})
        .then(r=>r.json()).catch(()=>{connectionPDF=null;return null});
    }
    if(!window.turnstile&&!loadingPDF){
      loadingPDF=new Promise(resolve=>{
        const s=document.createElement('script');
        s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        s.onload=()=>resolve(true);s.onerror=()=>{loadingPDF=null;resolve(false)};document.head.append(s);
      });
    }
    return Promise.all([connectionPDF,loadingPDF]);
  }
  function resetPDF(){
    if(widgetPDF!=null){window.turnstile.remove(widgetPDF);widgetPDF=null}
    checker.replaceChildren();shareButton.disabled=false;
    submit.target='_blank';refreshLink();
  }
  function noticePDF(){
    setShareStatus('Ao continuar, o PDF é guardado por 72 horas. Quem tiver o link poderá abri-lo. ');
    const privacy=document.createElement('a');privacy.href='/politica-de-privacidade/';privacy.target='_blank';privacy.rel='noopener';privacy.textContent='Privacidade';shareStatus.append(privacy);
  }
  const hexPDF=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  async function sealPDF(file){
    const secret=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
    const key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt']);
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,await file.arrayBuffer());
    const id=hexPDF(new Uint8Array(await crypto.subtle.digest('SHA-256',secret)).slice(0,16));
    const token=btoa(String.fromCharCode(...secret)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
    return {body:new Blob([iv,encrypted]),id,token};
  }
  shareButton.onclick=async()=>{
    const file=pdfFile,seq=generation;
    if(!file||shareButton.disabled)return;
    shareButton.disabled=true;
    setShareStatus('A preparar o link do PDF…');
    const fail=()=>{
      if(seq!==generation)return;
      resetPDF();toggle(download,true);
      setShareStatus('Não foi possível criar o link. Tente novamente ou baixe o PDF para o anexar manualmente.');
    };
    try{
      const sealing=sealPDF(file).catch(()=>null);
      const [config]=await warmPDF();
      if(!config?.siteKey||!window.turnstile)throw Error();
      if(seq!==generation)return;
      setShareStatus('A verificar o pedido…');
      let started=false;
      widgetPDF=window.turnstile.render(checker,{sitekey:config.siteKey,action:'sk_quote',size:'flexible',appearance:'interaction-only',
        'error-callback':()=>{if(!started)fail()},'expired-callback':()=>{if(!started)fail()},
        callback:async token=>{
          if(started||seq!==generation)return;
          started=true;
          try{
            const sealed=await sealing;
            if(!sealed)throw Error();
            if(seq!==generation)return;
            setShareStatus('A guardar o PDF…');
            const r=await fetch(apiPDF+'/pdf',{method:'POST',headers:{'X-Check':token,'X-Doc':sealed.id,'Content-Type':'application/octet-stream'},body:sealed.body,signal:AbortSignal.timeout(120000)});
            const result=await r.json();
            if(!r.ok||result.id!==sealed.id)throw Error();
            if(seq!==generation)return;
            resetPDF();
            const link='https://sk-corporation.onrender.com/p/#'+sealed.token;
            submit.href=whatsapp+encodeURIComponent(compactQuote(link));
            submit.target='_self';toggle(shareButton,false);toggle(download,false);toggle(submit,true);
            setShareStatus('PDF pronto. Confirme o envio no WhatsApp.');
            location.assign(submit.href);
          }catch{fail()}
        }
      });
    }catch{fail()}
  };
  dialog.addEventListener('close',()=>{generation++;clearTimeout(timer);pdfFile=null;resetPDF()});

  const registration = dialog.querySelector('.quote-registration');
  const registrationForm = registration.querySelector('form');
  const dialogTitle = dialog.querySelector('#quote-cart-title');
  const customerName = registrationForm.elements.customer;
  const customerPhone = registrationForm.elements.phone;
  const customerEmail = registrationForm.elements.email;
  const address = registrationForm.elements.address;
  const country = registrationForm.elements.country;
  const phoneHint = registrationForm.querySelector('#registration-phone-hint');
  // National mobile lengths from Google libphonenumber metadata.
  const numberingPlans = {"AC":["247",[5]],"AD":["376",[6,9]],"AE":["971",[9],1],"AF":["93",[9],1],"AG":["1",[10]],"AI":["1",[10]],"AL":["355",[9],1],"AM":["374",[8],1],"AO":["244",[9]],"AR":["54",[10,11],1],"AS":["1",[10]],"AT":["43",[7,8,9,10,11,12,13],1],"AU":["61",[9],1],"AW":["297",[7]],"AX":["358",[6,7,8,9,10],1],"AZ":["994",[9],1],"BA":["387",[8,9],1],"BB":["1",[10]],"BD":["880",[10],1],"BE":["32",[9],1],"BF":["226",[8]],"BG":["359",[8,9],1],"BH":["973",[8]],"BI":["257",[8]],"BJ":["229",[10]],"BL":["590",[9],1],"BM":["1",[10]],"BN":["673",[7]],"BO":["591",[8],1],"BQ":["599",[7]],"BR":["55",[11],1],"BS":["1",[10]],"BT":["975",[8]],"BW":["267",[8]],"BY":["375",[9]],"BZ":["501",[7]],"CA":["1",[10]],"CC":["61",[9],1],"CD":["243",[7,9],1],"CF":["236",[8]],"CG":["242",[9]],"CH":["41",[9],1],"CI":["225",[10]],"CK":["682",[5]],"CL":["56",[9]],"CM":["237",[9]],"CN":["86",[11],1],"CO":["57",[10],1],"CR":["506",[8]],"CU":["53",[8],1],"CV":["238",[7]],"CW":["599",[7,8]],"CX":["61",[9],1],"CY":["357",[8]],"CZ":["420",[9]],"DE":["49",[10,11],1],"DJ":["253",[8]],"DK":["45",[8]],"DM":["1",[10]],"DO":["1",[10]],"DZ":["213",[9],1],"EC":["593",[9],1],"EE":["372",[7,8]],"EG":["20",[10],1],"EH":["212",[9],1],"ER":["291",[7],1],"ES":["34",[9]],"ET":["251",[9],1],"FI":["358",[6,7,8,9,10],1],"FJ":["679",[7]],"FK":["500",[5]],"FM":["691",[7]],"FO":["298",[6]],"FR":["33",[9],1],"GA":["241",[7,8]],"GB":["44",[10],1],"GD":["1",[10]],"GE":["995",[9],1],"GF":["594",[9],1],"GG":["44",[10],1],"GH":["233",[9],1],"GI":["350",[8]],"GL":["299",[6]],"GM":["220",[7,9]],"GN":["224",[9]],"GP":["590",[9],1],"GQ":["240",[9]],"GR":["30",[10]],"GT":["502",[8]],"GU":["1",[10]],"GW":["245",[9]],"GY":["592",[7]],"HK":["852",[8]],"HN":["504",[8]],"HR":["385",[8,9],1],"HT":["509",[8]],"HU":["36",[9]],"ID":["62",[9,10,11,12],1],"IE":["353",[9],1],"IL":["972",[9],1],"IM":["44",[10],1],"IN":["91",[10],1],"IO":["246",[7]],"IQ":["964",[10],1],"IR":["98",[10],1],"IS":["354",[7,9]],"IT":["39",[9,10]],"JE":["44",[10],1],"JM":["1",[10]],"JO":["962",[9],1],"JP":["81",[10],1],"KE":["254",[9],1],"KG":["996",[9],1],"KH":["855",[8,9],1],"KI":["686",[8],1],"KM":["269",[7]],"KN":["1",[10]],"KP":["850",[10],1],"KR":["82",[9,10],1],"KW":["965",[8]],"KY":["1",[10]],"KZ":["7",[10]],"LA":["856",[9,10],1],"LB":["961",[7,8],1],"LC":["1",[10]],"LI":["423",[7,9],1],"LK":["94",[9],1],"LR":["231",[7,9],1],"LS":["266",[8]],"LT":["370",[8],1],"LU":["352",[9]],"LV":["371",[8]],"LY":["218",[9],1],"MA":["212",[9],1],"MC":["377",[8,9],1],"MD":["373",[8],1],"ME":["382",[8],1],"MF":["590",[9],1],"MG":["261",[9],1],"MH":["692",[7]],"MK":["389",[8],1],"ML":["223",[8]],"MM":["95",[7,8,9,10],1],"MN":["976",[8],1],"MO":["853",[8]],"MP":["1",[10]],"MQ":["596",[9],1],"MR":["222",[8]],"MS":["1",[10]],"MT":["356",[8]],"MU":["230",[8]],"MV":["960",[7]],"MW":["265",[9],1],"MX":["52",[10]],"MY":["60",[9,10],1],"MZ":["258",[9]],"NA":["264",[9],1],"NC":["687",[6]],"NE":["227",[8]],"NF":["672",[6]],"NG":["234",[10],1],"NI":["505",[8]],"NL":["31",[9,11],1],"NO":["47",[8]],"NP":["977",[10],1],"NR":["674",[7]],"NU":["683",[4,7]],"NZ":["64",[8,9,10],1],"OM":["968",[8]],"PA":["507",[7,8]],"PE":["51",[9],1],"PF":["689",[8]],"PG":["675",[8]],"PH":["63",[10],1],"PK":["92",[10],1],"PL":["48",[9]],"PM":["508",[6,9],1],"PR":["1",[10]],"PS":["970",[9],1],"PT":["351",[9]],"PW":["680",[7]],"PY":["595",[9],1],"QA":["974",[8]],"RE":["262",[9],1],"RO":["40",[9],1],"RS":["381",[8,9,10],1],"RU":["7",[10]],"RW":["250",[9],1],"SA":["966",[9],1],"SB":["677",[5,7]],"SC":["248",[7]],"SD":["249",[9],1],"SE":["46",[9],1],"SG":["65",[8]],"SH":["290",[5]],"SI":["386",[8],1],"SJ":["47",[8]],"SK":["421",[9],1],"SL":["232",[8],1],"SM":["378",[8]],"SN":["221",[9]],"SO":["252",[7,8,9],1],"SR":["597",[7]],"SS":["211",[9],1],"ST":["239",[7]],"SV":["503",[8]],"SX":["1",[10]],"SY":["963",[9],1],"SZ":["268",[8]],"TA":["290",[4]],"TC":["1",[10]],"TD":["235",[8]],"TG":["228",[8]],"TH":["66",[9],1],"TJ":["992",[9]],"TK":["690",[4,5,6,7]],"TL":["670",[8]],"TM":["993",[8]],"TN":["216",[8]],"TO":["676",[7]],"TR":["90",[10],1],"TT":["1",[10]],"TV":["688",[6,7]],"TW":["886",[9],1],"TZ":["255",[9],1],"UA":["380",[9],1],"UG":["256",[9],1],"US":["1",[10]],"UY":["598",[8],1],"UZ":["998",[9]],"VA":["39",[9,10]],"VC":["1",[10]],"VE":["58",[10],1],"VG":["1",[10]],"VI":["1",[10]],"VN":["84",[9],1],"VU":["678",[7]],"WF":["681",[6]],"WS":["685",[7,10]],"XK":["383",[8],1],"YE":["967",[9],1],"YT":["262",[9],1],"ZA":["27",[9],1],"ZM":["260",[9],1],"ZW":["263",[9],1]};
  const regionNames = new Intl.DisplayNames(['pt'], { type: 'region' });
  const regions = Object.keys(numberingPlans).sort((a, b) => regionNames.of(a).localeCompare(regionNames.of(b), 'pt'));
  for (const region of regions) {
    country.add(new Option(regionNames.of(region) + ' (+' + numberingPlans[region][0] + ')', region));
  }
  country.value = 'MZ';
  const lengthLabel = lengths => lengths.join(' / ') + ' d\u00edgitos';
  function updatePhoneHint() {
    const [code, lengths] = numberingPlans[country.value];
    phoneHint.textContent = 'Introduza ' + lengthLabel(lengths) + ' sem o +' + code + '.';
    customerPhone.placeholder = country.value === 'MZ' ? '84 123 4567' : '';
    customerPhone.setCustomValidity('');
  }
  country.addEventListener('change', updatePhoneHint);
  updatePhoneHint();
  const registrationFallback = registrationForm.querySelector('[data-registration-fallback]');
  const registrationWhatsApp = registrationForm.querySelector('[data-registration-wa]');
  const registrationEmail = registrationForm.querySelector('[data-registration-mail]');
  function clearRegistrationLinks() {
    registrationFallback.hidden = true;
    registrationWhatsApp.removeAttribute('href');
    registrationEmail.removeAttribute('href');
  }
  let feedbackTimer;

  registrationForm.addEventListener('submit', event => {
    event.preventDefault();
    const name = customerName.value.trim();
    const entered = customerPhone.value.trim();
    const [code, lengths, trunkZero] = numberingPlans[country.value];
    const international = entered.startsWith('+') || entered.startsWith('00');
    let national = (entered.startsWith('00') ? entered.slice(2) : entered).replace(/\D/g, '');
    const prefixMatches = !international || national.startsWith(code);
    if (international && prefixMatches) national = national.slice(code.length);
    if (!international && trunkZero && national.startsWith('0') && !lengths.includes(national.length)) national = national.slice(1);
    const phone = '+' + code + national;
    const cityOrAddress = address.value.trim();
    const email = customerEmail.value.trim();
    customerName.setCustomValidity(name ? '' : 'Indique o seu nome.');
    customerPhone.setCustomValidity(prefixMatches && /^\+?[\d ().-]+$/.test(entered) && lengths.includes(national.length)
      ? '' : 'Para ' + regionNames.of(country.value) + ', indique ' + lengthLabel(lengths) + ' sem o indicativo.');
    address.setCustomValidity(cityOrAddress ? '' : 'Indique a cidade ou a morada.');
    if (!registrationForm.reportValidity()) return;

    const reference = 'SK-' + code + national;
    const message = 'Ol\u00e1! Gostaria de me cadastrar na SK Corporation / SK Decor e solicitar ' +
      '10% de desconto no valor total do meu primeiro or\u00e7amento.\n\n' +
      'Refer\u00eancia do cadastro: ' + reference + '\nNome: ' + name + '\nWhatsApp: ' + phone + '\nE-mail: ' + email + '\nCidade ou morada: ' + cityOrAddress +
      (items.length ? '\n\n' + quoteMessage() : '');
    registrationWhatsApp.href = whatsapp + encodeURIComponent(message);
    const subject = 'Cadastro SK - ' + reference;
    registrationEmail.href = 'mailto:comercial@skcorp.co.za?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(message);
    registrationFallback.hidden = false;
    window.open(registrationWhatsApp.href, '_blank', 'noopener');
    registrationEmail.click();
  });
  registrationForm.addEventListener('input', clearRegistrationLinks);
  for (const field of [customerName, customerPhone, address]) {
    field.addEventListener('input', () => field.setCustomValidity(''));
  }

  function compactQuote(link){
    const lines=items.map(it=>{
      const parts=it.name.split(/\s*\|\s*/).filter(t=>!/:\s*a definir\b/i.test(t));
      return '• '+it.quantity+' × '+parts.join(' · ');
    });
    const count=items.reduce((n,it)=>n+(it.attachments?.length||0),0);
    const heading='*Pedido de cotação*\nOlá! Gostaria de receber um orçamento.';
    const end='\n\n*PDF com '+count+(count===1?' foto':' fotos')+'* · válido por 72 h\n'+link;
    const note=details.value.trim();
    const full=heading+'\n\n'+lines.join('\n')+(note?'\n\n'+note:'')+end;
    return full.length<=600&&encodeURIComponent(full).length<1800?full:heading+'\n\n'+items.length+(items.length===1?' artigo':' artigos')+' · detalhes no PDF'+end;
  }
  function quoteMessage() {
    const lines=items.map(item=>'- '+item.quantity+' x '+item.name+' ('+item.brand+')'+(item.attachments?.length?' · '+item.attachments.length+' foto(s) no PDF':''));
    const note = details.value.trim();
    return 'Gostaria de pedir uma cota\u00e7\u00e3o para os seguintes itens:\n\n' +
      lines.join('\n') + (note ? '\n\nDetalhes: ' + note : '');
  }

  function refreshLink() {
    submit.href = whatsapp + encodeURIComponent('Ol\u00e1! ' + quoteMessage());
  }

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(items)); } catch {}
    const count = items.reduce((total, item) => total + item.quantity, 0);
    opener.textContent = 'Carrinho de cota\u00e7\u00e3o (' + count + ')';
    refreshLink();
    syncGateSelections();
  }

  function render() {
    empty.hidden = items.length > 0;
    send.hidden = items.length === 0;
    clearRegistrationLinks();

    list.replaceChildren();
    for (const [index, item] of items.entries()) {
      const row = document.createElement('li');
      row.innerHTML = '<div><strong></strong><small></small></div>' +
        '<label>Qtd. <input type="number" min="1" max="999" step="1" required></label>' +
        '<button class="button quote-outline" type="button">Remover</button>';
      row.querySelector('strong').textContent = item.name;
      row.querySelector('small').textContent = item.brand;
      if (Array.isArray(item.attachments) && item.attachments.length) {
        const area=document.createElement('div');
        area.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:8px';
        for(const attachment of item.attachments){
          const drop=document.createElement('button'),thumb=document.createElement('img'),badge=document.createElement('span');
          drop.type='button';drop.setAttribute('aria-label','Remover foto '+attachment.name);
          drop.style.cssText='position:relative;width:68px;height:68px;padding:0;border:1px solid #b6d4cb;border-radius:9px;background:#f5faf8;cursor:pointer';
          thumb.alt='Foto';thumb.style.cssText='width:100%;height:100%;object-fit:contain;border-radius:8px';
          badge.textContent='×';badge.style.cssText='position:absolute;right:-2px;top:-2px;border-radius:50%;background:#133738;color:white;width:23px;line-height:23px;font-size:18px';
          attachmentAction('get',attachment.id).then(blob=>{
            if(!blob||!thumb.isConnected)return;
            const url=URL.createObjectURL(blob);
            thumb.onload=thumb.onerror=()=>URL.revokeObjectURL(url);thumb.src=url;
          }).catch(()=>{thumb.alt='Indisponível'});
          drop.append(thumb,badge);area.append(drop);
          drop.onclick=()=>{if(busy)return;item.attachments=item.attachments.filter(a=>a.id!==attachment.id);attachmentAction('delete',attachment.id).catch(()=>{});render()};
        }
        row.firstElementChild.append(area);
      }
      const quantity = row.querySelector('input[type=number]');
      const picker=document.createElement('input'),addPhoto=document.createElement('button');
      picker.type='file';picker.multiple=true;picker.accept='image/jpeg,image/png,image/webp';picker.hidden=true;picker.style.display='none';
      addPhoto.type='button';addPhoto.className='button quote-outline';addPhoto.textContent='+ Anexar fotos';
      addPhoto.style.cssText='padding:.4rem .7rem;font-size:.85rem;margin-top:.5rem';
      addPhoto.onclick=()=>{picker.click();warmPDF()};
      picker.onchange=async()=>{
        const files=Array.from(picker.files);picker.value='';
        if(!files.length||busy)return;
        if(files.length+items.reduce((n,it)=>n+(it.attachments?.length||0),0)>5)return setShareStatus('Seleccione até cinco imagens por pedido.');
        if(files.some(f=>!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>10485760))return setShareStatus('Escolha imagens JPG, PNG ou WebP até 10 MB cada.');
        addPhoto.disabled=true;busy=true;send.inert=true;list.inert=true;
        try{
          const records=await new Promise((resolve,reject)=>main.dispatchEvent(new CustomEvent('sk:store-attachments',{detail:{files,resolve,reject}})));
          if(!items.includes(item)){records.forEach(a=>attachmentAction('delete',a.id).catch(()=>{}));return}
          item.attachments=(item.attachments||[]).concat(records);render();
        }catch{setShareStatus('Não foi possível guardar as fotos neste dispositivo.');addPhoto.disabled=false}
        finally{busy=false;send.inert=false;list.inert=false}
      };
      row.firstElementChild.append(picker,addPhoto);
      quantity.value = item.quantity;
      quantity.setAttribute('aria-label', 'Quantidade de ' + item.name);
      quantity.addEventListener('change', () => {
        item.quantity = quantity.validity.valid ? quantity.valueAsNumber : item.quantity;
        quantity.value = item.quantity;
        save();
        prepareQuoteShare();
      });
      const remove = row.lastElementChild;
      remove.setAttribute('aria-label', 'Remover ' + item.name);
      remove.addEventListener('click', () => {
        for(const attachment of item.attachments||[]) attachmentAction('delete',attachment.id).catch(()=>{});
        items.splice(index, 1);
        render();
        (list.children[Math.min(index, items.length - 1)]?.querySelector('button') ||
          dialog.querySelector('button')).focus();
      });
      list.append(row);
    }
    save();
    prepareQuoteShare();
  }

  function syncGateSelections() {
    for (const button of main.querySelectorAll('[data-gate-selection]')) {
      const selected = items.some(item => item.name === button.dataset.gateSelection && item.brand === 'SK Corporation');
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
      button.title = selected ? 'Remover do carrinho' : 'Adicionar ao carrinho';
      button.setAttribute('aria-label', (selected ? 'Remover ' : 'Adicionar ') + button.dataset.gateSelection + (selected ? ' do carrinho' : ' ao carrinho'));
    }
  }
  function compactGateActions(link, name, brand) {
    const info = link.closest('.gate-info');
    const customize = info?.querySelector('[data-metal-custom]');
    if (!customize || brand !== 'SK Corporation') return false;
    const actions = document.createElement('div');
    actions.className = 'gate-compact-actions';
    const select = document.createElement('button');
    select.type = 'button';
    select.className = 'gate-icon-action gate-select';
    select.dataset.gateSelection = name;
    select.innerHTML = '<svg class="gate-plus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><svg class="gate-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
    select.addEventListener('click', () => {
      const index = items.findIndex(item => item.name === name && item.brand === brand);
      if (index >= 0) {
        for (const attachment of items[index].attachments || []) attachmentAction('delete', attachment.id).catch(()=>{});
        items.splice(index, 1);
      } else items.push({name,brand,quantity:1});
      render();
      feedback.hidden = false;
      feedback.textContent = name + (index >= 0 ? ' removido do carrinho.' : ' adicionado ao carrinho.');
      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(() => { feedback.hidden = true; }, 3000);
    });
    customize.className = 'gate-icon-action gate-customize';
    customize.title = 'Personalizar modelo';
    customize.setAttribute('aria-label', 'Personalizar ' + (customize.dataset.model || name));
    customize.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="var(--paper)"/><circle cx="16" cy="12" r="2" fill="var(--paper)"/><circle cx="10" cy="18" r="2" fill="var(--paper)"/></svg>';
    link.classList.add('gate-quote-link');
    link.dataset.cartSource = 'true';
    customize.before(actions);
    actions.append(link, customize, select);
    syncGateSelections();
    return true;
  }

  function addQuoteButtons(root) {
    const links = root.matches('a[href]') ? [root] : root.querySelectorAll('a[href]');
    for (const link of links) {
      if (link.dataset.cartSource) continue;
      const url = new URL(link.href);
      const service = url.origin === location.origin && url.pathname.endsWith('/contactos/') &&
        url.searchParams.get('solucao');
      const subject = url.protocol === 'mailto:' && url.pathname === 'comercial@sk-decor.com' &&
        url.searchParams.get('subject');
      const decorItem = subject && subject.match(/^Pedido de proposta SK Decor\s+(?:\u2014|-)\s+(.+)$/i)?.[1];
      if (!service && !decorItem) continue;
      const model = service && url.searchParams.get('modelo');
      const name = decorItem || (model ? service + ' \u2014 ' + model : service);
      const brand = decorItem ? 'SK Decor' : 'SK Corporation';
      if (link.closest('.gate-card') && compactGateActions(link, name, brand)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button quote-outline quote-cart-add';
      button.innerHTML = '<span class="quote-cart-add-icon" aria-hidden="true"></span><span class="quote-cart-add-label">Adicionar</span>';
      button.setAttribute('aria-label', 'Adicionar ' + name + ' ao carrinho');
      const label = button.querySelector('.quote-cart-add-label');
      let addedTimer;
      button.addEventListener('click', () => {
        clearTimeout(addedTimer);
        label.textContent = 'Adicionado';
        button.classList.add('is-added');
        addedTimer = setTimeout(() => {
          label.textContent = 'Adicionar';
          button.classList.remove('is-added');
        }, 1600);
        const item = items.find(entry => entry.name === name && entry.brand === brand);
        if (item && item.quantity < 999) item.quantity++;
        if (!item) items.push({ name, brand, quantity: 1 });
        render();
        feedback.hidden = false;
        feedback.textContent = item ? name + ' \u00b7 quantidade: ' + item.quantity : name + ' adicionado ao carrinho.';
        clearTimeout(feedbackTimer);
        feedbackTimer = setTimeout(() => { feedback.hidden = true; }, 3000);
      });
      link.dataset.cartSource = 'true';
      const actions = document.createElement('div');
      actions.className = 'quote-cart-actions';
      link.before(actions);
      actions.append(link, button);
    }
  }

  function openCart(registrationOnly = false) {
    dialog.dataset.view = registrationOnly ? 'registration' : 'cart';
    dialogTitle.textContent = registrationOnly ? 'Cadastro de cliente' : 'Carrinho de cota\u00e7\u00e3o';
    registration.open = registrationOnly;
    clearRegistrationLinks();
    dialog.showModal();
    prepareQuoteShare();
    if (registrationOnly) customerName.focus();
  }

  main.addEventListener('sk:custom-quote', event => {
    const request = event.detail;
    if (!request || typeof request.name !== 'string' || !request.name.trim() || request.name.length > 1800) return;
    const quantity = Number(request.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999) return;
    const name = request.name.trim();
    const attachments=Array.isArray(request.attachments)?request.attachments:[];
    const existing = !attachments.length && items.find(item => item.brand === 'SK Corporation' && item.name === name && !item.attachments?.length);
    if (existing) existing.quantity = Math.min(999, existing.quantity + quantity);
    else items.push({name, brand:'SK Corporation', quantity, attachments});
    render();
    openCart();
  });
  opener.addEventListener('click', () => openCart());
  const homeHero = main.querySelector('.home-hero');
  if (homeHero) {
    const base = document.currentScript.src;
    const offer = document.createElement('section');
    offer.className = 'wrap quote-offer';
    offer.setAttribute('aria-label', 'Destaques');
    offer.innerHTML = `
      <div class="quote-offer-track">
        <article class="quote-offer-slide">
          <div class="quote-offer-copy">
            <div><h2><span class="quote-offer-percent">10%</span> de desconto</h2>
            <p>Sobre o valor total do primeiro or&ccedil;amento.</p></div>
            <div class="quote-offer-action">
              <button type="button" class="button" aria-haspopup="dialog" data-offer-register>Cadastrar-me</button>
              <small>Envio pelo WhatsApp e e-mail</small>
            </div>
          </div>
          <img class="quote-offer-photo" alt="" width="1536" height="1024" decoding="async">
        </article>
        <article class="quote-offer-slide" inert>
          <div class="quote-offer-copy">
            <div><h2>Mais controlo sobre o seu espa&ccedil;o</h2>
            <p>Explore as nossas solu&ccedil;&otilde;es de seguran&ccedil;a e automa&ccedil;&atilde;o.</p></div>
            <a class="button" data-offer-solutions>Ver solu&ccedil;&otilde;es</a>
          </div>
          <img class="quote-offer-photo" alt="" decoding="async">
        </article>
        <article class="quote-offer-slide" inert>
          <div class="quote-offer-copy">
            <div><h2>V&aacute;rios produtos, uma s&oacute; cota&ccedil;&atilde;o</h2>
            <p>Re&uacute;na modelos e servi&ccedil;os no carrinho antes de enviar o pedido.</p></div>
            <a class="button" data-offer-catalogues>Ver cat&aacute;logos</a>
          </div>
          <img class="quote-offer-photo" alt="" decoding="async">
        </article>
      </div>
      <div class="quote-offer-controls" aria-label="Controlos dos destaques">
        <button type="button" data-offer-prev aria-label="Destaque anterior">&lsaquo;</button>
        <button type="button" data-offer-dot aria-label="Desconto" aria-current="true">1</button>
        <button type="button" data-offer-dot aria-label="Seguran&ccedil;a e automa&ccedil;&atilde;o">2</button>
        <button type="button" data-offer-dot aria-label="Carrinho de cota&ccedil;&atilde;o">3</button>
        <button type="button" data-offer-next aria-label="Pr&oacute;ximo destaque">&rsaquo;</button>
        <button type="button" data-offer-pause>Pausar</button>
      </div>`;
    const slides = [...offer.querySelectorAll('.quote-offer-slide')];
    const dots = [...offer.querySelectorAll('[data-offer-dot]')];
    const track = offer.querySelector('.quote-offer-track');
    const pause = offer.querySelector('[data-offer-pause]');
    const photos = ['cadastro-cliente.jpg', 'solucoes/cctv/instalacao.webp', 'solucoes/cctv/monitorizacao.webp'];
    slides.forEach((slide, i) => { slide.querySelector('img').src = new URL(photos[i], base).href; });
    offer.querySelector('[data-offer-solutions]').href = new URL('solucoes/', base).href;
    offer.querySelector('[data-offer-catalogues]').href = new URL('sk-decor/#catalogos-sk-decor', base).href;
    offer.querySelector('[data-offer-register]').addEventListener('click', () => openCart(true));

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let active = 0;
    let playing = !reducedMotion.matches;
    let timer;
    const schedule = () => {
      clearTimeout(timer);
      pause.textContent = playing ? 'Pausar' : 'Reproduzir';
      if (playing && !document.hidden && !offer.matches(':hover, :focus-within') && !dialog.open) {
        timer = setTimeout(() => show(active + 1), 5000);
      }
    };
    function show(index) {
      active = (index + slides.length) % slides.length;
      track.style.transform = 'translateX(-' + active * 100 + '%)';
      slides.forEach((slide, i) => { slide.inert = i !== active; });
      dots.forEach((dot, i) => {
        if (i === active) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      schedule();
    }
    dots.forEach((dot, index) => dot.addEventListener('click', () => show(index)));
    offer.querySelector('[data-offer-prev]').addEventListener('click', () => show(active - 1));
    offer.querySelector('[data-offer-next]').addEventListener('click', () => show(active + 1));
    pause.addEventListener('click', () => { playing = !playing; schedule(); });
    for (const event of ['mouseenter', 'mouseleave', 'focusin']) offer.addEventListener(event, schedule);
    offer.addEventListener('focusout', () => requestAnimationFrame(schedule));
    document.addEventListener('visibilitychange', schedule);
    dialog.addEventListener('close', schedule);
    reducedMotion.addEventListener('change', () => { playing = !reducedMotion.matches; schedule(); });
    homeHero.after(offer);
    schedule();
  }
  details.addEventListener('input',()=>{refreshLink();prepareQuoteShare()});
  addQuoteButtons(main);
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) addQuoteButtons(node);
      }
    }
  }).observe(main, { childList: true, subtree: true });
  render();
})();

;(()=>{
 function privacyFooter(){
   const menu=document.querySelector('footer .footer-nav ul,footer .decor-footer-links,footer nav,footer');
   if(!menu||menu.querySelector('a[href*="politica-de-privacidade"]'))return;
   const link=document.createElement('a');
   link.href='/politica-de-privacidade/';
   link.textContent='Política de Privacidade';
   if(menu.tagName==='UL'){const li=document.createElement('li');li.append(link);menu.append(li)}
   else menu.append(link);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',privacyFooter);else privacyFooter();
})();
