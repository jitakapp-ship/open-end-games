/* كوبونات الواتساب — KUDO KUDO
   الإدارة تكتب رقم الزبون والهدية وتضغط "إرسال بالواتساب":
   ينفتح واتساب الإدارة برسالة جاهزة + كود KU وخمس أرقام، والكود يستخدم مرة وحدة بالكاشير.
   الكود ينحجز مسبقاً من السيرفر، حتى الزر يفتح الواتساب بضغطة وحدة. */
if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.innerHTML = ""; } }
const $=id=>document.getElementById(id);
const SLUG="kudo-kudo-mosul";
const AKEY="kk_coupon_admin", PKEY="kk_coupon_pending", RKEY="kk_coupon_reserved";   // جلسة منفصلة عن إدارة الألعاب
const EXTRA_GIFTS=["منقوشة بالجبن","منقوشة زعتر بالجبن","منقوشة محمرة"];
let PIN="", TPL="", SENDER="", FILTER="all", SEARCH="", OFFSET=0, TOTAL=0, ITEMS=[], GIFTS=[];
let RES=null;            // الكود المحجوز {id, code}
let ACTIVE=[], FORCE=false, phoneTimer=null;

$("company").textContent=(window.APP&&APP.COMPANY&&APP.COMPANY.name)||"";
try{ PIN=sessionStorage.getItem(AKEY)||""; }catch(e){}

const esc=t=>String(t==null?"":t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function fmt(iso){ if(!iso) return "—"; const d=new Date(iso);
  try{ return d.toLocaleString("ar-IQ",{hour:"2-digit",minute:"2-digit",day:"numeric",month:"numeric"}); }catch(e){ return d.toLocaleString(); } }
const local=ph=>ph&&ph.startsWith("964")?"0"+ph.slice(3):(ph||"");
function normPhone(s){
  let d=String(s||"").replace(/[٠-٩]/g,c=>"٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/[۰-۹]/g,c=>"۰۱۲۳۴۵۶۷۸۹".indexOf(c)).replace(/\D/g,"");
  if(d.startsWith("00964")) d=d.slice(5); else if(d.startsWith("964")) d=d.slice(3); else if(d.startsWith("0")) d=d.slice(1);
  return /^7\d{9}$/.test(d) ? "964"+d : null;
}

/* ---------- الرسالة ---------- */
function buildMsg(it){
  let t=TPL||"هدية من KUDO KUDO 🎁\n{الهدية}\nكود الهدية: {الكود}";
  const name=(it.name||"").trim();
  t=t.replace(/ ?\{الاسم\}/g, name?" "+name:"").replace(/\{الهدية\}/g,it.gift||"").replace(/\{الكود\}/g,it.code||"");
  if(!(TPL||"").includes("{الكود}")) t+="\n\n🔑 كود الهدية: "+it.code;
  return t.replace(/^\s+/, "");
}
const waUrl=(phone,msg)=>"https://wa.me/"+encodeURIComponent(phone)+"?text="+encodeURIComponent(msg);

/* ---------- طلب يكمل حتى لو انفتح الواتساب وصارت الصفحة بالخلفية ---------- */
async function apiKeep(fn, body){
  const base=(window.APP&&APP.API_BASE)||"/api";
  const r=await fetch(base.replace(/\/+$/,"")+"/rpc/"+fn,{method:"POST",keepalive:true,credentials:"omit",
    headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  if(!r.ok) throw new Error("HTTP "+r.status);
  return r.json();
}
// الإرسالات اللي بعدها ما انحفظت (ترجع تنحفظ تلقائياً)
const getPending=()=>{ try{ return JSON.parse(localStorage.getItem(PKEY)||"[]"); }catch(e){ return []; } };
const setPending=a=>{ try{ localStorage.setItem(PKEY,JSON.stringify(a)); }catch(e){} showPending(); };
function showPending(){ const n=getPending().length; $("pendingNote").textContent = n ? "⏳ "+n+" إرسال بانتظار الحفظ — راح ينحفظ تلقائياً" : ""; }
async function flushPending(){
  const list=getPending(); if(!list.length||!PIN) return;
  const left=[];
  for(const p of list){
    try{ const r=await apiKeep("game_owner_set",{p_slug:SLUG,p_pin:PIN,p_action:"coupon_send",p_data:p});
      if(!(r&&(r.ok||r.error==="not_found"||r.error==="bad_phone"||r.error==="no_gift"))) left.push(p); }
    catch(e){ left.push(p); }
  }
  setPending(left);
  if(left.length<list.length) loadList(true);
}

/* ---------- الدخول ---------- */
async function login(){
  const pin=$("pin").value.trim(); if(!pin){ $("loginErr").textContent="اكتب كلمة السر"; return; }
  $("loginBtn").disabled=true; $("loginErr").textContent="";
  try{
    const r=await api("game_owner_get",{p_slug:SLUG,p_pin:pin,p_view:"coupon_settings"});
    if(!r||r.error){ $("loginErr").textContent="كلمة السر غلط"; return; }
    PIN=pin; $("pin").value=""; try{ sessionStorage.setItem(AKEY,PIN); }catch(e){}
    openPanel(r);
  }catch(e){ $("loginErr").textContent="ما كدرنا نتصل — تأكد من الإنترنت"; }
  finally{ $("loginBtn").disabled=false; }
}
function logout(msg){ PIN=""; try{ sessionStorage.removeItem(AKEY); }catch(e){} $("panel").classList.add("hidden"); $("login").classList.remove("hidden"); $("loginErr").textContent=msg||""; }
function badPin(r){ if(r&&r.error==="bad_pin"){ logout("انتهت الجلسة — ادخل من جديد"); return true; } return false; }
function openPanel(s){
  $("login").classList.add("hidden"); $("panel").classList.remove("hidden");
  TPL=s.coupon_template||""; $("tpl").value=TPL;
  SENDER=s.coupon_sender||""; $("sender").value=SENDER; showSender();
  GIFTS=[...new Set([...EXTRA_GIFTS, ...(s.gifts||[])])];
  document.querySelectorAll(".gifts").forEach(drawGifts);
  if(!s.coupon_prefix){ $("oErr").textContent="⚠️ الكوبونات مو مفعّلة بعد — شغّل ملف SQL v17"; }
  else reserve();
  flushPending(); showPending();
  loadList(true);
}
async function resume(){
  try{ const r=await api("game_owner_get",{p_slug:SLUG,p_pin:PIN,p_view:"coupon_settings"}); if(!r||r.error) return logout(""); openPanel(r); }
  catch(e){ logout("ما كدرنا نتصل — حاول مرة ثانية"); }
}
function showSender(){
  $("senderHint").innerHTML = SENDER
    ? `📱 الرسائل تنرسل من <b>واتساب الإدارة <span dir="ltr">${esc(SENDER)}</span></b>. افتح هذي الصفحة من الموبايل (أو واتساب ويب) اللي عليه هذا الرقم.`
    : "📱 الرسائل تنرسل من الواتساب المفتوح على هذا الجهاز.";
}
function drawGifts(box){
  const inp=$(box.dataset.for); box.innerHTML="";
  GIFTS.forEach(g=>{ const b=document.createElement("button"); b.type="button"; b.textContent=g;
    b.onclick=()=>{ inp.value=g; [...box.children].forEach(x=>x.classList.toggle("on",x===b)); refreshForm(); }; box.appendChild(b); });
  inp.addEventListener("input",()=>{ [...box.children].forEach(x=>x.classList.toggle("on",x.textContent===inp.value)); refreshForm(); });
}

/* ---------- الكود المحجوز ---------- */
async function reserve(){
  try{ const saved=JSON.parse(sessionStorage.getItem(RKEY)||"null"); if(saved&&saved.id&&saved.code){ RES=saved; refreshForm(); return; } }catch(e){}
  $("oCode").textContent="…"; RES=null; refreshForm();
  try{
    const r=await api("game_owner_set",{p_slug:SLUG,p_pin:PIN,p_action:"coupon_reserve",p_data:{}});
    if(badPin(r)) return;
    if(!r||!r.ok){ $("oErr").textContent= r&&r.error==="coupons_off" ? "⚠️ الكوبونات مو مفعّلة بعد — شغّل ملف SQL v17" : "ما كدرنا نجهّز كود — حدّث الصفحة"; return; }
    RES={id:r.id,code:r.code}; try{ sessionStorage.setItem(RKEY,JSON.stringify(RES)); }catch(e){}
    refreshForm();
  }catch(e){ $("oErr").textContent="ما كدرنا نتصل — حدّث الصفحة"; }
}

/* ---------- النموذج ---------- */
function formData(){
  return { phone:normPhone($("oPhone").value), name:$("oName").value.trim(), gift:$("oGift").value.trim(), code:RES&&RES.code };
}
function refreshForm(){
  const f=formData(), btn=$("oSend");
  $("oCode").textContent = RES ? RES.code : "…";
  $("oPreview").textContent = buildMsg({name:f.name, gift:f.gift||"…", code:f.code||"…"});
  const blocked = ACTIVE.length && !FORCE;
  const ok = !!(RES && f.phone && f.gift && !blocked);
  btn.classList.toggle("off", !ok);
  btn.href = ok ? waUrl(f.phone, buildMsg(f)) : "#";
  btn.querySelector("span").textContent = f.phone ? "إرسال بالواتساب إلى "+local(f.phone) : "إرسال بالواتساب";
}
$("oPhone").addEventListener("input",()=>{
  ACTIVE=[]; FORCE=false; $("oOk").textContent=""; $("oErr").textContent="";
  const ph=normPhone($("oPhone").value);
  $("phoneNote").textContent = $("oPhone").value.trim() && !ph ? "اكتب الرقم مثل 07701234567" : "";
  refreshForm();
  clearTimeout(phoneTimer);
  if(ph) phoneTimer=setTimeout(()=>checkPhone(ph),350);
});
$("oName").addEventListener("input",refreshForm);
async function checkPhone(ph){
  try{
    const r=await api("game_owner_set",{p_slug:SLUG,p_pin:PIN,p_action:"coupon_phone",p_data:{phone:ph}},1);
    if(normPhone($("oPhone").value)!==ph) return;
    ACTIVE=(r&&r.active)||[];
    if(ACTIVE.length){
      const a=ACTIVE[0];
      $("phoneNote").innerHTML=`⚠️ هذا الزبون عنده كوبون بعده ما استلمه: <b dir="ltr">${esc(a.code)}</b> (${esc(a.gift||"")}). <a href="#" id="forceSend" style="color:var(--accent)">إرسال كوبون ثاني رغم ذلك</a>`;
      $("forceSend").onclick=e=>{ e.preventDefault(); FORCE=true; $("phoneNote").textContent="سيتم إرسال كوبون ثاني لهذا الزبون."; refreshForm(); };
    } else $("phoneNote").textContent="";
    refreshForm();
  }catch(e){}
}
$("oSend").addEventListener("click",e=>{
  const f=formData();
  if($("oSend").classList.contains("off")){
    e.preventDefault();
    $("oErr").textContent = !f.phone ? "اكتب رقم الزبون" : !f.gift ? "اختار أو اكتب الهدية" : (ACTIVE.length&&!FORCE) ? "هذا الزبون عنده كوبون ما استلمه" : "انتظر شوية — جاري تجهيز الكود";
    return;
  }
  // الواتساب ينفتح من الرابط نفسه، وبنفس اللحظة نحفظ الإرسال
  const rec={id:RES.id, phone:f.phone, name:f.name, gift:f.gift, message:buildMsg(f)};
  setPending(getPending().concat([rec]));
  apiKeep("game_owner_set",{p_slug:SLUG,p_pin:PIN,p_action:"coupon_send",p_data:rec})
    .then(r=>{ if(r&&(r.ok||r.error==="not_found")) setPending(getPending().filter(p=>p.id!==rec.id)); loadList(true); })
    .catch(()=>{});
  $("oOk").textContent="✅ انفتح الواتساب — اضغط إرسال هناك. الكود "+RES.code+" صار لـ "+local(f.phone);
  try{ sessionStorage.removeItem(RKEY); }catch(e){}
  setTimeout(()=>{ $("oPhone").value=""; $("oName").value=""; $("phoneNote").textContent=""; ACTIVE=[]; FORCE=false; reserve(); },400);
});
document.addEventListener("visibilitychange",()=>{ if(!document.hidden&&PIN) flushPending(); });

/* ---------- الإعدادات ---------- */
document.querySelector(".acts button[data-a=msg]").onclick=e=>{ e.currentTarget.classList.toggle("on"); $("boxMsg").classList.toggle("hidden"); };
async function saveSettings(){
  $("tErr").textContent=""; $("tOk").textContent="";
  const t=$("tpl").value.trim(), raw=$("sender").value.trim(), s=raw?local(normPhone(raw)||raw):"";
  if(!t){ $("tErr").textContent="اكتب الرسالة"; return; }
  if(raw && !normPhone(raw)){ $("tErr").textContent="رقم الإدارة غير صحيح"; return; }
  $("tSave").disabled=true;
  try{ const r=await api("game_owner_set",{p_slug:SLUG,p_pin:PIN,p_action:"coupon_settings",p_data:{template:t,sender:s}});
    if(badPin(r)) return; if(!r||r.error){ $("tErr").textContent="ما انحفظت"; return; }
    TPL=t; SENDER=s; showSender(); refreshForm(); renderList(); $("tOk").textContent="✅ انحفظت"; }
  catch(e){ $("tErr").textContent="ما كدرنا نتصل"; } finally{ $("tSave").disabled=false; }
}
$("tSave").onclick=saveSettings;

/* ---------- القائمة ---------- */
const TITLES={all:"كل اللي انرسلتلهم",redeemed:"✅ استلموا الهدية",waiting:"⏳ بعدهم ما استلموا",cancelled:"ملغية / منتهية"};
function setFilter(f){ FILTER=f; document.querySelectorAll(".filters button[data-f]").forEach(b=>b.classList.toggle("on",b.dataset.f===f)); loadList(true); }
document.querySelectorAll(".filters button[data-f]").forEach(b=>b.onclick=()=>setFilter(b.dataset.f));
let sTimer=null; $("search").addEventListener("input",()=>{ clearTimeout(sTimer); sTimer=setTimeout(()=>{ SEARCH=$("search").value.trim(); loadList(true); },400); });
const fetchPage=(f,offset)=>api("game_owner_get",{p_slug:SLUG,p_pin:PIN,p_view:"coupons",p_filter:f,p_search:SEARCH||null,p_offset:offset});
function showCounts(c){ c=c||{};
  $("cAll").textContent=c.all||0; $("cRedeemed").textContent=c.redeemed||0; $("cWaiting").textContent=c.waiting||0; $("cCancelled").textContent=(c.cancelled||0)+(c.expired||0);
}
async function loadCounts(){ try{ const r=await api("game_owner_get",{p_slug:SLUG,p_pin:PIN,p_view:"coupons",p_filter:"counts",p_offset:0},1); if(r&&r.counts) showCounts(r.counts); }catch(e){} }
async function loadList(reset){
  if(reset){ OFFSET=0; ITEMS=[]; }
  $("listTitle").textContent=TITLES[FILTER]+(SEARCH?" — بحث":"");
  try{
    const r=await fetchPage(FILTER,OFFSET);
    if(badPin(r)) return;
    if(!r||r.error||!r.counts){ $("list").innerHTML='<p class="empty">⚠️ السيرفر يحتاج تحديث (v17)</p>'; return; }
    showCounts(r.counts); TOTAL=r.total;
    let items=r.items||[];
    if(FILTER==="cancelled"&&reset){ const r2=await fetchPage("expired",0); items=items.concat((r2&&r2.items)||[]); TOTAL+=(r2&&r2.total)||0; }
    ITEMS=ITEMS.concat(items); OFFSET+=(r.items||[]).length;
    renderList();
  }catch(e){ $("list").innerHTML='<p class="empty">ما كدرنا نتصل — اضغط تحديث</p>'; }
}
function status(it){
  if(it.redeemed) return ["redeemed","✅ استلم"+(it.redeemed_branch?" · "+it.redeemed_branch:"")];
  if(it.cancelled) return ["cancelled","ملغي"];
  if(it.expired) return ["expired","منتهي"];
  return ["sent","⏳ ما استلم"];
}
function renderList(){
  const box=$("list"); box.innerHTML="";
  if(!ITEMS.length){ box.innerHTML='<p class="empty">ماكو كوبونات هنا</p>'; $("more").classList.add("hidden"); return; }
  ITEMS.forEach(it=>box.appendChild(itemRow(it)));
  $("more").classList.toggle("hidden", ITEMS.length>=TOTAL);
}
function itemRow(it){
  const [cls,txt]=status(it);
  const d=document.createElement("div"); d.className="item";
  d.innerHTML=`<div class="t"><div class="who"><b>${esc(it.name||local(it.phone))}</b><small dir="ltr" style="display:block;text-align:right">${it.name?esc(local(it.phone))+" · ":""}<code>${esc(it.code)}</code></small><small>🎁 ${esc(it.gift||"")} · انرسل ${fmt(it.sent_at||it.created_at)}${it.redeemed_at?" · استلم "+fmt(it.redeemed_at):""}</small></div><span class="chip ${cls}">${esc(txt)}</span></div>`;
  if(!it.redeemed && !it.cancelled && !it.expired){
    const row=document.createElement("div"); row.className="row2";
    const msg=it.message||buildMsg(it);
    const a=document.createElement("a"); a.className="send"; a.href=waUrl(it.phone,msg); a.target="_blank"; a.rel="noopener noreferrer"; a.textContent="📲 إرسال مرة ثانية";
    const cp=document.createElement("button"); cp.type="button"; cp.textContent="📋 نسخ الرسالة";
    cp.onclick=async()=>{ try{ await navigator.clipboard.writeText(msg); cp.textContent="✓ انسخت"; }catch(e){ cp.textContent="ما انسخت"; } setTimeout(()=>cp.textContent="📋 نسخ الرسالة",1500); };
    const x=document.createElement("button"); x.type="button"; x.textContent="✖ إلغاء";
    x.onclick=async()=>{
      if(!x.dataset.sure){ x.dataset.sure="1"; x.textContent="متأكد؟ اضغط مرة ثانية"; setTimeout(()=>{ delete x.dataset.sure; x.textContent="✖ إلغاء"; },3000); return; }
      x.disabled=true;
      try{ const r=await api("game_owner_set",{p_slug:SLUG,p_pin:PIN,p_action:"coupon_cancel",p_data:{id:it.id}}); if(badPin(r)) return;
        if(r&&r.ok){ Object.assign(it,r.item); d.replaceWith(itemRow(it)); loadCounts(); } else x.textContent="ما انلغى"; }
      catch(e){ x.textContent="ما كدرنا نتصل"; }
    };
    row.append(a,cp,x); d.appendChild(row);
  }
  return d;
}
$("more").onclick=()=>loadList(false);
$("refresh").onclick=()=>loadList(true);

$("loginBtn").onclick=login;
$("pin").addEventListener("keydown",e=>{ if(e.key==="Enter") login(); });
$("logout").onclick=()=>logout("");
document.querySelectorAll(".eye").forEach(b=>b.addEventListener("click",()=>{ const i=$(b.dataset.for); const show=i.type==="password"; i.type=show?"text":"password"; b.classList.toggle("on",show); i.focus(); }));
if(PIN) resume();
