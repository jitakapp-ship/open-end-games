/* صفحة الكاشير — KUDO KUDO أفرع الموصل
   الكاشير يختار فرعه ويدخل، وبس يتحقق من الكوبونات ويسلّم الهدايا.
   الإحصائيات والإعدادات صارت بصفحة الإدارة (admin.html). */
if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.innerHTML = ""; } }
const $=id=>document.getElementById(id);
const GAME_NAMES={catch:"مطر الكرسبي",delivery:"توصيل كودو السريع",xmas:"كودو البطل",whatsapp:"📲 كوبون واتساب"};
const SLUG="kudo-kudo-mosul";
const SKEY="kk_staff_v3", BKEY="kk_branch";
const DEFAULT_BRANCHES=["الزهور","الضباط","الشرطة","دجلة ستي"];
let S={session:"", branch:""};
let current=null, HB=null, PICK="";

$("company").textContent=(window.APP&&APP.COMPANY&&APP.COMPANY.name)||"";
try{ const s=JSON.parse(localStorage.getItem(SKEY)||"null"); if(s&&s.session){ S.session=s.session; S.branch=s.branch||""; } }catch(e){}
try{ localStorage.removeItem("kk_staff_v2"); sessionStorage.removeItem("staff"); }catch(e){}

const esc=t=>String(t==null?"":t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const AUTH_ERRS={bad_pin:"كلمة السر تغيّرت — سجّل دخول من جديد", use_login:"سجّل دخول من جديد",
  session_ended:"⚠️ تم تسجيل خروجك: جهاز ثاني دخل على نفس الفرع."};
function authFail(r){ if(r&&AUTH_ERRS[r.error]){ endLocal(AUTH_ERRS[r.error]); return true; } return false; }
function endLocal(msg){
  try{ localStorage.removeItem(SKEY); }catch(e){}
  S.session=""; if(HB){ clearInterval(HB); HB=null; }
  $("panel").classList.add("hidden"); $("login").classList.remove("hidden");
  $("loginNote").textContent=msg||""; $("pin").value=""; $("res").className="res"; current=null;
  loadBranches();
}
function fmt(iso){ if(!iso) return "—"; const d=new Date(iso);
  try{ return d.toLocaleString("ar-IQ",{hour:"2-digit",minute:"2-digit",day:"numeric",month:"numeric"}); }catch(e){ return d.toLocaleString(); } }

/* ---------- اختيار الفرع ---------- */
function drawBranches(list){
  let last=""; try{ last=localStorage.getItem(BKEY)||""; }catch(e){}
  if(!PICK && list.includes(last)) PICK=last;
  const box=$("branchPick"); box.innerHTML="";
  list.forEach(b=>{
    const btn=document.createElement("button"); btn.type="button"; btn.textContent=b;
    if(b===PICK) btn.classList.add("on");
    btn.onclick=()=>{ PICK=b; [...box.children].forEach(x=>x.classList.toggle("on",x===btn)); $("loginErr").textContent=""; };
    box.appendChild(btn);
  });
}
async function loadBranches(){
  drawBranches(DEFAULT_BRANCHES);
  try{
    const r=await api("game_get_restaurant",{p_slug:SLUG},2);
    if(r&&Array.isArray(r.branches)&&r.branches.length) drawBranches(r.branches);
  }catch(e){}
}

/* ---------- الدخول ---------- */
async function login(){
  const pin=$("pin").value.trim();
  if(!PICK){ $("loginErr").textContent="اختار الفرع أول"; return; }
  if(!pin){ $("loginErr").textContent="اكتب كلمة السر"; return; }
  $("loginBtn").disabled=true; $("loginErr").textContent=""; $("loginNote").textContent="";
  try{
    const r=await api("game_staff_stats",{p_slug:SLUG,p_pin:pin,p_login:true,p_branch:PICK});
    if(!r||r.error){ $("loginErr").textContent = r&&r.error==="bad_branch" ? "اختار الفرع من القائمة" : "كلمة السر غلط"; return; }
    if(!r.session){ $("loginErr").textContent="السيرفر يحتاج تحديث (v15)"; return; }
    $("pin").value="";
    S.session=r.session; S.branch=r.branch||PICK;
    try{ localStorage.setItem(SKEY,JSON.stringify({session:S.session,branch:S.branch})); localStorage.setItem(BKEY,S.branch); }catch(e){}
    openPanel();
    if(r.kicked>0) flash("دخولك طلّع الجهاز القديم لفرع "+S.branch+".");
  }catch(e){ $("loginErr").textContent="ما كدرنا نتصل — تأكد من الإنترنت"; }
  finally{ $("loginBtn").disabled=false; }
}
function flash(t){ $("codeErr").style.color="var(--warn)"; $("codeErr").textContent=t; setTimeout(()=>{ $("codeErr").style.color=""; if($("codeErr").textContent===t) $("codeErr").textContent=""; },7000); }
function openPanel(){
  $("login").classList.add("hidden"); $("panel").classList.remove("hidden");
  $("branchTitle").firstChild.textContent="📍 فرع "+(S.branch||"—");
  $("code").focus();
  ping();
  if(HB) clearInterval(HB);
  HB=setInterval(()=>{ if(!document.hidden) ping(); }, 60000);   // يتأكد كل دقيقة إن الجهاز بعده داخل
}
async function ping(){
  try{
    const r=await api("game_staff_stats",{p_slug:SLUG,p_session:S.session});
    if(authFail(r)) return;
    if(r&&r.branch&&r.branch!==S.branch){ S.branch=r.branch; $("branchTitle").firstChild.textContent="📍 فرع "+S.branch; }
  }catch(e){}
}
document.addEventListener("visibilitychange",()=>{ if(!document.hidden && !$("panel").classList.contains("hidden")) ping(); });
async function logout(){
  if(S.session){ try{ await api("game_staff_stats",{p_slug:SLUG,p_session:S.session,p_logout:true},1); }catch(e){} }
  endLocal("");
}

/* ---------- الكوبون ---------- */
async function check(){
  const code=$("code").value.trim().toUpperCase();
  if(!code) return;
  $("checkBtn").disabled=true; $("codeErr").textContent=""; $("res").className="res";
  try{
    const r=await api("game_staff_check",{p_slug:SLUG,p_code:code,p_session:S.session});
    if(authFail(r)) return;
    if(!r||r.error){ $("codeErr").textContent="❌ الرمز غير موجود — تأكد منه"; return; }
    current=r.play; render(r.play, r.expired);
  }catch(e){ $("codeErr").textContent="ما كدرنا نتصل — حاول مرة ثانية"; }
  finally{ $("checkBtn").disabled=false; }
}
function render(p, expired){
  const box=$("res");
  let cls="valid", title="✅ كوبون صالح — فائز";
  const wa=p.game==="whatsapp";
  if(p.redeemed){ cls="used"; title="⛔ هذا الكوبون مستخدم سابقاً"; }
  else if(wa&&p.cancelled){ cls="expired"; title="⛔ هذا الكوبون ملغي من الإدارة"; }
  else if(expired){ cls="expired"; title= wa ? "⚠️ الكوبون منتهي"+(p.expires_on?" (كان صالح لحد "+p.expires_on+")":"") : "⚠️ الكوبون منتهي (مو من اليوم)"; }
  else if(wa){ title="✅ كوبون واتساب صالح"; }
  box.className="res show "+cls;
  $("resTitle").textContent=title;
  $("resPrize").textContent="🎁 "+(p.prize||"هدية");
  $("resCode").textContent=p.code;
  $("resGame").textContent=GAME_NAMES[p.game]||p.game;
  $("resGameL").textContent=p.game==="whatsapp"?"النوع":"اللعبة";
  const cust=p.game==="whatsapp"?[p.customer,p.phone?"\u2066"+p.phone+"\u2069":""].filter(Boolean).join(" · "):"";
  $("resCust").textContent=cust; $("resCust").style.display=$("resCustL").style.display=cust?"block":"none";
  $("resTime").textContent=fmt(p.finished_at);
  $("resTimeL").textContent=p.game==="whatsapp"?"وقت الإرسال":"وقت الربح";
  $("resUsed").textContent=fmt(p.redeemed_at);
  $("resBranch").textContent=p.redeemed_branch||"—";
  const used=!!p.redeemed;
  ["resUsed","resUsedL","resBranch","resBranchL"].forEach(id=>$(id).style.display=used?"block":"none");
  $("redeemBtn").style.display=(!used&&!expired)?"block":"none";
}
async function redeem(){
  if(!current) return;
  $("redeemBtn").disabled=true;
  try{
    const r=await api("game_staff_redeem",{p_slug:SLUG,p_code:current.code,p_session:S.session});
    if(authFail(r)) return;
    if(r&&r.play){ current=r.play; render(r.play, r.error==="expired"); }
    if(r&&r.ok){ $("resTitle").textContent="🎉 تم تسليم الهدية — فرع "+(r.play.redeemed_branch||S.branch); $("code").value=""; }
    else if(r&&r.error==="already") $("codeErr").textContent="هذا الكوبون انستخدم قبل";
  }catch(e){ $("codeErr").textContent="ما كدرنا نتصل — حاول مرة ثانية"; }
  finally{ $("redeemBtn").disabled=false; }
}

$("loginBtn").onclick=login;
$("pin").addEventListener("keydown",e=>{ if(e.key==="Enter") login(); });
$("checkBtn").onclick=check;
$("code").addEventListener("keydown",e=>{ if(e.key==="Enter") check(); });
$("code").addEventListener("input",()=>{ $("res").className="res"; $("codeErr").textContent=""; });
$("redeemBtn").onclick=redeem;
$("logout").onclick=logout;
document.querySelectorAll(".eye").forEach(b=>b.addEventListener("click",()=>{ const i=$(b.dataset.for); const show=i.type==="password"; i.type=show?"text":"password"; b.classList.toggle("on",show); i.focus(); }));
if(S.session) openPanel(); else loadBranches();
