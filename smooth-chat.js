/* smooth-chat.js — إرسال فوري بدون ترميش/اختفاء، وبدون إعادة رسم المحادثة أثناء الكتابة */
(()=>{
const sig=()=>(S.msgs[S.chat]||[]).map(m=>[m.id,m.read_at,m.delivered_at,m.opened_at,m.media].join('|')).join(';');
let last='',lastChat=null;
window.__chatSigSync=()=>{last=sig();lastChat=S.tab==='chats'?S.chat:null};
const typing=()=>{const a=document.activeElement;return (a&&a.id==='mi')||window.__kb};

/* لا نعيد رسم المحادثة إذا ما تغير شي وأنت تكتب (هذا اللي كان يسبب الترميش) */
const prev=draw;
window.draw=draw=function(){
 if(S.tab==='chats'&&S.chat&&S.chat===lastChat&&typing()&&document.querySelector('#v .m')&&sig()===last)return;
 const r=prev.apply(this,arguments);
 lastChat=S.tab==='chats'?S.chat:null;last=sig();return r};

/* إرسال فوري: الرسالة تظهر بنفس اللحظة، والرفع بالخلفية */
window.send=send=async function(){
 const i=document.getElementById('mi');if(!i)return;
 const t=i.value.trim();if(!t)return;
 const peer=S.chat,box=document.querySelector('#v .m');
 if(!peer||!box)return;
 /* v164: طلب الإرسال ينطلق أول شي (قبل أي شغل على الشاشة) */
 const req=Promise.resolve(sb.from('messages').insert({receiver:peer,body:t}).select().single()).then(r=>r,e=>({data:null,error:e}));
 i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));
 const tid='tmp'+Date.now()+Math.random().toString(36).slice(2,6);
 const tmp={id:tid,sender:S.user.id,receiver:peer,body:t,kind:'text',created_at:new Date().toISOString()};
 window.__bcSend&&window.__bcSend(peer,tmp); /* بث فوري قبل الحفظ */
 const arr=(S.msgs[peer]=S.msgs[peer]||[]);arr.push(tmp);
 box.insertAdjacentHTML('beforeend',bubble2(tmp));box.scrollTop=box.scrollHeight;
 last=sig();lastChat=peer;
 try{i.focus({preventScroll:true})}catch(e){}
 /* 🕓 = لسا ما وصلت للسيرفر، ✓ = انرسلت فعلاً */
 const tick=(el,to)=>{const sm=el&&el.querySelector('small.t9');if(sm)sm.textContent=sm.textContent.replace(/\s*(✓✓?|🕓)\s*$/,'')+' '+to};
 /* v165: تظهر ✓ فوراً بدون ساعة — الساعة تطلع فقط إذا تأخر الإرسال أكثر من ثانية ونص */
 tick(box.querySelector(`[data-id="${tid}"]`),'✓');
 const slow=setTimeout(()=>{const e0=document.querySelector(`#v .m [data-id="${tid}"]`);if(e0)tick(e0,'🕓')},1500);
 const {data,error}=await req;clearTimeout(slow);
 const a=S.msgs[peer]||[],k=a.findIndex(x=>x.id===tid);
 let el=box.isConnected?box.querySelector(`[data-id="${tid}"]`):null;
 if(error||!data){
  if(k>=0)a.splice(k,1);if(el)el.remove();
  window.__bcDrop&&window.__bcDrop(peer,tid);
  toast('تعذر الإرسال');
  const n=document.getElementById('mi');if(n&&!n.value)n.value=t;
  last=sig();return}
 if(k>=0){a[k]=data}else if(!a.some(x=>x.id===data.id)){a.push(data)}
 window.__bcSend&&window.__bcSend(peer,data,tid);
 if(el){el.setAttribute('data-id',data.id);tick(el,'✓')}
 else{const b2=document.querySelector('#v .m');if(b2&&S.chat===peer&&S.tab==='chats'&&!b2.querySelector(`[data-id="${data.id}"]`)){b2.insertAdjacentHTML('beforeend',bubble2(data));b2.scrollTop=b2.scrollHeight}}
 last=sig()};

/* v164: إبقاء اتصال السيرفر دافي — أول رسالة ما تدفع وقت فتح اتصال جديد (تلمس الحقل أو تكتب = تسخين) */
let wm=0;
const warmC=()=>{if(Date.now()-wm<12000)return;wm=Date.now();
 try{if(typeof SUPABASE_URL!=='undefined')fetch(SUPABASE_URL+'/rest/v1/',{method:'HEAD',mode:'no-cors',cache:'no-store'}).catch(()=>{})}catch(e){}};
document.addEventListener('focusin',e=>{if(e.target&&e.target.id==='mi')warmC()},true);
document.addEventListener('input',e=>{if(e.target&&e.target.id==='mi')warmC()},true);
setInterval(()=>{if(!document.hidden&&S.tab==='chats'&&S.chat)warmC()},15000);

/* ===== v61 ===== */
const $q=s=>document.querySelector(s);
document.head.insertAdjacentHTML('beforeend',`<style>
/* خط مثل الواتساب (خط النظام) */
#v .m .b,#v .m .b *,#mi,#app .bx input{font-family:Roboto,sans-serif!important}
#v .m .b{font-size:17px;line-height:1.4}
#v .m .b small.t9,#v .m .b .t9{font-size:12px}
/* الرسائل الطويلة تنكسر داخل الفقاعة، والمحادثة ما تتحرك يمين ويسار */
html,body,#app,#v,#v .ch{overflow-x:hidden!important;max-width:100%}
#v .m{overflow-x:hidden!important;touch-action:pan-y;overscroll-behavior-x:none}
#v .m .b:not(.once9){min-width:0;max-width:82%;overflow-wrap:anywhere;word-break:break-word}
/* إزالة زر شاهد معنا */
#v .rw,#v .wt{display:none!important}
</style>`);

/* إزالة التصحيح التلقائي والاقتراحات */
const fixIn=el=>{if(!el||(el.tagName!=='INPUT'&&el.tagName!=='TEXTAREA'))return;
 if(/^(password|file|range|checkbox|radio|button|submit)$/.test(el.type))return;
 el.setAttribute('autocomplete','off');el.setAttribute('autocorrect','off');el.setAttribute('autocapitalize','off');el.setAttribute('spellcheck','false');el.setAttribute('data-gramm','false')};
const fixAll=root=>{(root||document).querySelectorAll('input,textarea').forEach(fixIn)};
new MutationObserver(l=>l.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType!==1)return;fixIn(n);if(n.querySelectorAll)n.querySelectorAll('input,textarea').forEach(fixIn)}))).observe(document.body,{childList:true,subtree:true});
fixAll();

const stripWatch=()=>document.querySelectorAll('#v button').forEach(b=>{if(b.textContent.includes('شاهد معنا'))b.remove()});
const prev2=draw;
window.draw=draw=function(){
 if(window.__lcUntil>Date.now()&&S.tab==='chats'&&S.chat&&S.chat===lastChat&&document.querySelector('#v .m')&&sig()===last)return;
 const r=prev2.apply(this,arguments);stripWatch();fixAll();return r};
stripWatch();
const lc0=loadChats;
window.loadChats=loadChats=function(){window.__lcUntil=Date.now()+8000;return lc0.apply(this,arguments)};

/* ضغط الصورة الملغمة قبل الرفع (رفع أسرع) */
async function shrink(blob){
 try{if(!/^image\//.test(blob.type))return blob;
 const type=blob.type||'';
 if(/gif|svg/.test(type))return blob;
 const b=await createImageBitmap(blob),k=Math.min(1,1200/Math.max(b.width,b.height));
 const c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);
 const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(b,0,0,c.width,c.height);b.close&&b.close();
 const out=await new Promise(r=>c.toBlob(r,'image/jpeg',.75));
 return out||blob}catch(e){return blob}}

/* صورة ملغمة: البطاقة تظهر فوراً عند المرسل، والصورة تفتح عنده بدون تحميل */
const sm1=sendMedia;
window.sendMedia=sendMedia=async function(kind,blob,label){
 if(kind==='image'){
  /* الصورة تطلع فوراً عند المرسل (نسخة محلية) والرفع يكمل بالخلفية بعد الضغط */
  const peer=S.chat,tid='tmp'+Date.now()+Math.random().toString(36).slice(2,6),u=URL.createObjectURL(blob);
  const box=$q('#v .m'),cp=label&&label!=='📷 صورة'?`<div class=cp9>${esc(label)}</div>`:'';
  if(box&&S.chat===peer){box.insertAdjacentHTML('beforeend',`<div data-id="${tid}" class="b me nb9"><img src="${u}" alt="" style="display:block;max-width:100%;max-height:340px;border-radius:14px;opacity:.75">${cp}<small class=t9>🕓</small></div>`);box.scrollTop=box.scrollHeight}
  const drop=keep=>{const el=document.querySelector(`#v .m [data-id="${tid}"]`);if(el)el.remove();if(!keep)setTimeout(()=>URL.revokeObjectURL(u),3000)};
  const small=await shrink(blob),path=`${S.user.id}/${peer}/${crypto.randomUUID()}`;
  const up=await sb.storage.from('chat').upload(path,small,{contentType:small.type||'image/jpeg'});
  if(up.error){drop();return toast('تعذر الرفع')}
  const {data,error}=await sb.from('messages').insert({receiver:peer,body:label,kind:'image',media:path}).select().single();
  if(error||!data){try{await sb.storage.from('chat').remove([path])}catch(e){}drop();return toast('تعذر الإرسال')}
  const a=(S.msgs[peer]=S.msgs[peer]||[]);if(!a.some(x=>x.id===data.id))a.push(data);
  (window.__imgLocal=window.__imgLocal||{})[path]=u;
  drop(true);try{draw()}catch(e){}try{loadChats()}catch(e){}return}
 if(kind!=='once')return sm1(kind,blob,label);
 const peer=S.chat,tid='tmp'+Date.now()+Math.random().toString(36).slice(2,6);
 const tmp={id:tid,sender:S.user.id,receiver:peer,kind:'once',media:'tmp',body:label,created_at:new Date().toISOString()};
 const arr=(S.msgs[peer]=S.msgs[peer]||[]);arr.push(tmp);
 let box=$q('#v .m');
 if(box&&S.chat===peer){box.insertAdjacentHTML('beforeend',bubble2(tmp));box.scrollTop=box.scrollHeight;last=sig();lastChat=peer}
 const drop=()=>{const a=S.msgs[peer]||[],k=a.findIndex(x=>x.id===tid);if(k>=0)a.splice(k,1);
  const el=document.querySelector(`#v .m [data-id="${tid}"]`);if(el)el.remove();last=sig()};
 const small=await shrink(blob),path=`${S.user.id}/${peer}/${crypto.randomUUID()}`;
 const up=await sb.storage.from('chat').upload(path,small,{contentType:small.type||'image/jpeg'});
 if(up.error){drop();return toast('تعذر الرفع')}
 const {data,error}=await sb.from('messages').insert({receiver:peer,body:label,kind:'once',media:path}).select().single();
 if(error||!data){await sb.storage.from('chat').remove([path]);drop();return toast('تعذر الإرسال')}
 window.__oncePut&&window.__oncePut(data.id,small);
 const a=S.msgs[peer]||[],k=a.findIndex(x=>x.id===tid);
 if(k>=0)a[k]=data;else if(!a.some(x=>x.id===data.id))a.push(data);
 const el=document.querySelector(`#v .m [data-id="${tid}"]`);
 if(el){el.setAttribute('data-id',data.id);el.setAttribute('onclick',`once('${data.id}','${data.media}')`)}
 last=sig()};

/* استقبال فوري: الرسالة تنضاف مباشرة بدون إعادة تحميل كل المحادثات */
const onIn=m=>{
 if(!m||!m.id||!S.user)return;
 const peer=m.sender,a=(S.msgs[peer]=S.msgs[peer]||[]);
 if(a.some(x=>x.id===m.id))return;
 /* إذا وصلت النسخة المؤقتة قبل، نبدلها بالمحفوظة بدل ما تتكرر */
 const j=a.findIndex(x=>x.bc&&(m.tmp?x.id===m.tmp:!m.bc&&x.body===m.body));
 if(j>=0){const old=a[j].id;a[j]=m;const e=$q(`#v .m [data-id="${old}"]`);if(e){e.outerHTML=bubble2(m);last=sig()}return}
 a.push(m);
 const simple=['text','image','voice','once','video'].includes(m.kind||'text')&&!String(m.body||'').startsWith('[[');
 if(m.kind==='once'&&window.__oncePrefetch)window.__oncePrefetch(m);
 if(S.tab==='chats'&&S.chat===peer&&simple){
  const box=$q('#v .m');
  if(box){const near=box.scrollHeight-box.scrollTop-box.clientHeight<220;
   box.insertAdjacentHTML('beforeend',bubble2(m));if(near)box.scrollTop=box.scrollHeight;
   last=sig();lastChat=peer;try{imgs()}catch(e){}return}}
 if(S.tab==='chats')draw()};
window.__onIn=onIn;
const live0=live;
window.live=live=function(){live0();
 try{sb.channel('fast-in').on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'receiver=eq.'+S.user.id},p=>onIn(p.new)).subscribe()}catch(e){}};
})();
