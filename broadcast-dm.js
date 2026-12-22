/* broadcast-dm.js — تسريع رسائل المحادثة المفتوحة عبر Supabase Broadcast.
   الحفظ في messages و postgres_changes يبقون كما هم (احتياط). */
(()=>{
let ch=null,peer=null,ready=false,busy=false,failedAt=0;
const close=()=>{if(ch)sb.removeChannel(ch);ch=null;peer=null;ready=false};

async function open(p){
 close();peer=p;
 const {data}=await sb.auth.getSession(),s=data&&data.session;
 if(!s){peer=null;return}
 await sb.realtime.setAuth(s.access_token); /* لازم للقنوات الخاصة */
 const me=S.user.id;
 const c=sb.channel('dm:'+[me,p].sort().join(':'),{config:{private:true,broadcast:{ack:true,self:false}}});
 ch=c;
 c.on('broadcast',{event:'msg'},({payload:m})=>{
   if(ch!==c||S.chat!==p||!m||!/^[\w-]+$/.test(String(m.id))||typeof m.body!=='string'||m.body.startsWith('[['))return;
   /* المرسل والمستلم من القناة نفسها، وليس من محتوى الرسالة */
   window.__onIn&&window.__onIn({id:m.id,body:m.body,created_at:m.created_at,kind:'text',sender:p,receiver:me});
  })
  .subscribe((st,err)=>{
   if(ch!==c)return;
   ready=st==='SUBSCRIBED';
   if(st==='CHANNEL_ERROR'){console.warn('broadcast-dm:',err);failedAt=Date.now()}
  });
}

window.__bcSend=(to,row)=>{
 if(!ch||!ready||to!==peer||String(row.body).startsWith('[['))return;
 ch.send({type:'broadcast',event:'msg',payload:{id:row.id,body:row.body,created_at:row.created_at}})
  .then(r=>{if(r!=='ok')console.warn('broadcast-dm send:',r)},()=>{});
};

setInterval(async()=>{
 if(busy)return;
 const want=typeof S!=='undefined'&&S.user&&S.tab==='chats'&&S.chat||null;
 if(want===peer||(want&&Date.now()-failedAt<10000))return;
 busy=true;
 try{if(want)await open(want);else close()}catch(e){console.warn(e);failedAt=Date.now();close()}
 busy=false;
},500);
})();
