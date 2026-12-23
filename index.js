const crypto=require('crypto');
const E=process.env;
const hmac=(k,d)=>crypto.createHmac('sha256',k).update(d).digest();
const hookSecret=()=>hmac('hook',E.TELEGRAM_BOT_TOKEN).toString('hex');
async function db(path,method='GET',body){
 const r=await fetch(E.SUPABASE_URL+'/rest/v1/'+path,{method,headers:{apikey:E.SUPABASE_SECRET_KEY,'Content-Type':'application/json',Prefer:'return=representation'},body:body&&JSON.stringify(body)});
 if(!r.ok)throw Error(await r.text());return r.json();
}
async function tg(m,b){
 const j=await(await fetch(`https://api.telegram.org/bot${E.TELEGRAM_BOT_TOKEN}/${m}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})).json();
 if(!j.ok)throw Error(j.description);return j.result;
}
function user(init=''){
 const p=new URLSearchParams(init),h=p.get('hash');p.delete('hash');
 const s=[...p].map(([k,v])=>k+'='+v).sort().join('\n');
 if(hmac(hmac('WebAppData',E.TELEGRAM_BOT_TOKEN),s).toString('hex')!==h||Date.now()/1000-p.get('auth_date')>86400)return null;
 return JSON.parse(p.get('user'));
}
const admins=()=>String(E.ADMIN_IDS).split(',').map(x=>x.trim());
const notify=t=>Promise.all(admins().map(id=>tg('sendMessage',{chat_id:id,text:t}).catch(()=>{})));
async function stock(id,d){
 const[p]=await db('products?select=stock&id=eq.'+id);if(!p||p.stock+d<0)return false;
 return(await db(`products?id=eq.${id}&stock=eq.${p.stock}`,'PATCH',{stock:p.stock+d})).length>0;
}
async function webhook(u){
 const q=u.pre_checkout_query;
 if(q){
  const[o]=await db('orders?id=eq.'+Number(q.invoice_payload));
  const[p]=o?await db('products?select=stock&id=eq.'+o.product_id):[];
  const ok=!!(o&&o.status==='pending'&&p&&p.stock>0);
  await tg('answerPreCheckoutQuery',{pre_checkout_query_id:q.id,ok,...(!ok&&{error_message:'Mahsulot qolmagan / Нет в наличии'})});
 }
 const s=u.message&&u.message.successful_payment;
 if(s){
  const[o]=await db(`orders?id=eq.${Number(s.invoice_payload)}&status=eq.pending`,'PATCH',{status:'paid'});
  if(o){await stock(o.product_id,-1);await notify(`✅ To'landi: #${o.id} ${o.title}\n${o.name}, ${o.phone}`);}
 }
 if(u.message&&u.message.text==='/start')await tg('sendMessage',{chat_id:u.message.chat.id,text:'iphone-Market: pastdagi "Do\'kon" tugmasini bosing 👇'});
}
module.exports=async(req,res)=>{try{
 const b=req.body||{};
 if(req.headers['x-telegram-bot-api-secret-token']){
  if(req.headers['x-telegram-bot-api-secret-token']===hookSecret())await webhook(b);
  return res.json({ok:true});
 }
 if(req.query.setup){
  const url='https://'+E.VERCEL_PROJECT_PRODUCTION_URL;
  await tg('setWebhook',{url:url+'/api',secret_token:hookSecret(),allowed_updates:['message','pre_checkout_query']});
  await tg('setChatMenuButton',{menu_button:{type:'web_app',text:"Do'kon",web_app:{url}}});
  return res.send('Tayyor! Bot ulandi. Endi Telegramda botni oching.');
 }
 const u=user(b.init),admin=!!u&&admins().includes(String(u.id)),a=b.action,d=b.data||{};
 if(a==='load'){
  const[products,points,orders]=await Promise.all([
   db('products?order=id.desc'+(admin?'':'&stock=gt.0')),db('points?order=id'),
   u?db('orders?order=id.desc&limit=100'+(admin?'':'&user_id=eq.'+u.id)):[]]);
  return res.json({products,points,orders,admin});
 }
 if(!u)return res.status(401).json({error:'auth'});
 if(a==='order'){
  const[p]=await db('products?id=eq.'+Number(d.product));
  const[pt]=await db('points?id=eq.'+Number(d.point));
  const name=String(d.name||'').trim().slice(0,60),phone=String(d.phone||'').trim().slice(0,20);
  if(!p||p.stock<1||!pt||!name||phone.replace(/\D/g,'').length<9)throw Error('invalid');
  const card=d.pay==='card';
  if(!card&&!await stock(p.id,-1))throw Error('stock');
  const[o]=await db('orders','POST',{user_id:u.id,product_id:p.id,title:p.title,price:p.price,name,phone,point:pt.name,status:card?'pending':'new'});
  if(!card){await notify(`🛒 Yangi buyurtma #${o.id}\n${p.title} — ${p.price} so'm\n${name}, ${phone}\n${pt.name}`);return res.json({ok:true});}
  const link=await tg('createInvoiceLink',{title:p.title.slice(0,32),description:'iphone-Market, #'+o.id,payload:String(o.id),provider_token:E.PAYMENT_PROVIDER_TOKEN,currency:'UZS',prices:[{label:p.title.slice(0,32),amount:p.price*100}]});
  return res.json({link});
 }
 if(!admin)return res.status(403).json({error:'admin'});
 if(a==='save'){
  const t=d.table==='points'?'points':'products';
  const keys=t==='points'?['name','address','lat','lng']:['title','price','condition','storage','battery','note','stock','image'];
  const row={};keys.forEach(k=>{if(d.row[k]!==undefined)row[k]=d.row[k]===''?null:d.row[k]});
  await db(t+(d.id?'?id=eq.'+Number(d.id):''),d.id?'PATCH':'POST',row);
 }
 if(a==='delete')await db((d.table==='points'?'points':'products')+'?id=eq.'+Number(d.id),'DELETE');
 if(a==='status'&&['done','cancelled'].includes(d.status)){
  const[o]=await db('orders?id=eq.'+Number(d.id));
  if(o&&!['done','cancelled'].includes(o.status)){
   await db('orders?id=eq.'+o.id,'PATCH',{status:d.status});
   if(d.status==='cancelled'&&o.status!=='pending')await stock(o.product_id,1);
  }
 }
 res.json({ok:true});
}catch(e){console.error(e);res.status(400).json({error:'server'});}};
