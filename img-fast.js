/* img-fast.js — صور سريعة مثل تلكرام/واتساب
   1) المرسل: تظهر الصورة فوراً، وتنضغط (1280px/WebP) وتنرفع، والرسالة تنرسل بنفس اللحظة (بالتوازي) ومعها معاينة صغيرة (thumb)
   2) المستلم: المعاينة تطلع فوراً مع الرسالة، والصورة الكاملة تنحمّل بالخلفية وتنحفظ بالجهاز (ما تنحمّل مرة ثانية)
   3) تحميل مسبق أول ما توصل الرسالة، وطلب روابط الصور دفعة وحدة بدل وحدة وحدة
   يحتاج عمود thumb بجدول messages (supabase-img-thumb-v144.sql)، وإذا مو موجود يرجع للطريقة القديمة تلقائياً */
(()=>{
const q=s=>document.querySelector(s);
const L=()=>window.__imgLocal||(window.__imgLocal={});
const GIF='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const CK='sol-img-v1',MC=new Map(),IN=new Map(),SG=new Map(),TH={};
const sync=()=>{try{window.__chatSigSync&&window.__chatSigSync()}catch(e){}};

document.head.insertAdjacentHTML('beforeend',`<style>
.m img.ph[data-fast]{display:block;width:300px;max-width:100%;height:auto;aspect-ratio:var(--ar,4/3);background:#0003;transition:filter .25s ease}
.m img.ph[data-th]{filter:blur(7px)}
.m img.ph.ldd{aspect-ratio:auto;filter:none}
.m .b.upl9 img.ph{opacity:.8}
</style>`);

/* ---------- كاش دائم بالجهاز ---------- */
let cp=null;const cache=()=>cp||(cp=('caches' in window)?caches.open(CK).catch(()=>null):Promise.resolve(null));
const ckey=p=>'https://sol.local/img/'+encodeURI(p);
async function fromCache(p){const c=await cache();if(!c)return null;try{const r=await c.match(ckey(p));if(r)try{const m=JSON.parse(localStorage.getItem('sol_used')||'{}');m[ckey(p)]=Date.now();localStorage.setItem('sol_used',JSON.stringify(m))}catch(x){}return r?await r.blob():null}catch(e){return null}}
let puts=0,trimming=0;
async function toCache(p,b){const c=await cache();if(!c)return;
 try{await c.put(ckey(p),new Response(b,{headers:{'Content-Type':b.type||'image/jpeg'}}));
  if(++puts%20===0&&!trimming){trimming=1;const ks=await c.keys();if(ks.length>220)for(const k of ks.slice(0,ks.length-180))await c.delete(k);trimming=0}}catch(e){trimming=0}}

/* ---------- روابط موقعة بدفعة وحدة ---------- */
let sq=[],st=0;
function sign(p){const e=SG.get(p);if(e&&e.t>Date.now())return Promise.resolve(e.u);
 return new Promise(res=>{sq.push([p,res]);if(!st)st=setTimeout(flushSign,25)})}
async function flushSign(){st=0;const b=sq;sq=[];const paths=[...new Set(b.map(x=>x[0]))],map={};
 try{const r=await sb.storage.from('chat').createSignedUrls(paths,3600);(r.data||[]).forEach(x=>{if(x&&x.signedUrl&&!x.error&&x.path)map[x.path]=x.signedUrl})}catch(e){}
 b.forEach(([p,res])=>{const u=map[p]||null;if(u)SG.set(p,{u,t:Date.now()+3300e3});res(u)})}

/* ---------- تحميل بحد 6 بنفس الوقت ---------- */
let act=0;const wq=[];
function slot(fn){return new Promise((res,rej)=>{const run=()=>{act++;fn().then(res,rej).finally(()=>{act--;const n=wq.shift();n&&n()})};act<6?run():wq.push(run)})}
const dl=async u=>{const r=await fetch(u);if(!r.ok)throw 0;return r.blob()};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* يرجع رابط محلي للصورة الكاملة. إذا المرسل للحين يرفعها، يعيد المحاولة لحد ما توصل */
function getImg(p){
 const l=L()[p];if(l)return Promise.resolve(l);
 if(MC.has(p))return Promise.resolve(MC.get(p));
 if(IN.has(p))return IN.get(p);
 const pr=(async()=>{
  const cb=await fromCache(p);
  if(cb){const u=URL.createObjectURL(cb);MC.set(p,u);return u}
  const t0=Date.now();let wait=450;
  for(;;){
   const u=await sign(p);
   if(u){try{const b=await slot(()=>dl(u));toCache(p,b);const bu=URL.createObjectURL(b);MC.set(p,bu);return bu}catch(e){SG.delete(p)}}
   if(Date.now()-t0>180000)return null;
   if(document.hidden)await new Promise(r=>{const f=()=>{if(!document.hidden){document.removeEventListener('visibilitychange',f);r()}};document.addEventListener('visibilitychange',f)});
   await sleep(wait);wait=Math.min(Math.round(wait*1.4),2500)}})();
 IN.set(p,pr);pr.then(v=>{if(!v)IN.delete(p)});return pr}

async function fill(img){
 const p=img.dataset.p;if(!p||img.dataset.ok)return;
 const u=await getImg(p);
 if(!u){img.dataset.fail=1;return}
 try{const t=new Image();t.src=u;await t.decode()}catch(e){}
 img.src=u;img.dataset.ok=1;img.removeAttribute('data-th');img.classList.add('ldd');img.removeAttribute('data-fail')}
function scan(){
 const list=[...document.querySelectorAll('img.ph[data-fast]:not([data-ld2])')].reverse(); /* الأحدث أول */
 list.forEach(i=>{i.dataset.ld2=1;fill(i)})}

const RMO=window.__RawMO||window.MutationObserver;
let sc=0;const v=document.getElementById('v');
if(v)new RMO(()=>{if(sc)return;sc=1;queueMicrotask(()=>{sc=0;scan()})}).observe(v,{childList:true,subtree:true});

/* ضغطة على صورة فشلت = إعادة محاولة */
document.addEventListener('click',e=>{const i=e.target&&e.target.closest&&e.target.closest('img.ph[data-fail]');
 if(i){i.removeAttribute('data-ld2');i.removeAttribute('data-fail');IN.delete(i.dataset.p);scan()}},true);

/* ---------- شكل الفقاعة: المعاينة تطلع فوراً ---------- */
const parseTh=t=>{const m=/#w=(\d+)&h=(\d+)$/.exec(t||'');return{s:String(t||'').split('#')[0],w:m?+m[1]:0,h:m?+m[2]:0}};
const b0=window.bubble2;
window.bubble2=bubble2=function(m){
 const h=b0.apply(this,arguments);
 if(!m||m.kind!=='image'||!m.media)return h;
 if(m.thumb)TH[m.media]=m.thumb;
 const th=TH[m.media],ready=L()[m.media]||MC.get(m.media);
 return h.replace('<img class=ph',()=>{
  if(ready)return `<img class=ph data-fast=1 data-ld=1 data-ok=1 data-ld2=1 src="${ready}"`;
  if(th){const t=parseTh(th);return `<img class=ph data-fast=1 data-ld=1 data-th=1 src="${t.s}"${t.w?` style="--ar:${t.w}/${t.h}"`:''}`}
  return `<img class=ph data-fast=1 data-ld=1 data-th=1 src="${GIF}"`})};

const i0=window.imgs;
window.imgs=imgs=function(){scan();try{i0&&i0.apply(this,arguments)}catch(e){}return Promise.resolve()};

const f9=window.full9;
if(typeof f9==='function')window.full9=full9=function(u){if(/^data:/.test(u||''))return;return f9.apply(this,arguments)};

/* تحميل مسبق أول ما توصل الرسالة (حتى لو المحادثة مو مفتوحة) */
const o0=window.__onIn;
window.__onIn=function(m){try{if(m&&m.kind==='image'&&m.media){if(m.thumb)TH[m.media]=m.thumb;getImg(m.media)}}catch(e){}return o0&&o0.apply(this,arguments)};

/* ---------- الإرسال ---------- */
let wt=0;
function warm(){if(Date.now()-wt<20000)return;wt=Date.now();
 try{if(typeof SUPABASE_URL!=='undefined')fetch(SUPABASE_URL+'/storage/v1/',{method:'HEAD',mode:'no-cors',cache:'no-store'}).catch(()=>{})}catch(e){}}
const pk=window.pickImg;
if(typeof pk==='function')window.pickImg=pickImg=function(){warm();return pk.apply(this,arguments)};

function mkThumb(bm){try{
 const k=Math.min(1,80/Math.max(bm.width,bm.height)),w=Math.max(1,Math.round(bm.width*k)),h=Math.max(1,Math.round(bm.height*k));
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(bm,0,0,w,h);
 return c.toDataURL('image/jpeg',.5)+'#w='+bm.width+'&h='+bm.height}catch(e){return null}}
async function mkFull(bm,blob){try{
 const type=blob.type||'';
 if(/gif|svg/.test(type))return blob;
 const b=await createImageBitmap(blob),k=Math.min(1,1200/Math.max(b.width,b.height));
 const c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);
 const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(b,0,0,c.width,c.height);b.close&&b.close();
 const out=await new Promise(r=>c.toBlob(r,'image/jpeg',.75));
 return out||blob}catch(e){return blob}}

const setTick=(el,sym)=>{const sm=el&&el.querySelector('small.t9');if(sm)sm.innerHTML=sm.innerHTML.replace(/\s*(<b class="?rd"?>✓✓<\/b>|✓✓?|🕓)\s*$/,'')+' '+sym};
async function upload(path,full){
 let r;for(let i=0;i<3;i++){
  r=await sb.storage.from('chat').upload(path,full,{contentType:full.type||'image/jpeg',cacheControl:'31536000'});
  if(!r.error||/exist|duplicate/i.test(String(r.error.message||'')))return{ok:true};
  if(i<2)await sleep(700*(i+1))}
 return{ok:false}}

const sm0=window.sendMedia;
window.sendMedia=sendMedia=async function(kind,blob,label){
 if(kind!=='image'||!blob||!/^image\//.test(blob.type||'image/jpeg')||!S.chat||!S.user)return sm0.apply(this,arguments);
 warm();
 const peer=S.chat,tid='tmp'+Date.now()+Math.random().toString(36).slice(2,6),path=`${S.user.id}/${peer}/${crypto.randomUUID()}`;
 const lu=URL.createObjectURL(blob);L()[path]=lu;
 const tmp={id:tid,sender:S.user.id,receiver:peer,body:label,kind:'image',media:path,created_at:new Date().toISOString()};
 (S.msgs[peer]=S.msgs[peer]||[]).push(tmp);
 const box=q('#v .m');
 if(box&&S.chat===peer){box.insertAdjacentHTML('beforeend',bubble2(tmp));box.scrollTop=box.scrollHeight;
  const e0=box.querySelector(`[data-id="${tid}"]`);if(e0){e0.classList.add('upl9');setTick(e0,'🕓')}sync()}
 const drop=()=>{const a=S.msgs[peer]||[],k=a.findIndex(x=>x.id===tid);if(k>=0)a.splice(k,1);
  const el=document.querySelector(`#v .m [data-id="${tid}"]`);if(el)el.remove();sync()};
 let bm=null;try{bm=await createImageBitmap(blob)}catch(e){}
 const thumb=bm?mkThumb(bm):null;
 const fullP=mkFull(bm,blob);
 const row=th=>({receiver:peer,body:label,kind:'image',media:path,...(th?{thumb:th}:{})});
 const ins=th=>Promise.resolve(sb.from('messages').insert(row(th)).select().single()).then(r=>r,e=>({error:e,data:null}));
 let early=!!thumb&&window.__thumbOK!==false,rowP=early?ins(thumb):null; /* الرسالة تنرسل بنفس لحظة بدء الرفع */
 const full=await fullP;try{bm&&bm.close&&bm.close()}catch(e){}
 const up=await upload(path,full);
 let r=null;
 if(early){r=await rowP;
  if(r.error){if(/thumb/i.test(String(r.error.message||''))){window.__thumbOK=false}early=false;r=null}}
 if(!up.ok){
  if(r&&r.data){try{await sb.rpc('unsend_msg2',{mid:String(r.data.id)})}catch(e){}}
  drop();toast('تعذر الرفع');return}
 if(!r){r=await ins(window.__thumbOK===false?null:thumb);
  if(r.error&&/thumb/i.test(String(r.error.message||''))){window.__thumbOK=false;r=await ins(null)}}
 if(r.error||!r.data){try{await sb.storage.from('chat').remove([path])}catch(e){}drop();toast('تعذر الإرسال');return}
 const data=r.data,a=S.msgs[peer]||[],k=a.findIndex(x=>x.id===tid);
 if(k>=0)a[k]=data;else if(!a.some(x=>x.id===data.id))a.push(data);
 const fu=URL.createObjectURL(full);L()[path]=fu;MC.set(path,fu);toCache(path,full);
 try{const dz=new Image();dz.src=fu;await dz.decode()}catch(e){} /* v163: نفك ترميز النسخة الجديدة قبل التبديل = بدون وميض */
 document.querySelectorAll('img.ph[data-p]').forEach(i=>{if(i.dataset.p===path)i.src=fu});
 setTimeout(()=>{try{URL.revokeObjectURL(lu)}catch(e){}},4000);
 const el=document.querySelector(`#v .m [data-id="${tid}"]`);
 if(el){el.setAttribute('data-id',data.id);el.classList.remove('upl9');setTick(el,'✓')}
 sync()};

/* تسخين: صور المحادثات المحفوظة بالجهاز تنقرأ للذاكرة مسبقاً، فتطلع فوراً بدون ترميش أول ما تفتح المحادثة */
let pw=0;
window.__imgPrewarm=async function(){
 if(pw)return;pw=1;
 try{for(const k in S.msgs){const a=(S.msgs[k]||[]).slice(-60);
  for(let i=a.length-1;i>=0;i--){const m=a[i];
   if(!m||m.kind!=='image'||!m.media)continue;
   if(m.thumb)TH[m.media]=m.thumb;
   if(L()[m.media]||MC.has(m.media))continue;
   const b=await fromCache(m.media);if(b)MC.set(m.media,URL.createObjectURL(b))}}}catch(e){}
 pw=0;try{scan()}catch(e){}};

/* عند تسجيل الخروج نمسح كاش الصور */
const out0=window.out;
if(typeof out0==='function')window.out=out=function(){try{caches.delete(CK);MC.clear();SG.clear();IN.clear()}catch(e){}return out0.apply(this,arguments)};
})();
