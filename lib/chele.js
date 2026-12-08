import {db,firebaseAdmin,send} from "./firebase.js";
import {randomUUID,createHash} from "node:crypto";
const text=(x,n=100)=>typeof x==="string"?x.trim().slice(0,n):"";
const day=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x+"T12:00:00Z"))&&new Date(x+"T12:00:00Z").toISOString().slice(0,10)===x;
const clock=x=>typeof x==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const min=x=>Number(x.slice(0,2))*60+Number(x.slice(3));
const hh=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const nowDay=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const money=x=>Number.isSafeInteger(x)&&x>=0&&x<=10000000;
const states=new Set(["pendente","confirmado","em_atendimento","concluido","cancelado","faltou","bloqueado"]);
const active=x=>["confirmado","em_atendimento","concluido","bloqueado"].includes(x.status);
const overlap=(a,b)=>min(a.time)<min(b.time)+b.duration&&min(a.time)+a.duration>min(b.time);
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const validId=x=>typeof x==="string"&&/^[\w-]{1,80}$/.test(x);
const defaults={services:[],days:[1,2,3,4,5,6],start:"09:00",end:"18:00",enabled:false};
function normalize(b){
 const services=(Array.isArray(b.services)?b.services:[]).map(s=>({id:text(s.id,80),name:text(s.name),duration:Number(s.duration),price:Number(s.price),returnDays:Number(s.returnDays||0)}));
 if(services.length>50||new Set(services.map(s=>s.id)).size!==services.length||services.some(s=>!validId(s.id)||!s.name||!Number.isInteger(s.duration)||s.duration<15||s.duration>480||!money(s.price)||!Number.isInteger(s.returnDays)||s.returnDays<0||s.returnDays>365))fail(400,"Confira os serviços, preços e durações.");
 if(!clock(b.start)||!clock(b.end)||min(b.start)>=min(b.end)||!Array.isArray(b.days)||b.days.some(d=>!Number.isInteger(d)||d<0||d>6))fail(400,"Expediente inválido.");
 return {services,days:[...new Set(b.days)],start:b.start,end:b.end,enabled:b.enabled===true};
}
async function owner(req){
 if(process.env.VERCEL_ENV==="preview"&&!["GET","HEAD"].includes(req.method))fail(403,"Gravações desativadas na prévia.");
 const header=req.headers.authorization||"";
 if(!header.startsWith("Bearer "))fail(401,"Entre para acessar sua agenda.");
 let user;try{user=await firebaseAdmin().auth().verifyIdToken(header.slice(7),true)}catch(e){if(String(e.code||"").startsWith("auth/"))fail(401,"Sessão inválida ou expirada. Entre novamente.");throw e}
 const allow=(process.env.CHELE_ALLOWED_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
 if(!user.email_verified||!user.email||!allow.includes(user.email.toLowerCase()))fail(403,"Este acesso ainda não foi autorizado para Chele Lash.");
 return user;
}
function openHours(cfg,date,s,rows){
 if(!cfg.days.includes(new Date(date+"T12:00:00Z").getUTCDay()))return [];
 const today=nowDay(),last=new Date(Date.now()+60*86400000).toISOString().slice(0,10);
 if(date<today||date>last)return [];
 const current=new Intl.DateTimeFormat("en-GB",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date());
 let out=[];
 for(let t=min(cfg.start);t+s.duration<=min(cfg.end);t+=15){
  const time=hh(t); if(date===today&&time<=current)continue;
  if(!rows.some(r=>active(r)&&overlap(r,{time,duration:s.duration})))out.push(time);
 }
 return out;
}
export default async function handler(req,res){
 try{
  const action=text(req.query?.action,30);
  const publicAction=["public","request"].includes(action);
  if(!publicAction)await owner(req);
  if(!["GET","POST"].includes(req.method))fail(405,"Método inválido.");
  if(publicAction&&process.env.VERCEL_ENV==="preview")fail(403,"Reserva pública desativada na prévia.");
  if(publicAction&&process.env.CHELE_PUBLIC_BOOKING!=="true"){
   if(action==="public"&&req.method==="GET")return send(res,200,{enabled:false,services:[],slots:[]});
   fail(403,"Agendamentos online fechados.");
  }
  if(Number(req.headers["content-length"]||0)>40000)fail(413,"Dados em excesso.");
  const b=req.method==="POST"?(typeof req.body==="string"?JSON.parse(req.body):req.body||{}):{};
  const database=db(),root=database.collection("chele_lash").doc("studio"),days=root.collection("days");
  const configRef=root.collection("settings").doc("main");
  const cfg={...defaults,...((await configRef.get()).data()||{})};
  if(action==="public"&&req.method==="GET"){
   if(!cfg.enabled||process.env.CHELE_PUBLIC_BOOKING!=="true")return send(res,200,{enabled:false,services:[],slots:[]});
   const date=text(req.query.date,10),service=cfg.services.find(s=>s.id===req.query.service);
   const rows=day(date)&&service?((await days.doc(date).get()).data()?.rows||[]):[];
   return send(res,200,{enabled:true,services:cfg.services,slots:day(date)&&service?openHours(cfg,date,service,rows):[]});
  }
  if(action==="request"&&req.method==="POST"){
   if(!cfg.enabled||process.env.CHELE_PUBLIC_BOOKING!=="true")fail(403,"Agendamentos online fechados.");
   if(b.website||b.privacy!==true)fail(400,"Confira os dados e o aviso de privacidade.");
   const date=text(b.date,10),time=text(b.time,5),service=cfg.services.find(s=>s.id===b.serviceId);
   const name=text(b.name,120),phone=text(b.phone,30).replace(/\D/g,"");
   if(!day(date)||!clock(time)||!service||name.length<2||phone.length<10||phone.length>13)fail(400,"Confira os dados do agendamento.");
   const ref=days.doc(date),rateKey=createHash("sha256").update(phone+"|"+nowDay()).digest("hex");
   const rate=root.collection("limits").doc(rateKey);
   await database.runTransaction(async tx=>{
    const [snap,lim,conf]=await Promise.all([tx.get(ref),tx.get(rate),tx.get(configRef)]);
    const fresh={...defaults,...(conf.data()||{})},s=fresh.services.find(x=>x.id===service.id);
    if(!fresh.enabled||!s||s.duration!==service.duration||s.price!==service.price)fail(409,"Serviço alterado. Atualize a página.");
    const rows=snap.data()?.rows||[],count=lim.data()?.count||0;
    if(count>=4)fail(429,"Limite de solicitações atingido. Fale com a profissional.");
    if(rows.length>=100||!openHours(fresh,date,s,rows).includes(time))fail(409,"Horário indisponível. Escolha outro.");
    if(rows.some(r=>r.status==="pendente"&&r.phone===phone&&r.time===time))fail(409,"Já existe uma solicitação para esse horário.");
    rows.push({id:randomUUID(),name,phone,time,duration:s.duration,service:s.name,price:s.price,returnDays:s.returnDays,status:"pendente",source:"online",payment:"",paid:0});
    tx.set(ref,{date,rows,expenses:snap.data()?.expenses||[]});
    tx.set(rate,{count:count+1,expiresAt:new Date(Date.now()+2*86400000)});
   });
   return send(res,201,{ok:true});
  }
  if(action==="settings"&&req.method==="POST"){await configRef.set(normalize(b));return send(res,200,{ok:true});}
  if(action==="maintenance"&&req.method==="GET"){
   const now=nowDay(),shift=n=>{const d=new Date(now+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
   const snap=await days.orderBy("date").startAt(shift(-90)).endAt(shift(60)).limit(152).get();
   const rows=snap.docs.flatMap(doc=>{const d=doc.data();return (d.rows||[]).filter(r=>["concluido","confirmado","em_atendimento","pendente"].includes(r.status)).map(r=>({date:d.date,time:r.time,name:r.name,phone:r.phone,service:r.service,status:r.status,returnDays:r.returnDays||0}))});
   return send(res,200,{rows});
  }
  if(action==="month"&&req.method==="GET"){
   const month=text(req.query.month,7);
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))fail(400,"Mês inválido.");
   const snap=await days.orderBy("date").startAt(month+"-01").endAt(month+"-31").limit(32).get();
   return send(res,200,{settings:cfg,days:snap.docs.map(d=>d.data())});
  }
  if(action==="save"&&req.method==="POST"){
   const date=text(b.date,10);if(!day(date))fail(400,"Data inválida.");
   const ref=days.doc(date);
   await database.runTransaction(async tx=>{
    const snap=await tx.get(ref),data=snap.data()||{date,rows:[],expenses:[]};
    if(b.kind==="expense"){
     const label=text(b.label,100);if(!label||!money(b.amount)||b.amount===0||data.expenses.length>=100)fail(400,"Despesa inválida.");
     data.expenses.push({id:randomUUID(),label,amount:b.amount});
    }else{
     const id=validId(b.id)?b.id:randomUUID(),old=data.rows.find(r=>r.id===id),status=text(b.status,20);
     if(!states.has(status))fail(400,"Status inválido.");
     const time=text(b.time,5),duration=Number(b.duration),name=status==="bloqueado"?"Horário bloqueado":text(b.name,120),phone=text(b.phone,30).replace(/\D/g,"");
     const storedPhone=phone&&String(b.phone||"").trim().startsWith("+")?"+"+phone:phone;
     const service=status==="bloqueado"?"Bloqueio":text(b.service,100),price=status==="bloqueado"?0:Number(b.price),paid=status==="concluido"?Number(b.paid):0,returnDays=Number(b.returnDays||0);
     const payment=status==="concluido"?text(b.payment,30):"";
     if(!clock(time)||!Number.isInteger(duration)||duration<15||duration>720||min(time)+duration>1440||name.length<2||!service||!money(price)||!money(paid)||paid>price||!Number.isInteger(returnDays)||returnDays<0||returnDays>365||(phone&&(phone.length<10||phone.length>13)))fail(400,"Confira os dados do atendimento.");
     if(paid&&!["Pix","Dinheiro","Cartão","Outro"].includes(payment))fail(400,"Informe a forma de pagamento.");
     const row={id,time,duration,name,phone:storedPhone,service,price,paid,payment,returnDays,status,priority:b.priority===true,notes:text(b.notes,500),source:old?.source||"manual"};
     if(active(row)&&data.rows.some(r=>r.id!==id&&active(r)&&overlap(r,row)))fail(409,"Horário ocupado ou bloqueado.");
     if(!old&&data.rows.length>=100)fail(409,"Limite de registros do dia atingido.");
     data.rows=old?data.rows.map(r=>r.id===id?row:r):[...data.rows,row];
    }
    tx.set(ref,data);
   });
   return send(res,200,{ok:true});
  }
  fail(404,"Operação desconhecida.");
 }catch(e){if(!e.status&&!(e instanceof SyntaxError)){console.error("chele_api_failure",{action:text(req.query?.action,30),code:String(e.code||"unknown").slice(0,60),name:String(e.name||"Error").slice(0,60)});if(e.code===8||e.code==="resource-exhausted")return send(res,429,{error:"Limite de consultas do banco atingido. Tente novamente mais tarde."});}return send(res,e.status||(e instanceof SyntaxError?400:500),{error:e.status?e.message:e instanceof SyntaxError?"Dados inválidos.":"Não foi possível concluir. Verifique a conexão ou a configuração."});}
}
