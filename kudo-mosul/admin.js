/* صفحة الإدارة — KUDO KUDO أفرع الموصل
   الأداء (يوم / أسبوع / شهر) + الأفرع + أفضل اللاعبين · الصعوبة · الإعدادات والجوائز */
if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.innerHTML = ""; } }
const $=id=>document.getElementById(id);
const SLUG="kudo-kudo-mosul";
const GAME_NAMES={catch:"مطر الكرسبي",delivery:"توصيل كودو السريع",xmas:"كودو البطل"};
const GAME_ORDER=["catch","xmas","delivery"];
const UNIT={catch:"قطعة",delivery:"طلب",xmas:"قطعة"};
const LEVELS=[[1,"سهل"],[2,"متوسط"],[3,"صعب"]];
const AKEY="kk_admin";
let PIN="", PERIOD="day", TOP={}, TOPG="", OWNER_GAMES=[];

$("company").textContent=(window.APP&&APP.COMPANY&&APP.COMPANY.name)||"";
try{ PIN=sessionStorage.getItem(AKEY)||""; }catch(e){}

const esc=t=>String(t==null?"":t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function fmt(iso){ if(!iso) return "—"; const d=new Date(iso);
  try{ return d.toLocaleString("ar-IQ",{hour:"2-digit",minute:"2-digit",day:"numeric",month:"numeric"}); }catch(e){ return d.toLocaleString(); } }
function dayName(d){ try{ return new Date(d+"T12:00:00").toLocaleDateString("ar-IQ",{weekday:"short",day:"numeric",month:"numeric"}); }catch(e){ return d; } }
function el(tag,attrs,kids){ const e=document.createElement(tag); Object.entries(attrs||{}).forEach(([k,v])=>{ if(k==="text") e.textContent=v; else if(k==="cls") e.className=v; else e.setAttribute(k,v); }); (kids||[]).forEach(c=>e.appendChild(c)); return e; }

/* ---------- الدخول ---------- */
async function login(){
  const pin=$("pin").value.trim(); if(!pin){ $("loginErr").textContent="اكتب كلمة السر"; return; }
  $("loginBtn").disabled=true; $("loginErr").textContent="";
  try{
    const r=await api("game_owner_get",{p_slug:SLUG,p_pin:pin});
    if(!r||r.error){ $("loginErr").textContent="كلمة السر غلط"; return; }
    PIN=pin; $("pin").value=""; try{ sessionStorage.setItem(AKEY,PIN); }catch(e){}
    openPanel(r);
  }catch(e){ $("loginErr").textContent="ما كدرنا نتصل — تأكد من الإنترنت"; }
  finally{ $("loginBtn").disabled=false; }
}
function logout(msg){
  PIN=""; try{ sessionStorage.removeItem(AKEY); }catch(e){}
  $("panel").classList.add("hidden"); $("login").classList.remove("hidden");
  $("loginErr").textContent=msg||"";
}
function badPin(r){ if(r&&r.error==="bad_pin"){ logout("انتهت الجلسة — ادخل من جديد"); return true; } return false; }
function openPanel(settings){
  $("login").classList.add("hidden"); $("panel").classList.remove("hidden");
  applySettings(settings);
  tab("perf"); loadOverview();
}
async function resume(){
  try{
    const r=await api("game_owner_get",{p_slug:SLUG,p_pin:PIN});
    if(!r||r.error) return logout("");
    openPanel(r);
  }catch(e){ logout("ما كدرنا نتصل — حاول مرة ثانية"); }
}

/* ---------- التبويبات ---------- */
function tab(name){
  document.querySelectorAll(".tabs button").forEach(b=>b.classList.toggle("on",b.dataset.tab===name));
  ["perf","top","diff","set"].forEach(t=>$("tab-"+t).classList.toggle("hidden",t!==name));
  $("period").classList.toggle("hidden", !(name==="perf"||name==="top"));
  window.scrollTo(0,0);
}
document.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>tab(b.dataset.tab));

/* ---------- الأداء ---------- */
const PERIOD_TXT={day:"📊 اليوم",week:"📊 آخر 7 أيام",month:"📊 آخر 30 يوم"};
document.querySelectorAll("#period button").forEach(b=>b.onclick=()=>{
  PERIOD=b.dataset.p; document.querySelectorAll("#period button").forEach(x=>x.classList.toggle("on",x===b)); loadOverview();
});
async function loadOverview(){
  $("rangeTxt").textContent=PERIOD_TXT[PERIOD]+" — جاري التحميل…";
  try{
    const r=await api("game_owner_get",{p_slug:SLUG,p_pin:PIN,p_view:"overview",p_period:PERIOD});
    if(badPin(r)) return;
    if(!r||r.error||!r.totals){ $("rangeTxt").textContent="⚠️ السيرفر يحتاج تحديث (v15)"; return; }
    drawOverview(r);
  }catch(e){ $("rangeTxt").textContent="ما كدرنا نتصل — اضغط تحديث"; }
}
function drawOverview(r){
  $("rangeTxt").textContent=PERIOD_TXT[r.period]||PERIOD_TXT.day;
  $("topTitle").textContent="🏆 أفضل اللاعبين — "+({day:"اليوم",week:"آخر 7 أيام",month:"آخر 30 يوم"}[r.period]||"اليوم");
  const t=r.totals||{};
  $("tPlays").textContent=t.plays||0; $("tPlayers").textContent=t.players||0; $("tPassed").textContent=t.passed||0;
  $("tWon").textContent=t.won||0; $("tRedeemed").textContent=t.redeemed||0;

  // الأفرع
  const br=Array.isArray(r.branches)?r.branches:[]; const mx=Math.max(1,...br.map(b=>b.redeemed));
  $("branches").innerHTML = br.length ? br.map((b,i)=>`<div class="bar"><span class="nm">${esc(b.branch)}${i===0&&b.redeemed>0?'<span class="crown">👑 الأكثر</span>':""}</span>
      <span class="tr"><span class="fl" style="display:block;width:${Math.round(b.redeemed/mx*100)}%"></span></span><span class="n">${b.redeemed}</span></div>`).join("")
    : '<p class="empty">ماكو أفرع مسجلة</p>';
  const notYet=Math.max(0,(t.won||0)-(t.redeemed||0));
  $("unassigned").textContent=[ r.unassigned>0 ? r.unassigned+" هدية انستلمت قبل تسجيل الأفرع" : "", notYet>0 ? notYet+" فائز بعده ما استلم هديته" : "" ].filter(Boolean).join(" · ");

  // أفضل اللاعبين
  TOP=r.top||{};
  const gs=GAME_ORDER.filter(g=>TOP[g]&&TOP[g].length).concat(Object.keys(TOP).filter(g=>!GAME_ORDER.includes(g)));
  if(!gs.includes(TOPG)) TOPG=gs[0]||"";
  $("topGames").innerHTML="";
  gs.forEach(g=>{ const b=el("button",{type:"button",text:GAME_NAMES[g]||g}); if(g===TOPG) b.classList.add("on");
    b.onclick=()=>{ TOPG=g; [...$("topGames").children].forEach(x=>x.classList.toggle("on",x===b)); drawTop(); }; $("topGames").appendChild(b); });
  drawTop();

  // الألعاب
  const gm=Array.isArray(r.games)?r.games:[];
  $("games").innerHTML = gm.length ? gm.map(g=>`<tr><td>${esc(GAME_NAMES[g.game]||g.game)}</td><td>${g.plays}</td><td>${g.passed}</td><td>${g.won}</td><td>${g.best==null?"—":g.best}</td><td>${g.avg==null?"—":g.avg}</td></tr>`).join("")
    : '<tr><td colspan="6" class="empty">ماكو لعب بهذي الفترة</td></tr>';
  // الجوائز
  const pz=Array.isArray(r.prizes)?r.prizes:[];
  $("prizes").innerHTML = pz.length ? pz.map(p=>`<tr><td>${esc(p.prize||"هدية")}</td><td>${p.won}</td><td>${p.redeemed}</td></tr>`).join("")
    : '<tr><td colspan="3" class="empty">ماكو جوائز بهذي الفترة</td></tr>';
  // الأيام
  const ds=Array.isArray(r.days)?r.days:[];
  $("daysCard").classList.toggle("hidden", ds.length<=1);
  $("days").innerHTML=ds.map(d=>`<tr><td>${dayName(d.date)}</td><td>${d.plays}</td><td>${d.won}</td><td>${d.redeemed}</td></tr>`).join("");
}
function drawTop(){
  const list=(TOP[TOPG]||[]);
  const medal=i=>["🥇","🥈","🥉"][i]||String(i+1);
  $("topList").innerHTML = list.length ? list.map((p,i)=>{
    const res = p.won ? `🎁 ${esc(p.prize||"هدية")} — ${p.redeemed ? "استلمها بفرع "+esc(p.branch||"—") : "بعده ما استلم"}` : "ما ربح هدية";
    return `<li><span class="rk">${medal(i)}</span><span class="who"><b dir="ltr">#${esc(p.player)}</b><small>${fmt(p.at)} · ${res}</small></span><span class="sc">${p.score} <small style="font-size:.7rem;color:var(--muted)">${UNIT[TOPG]||""}</small></span></li>`;
  }).join("") : '<li><p class="empty" style="grid-column:1/-1">ماكو لعب بهذي الفترة</p></li>';
}
$("refresh").onclick=loadOverview;

/* ---------- الصعوبة ---------- */
let DIFF={targets:{},levels:{},seconds:{}};
function drawDiff(){
  const box=$("diffBox"); box.innerHTML="";
  const gs=GAME_ORDER.filter(g=>!OWNER_GAMES.length||OWNER_GAMES.includes(g));
  gs.forEach(g=>{
    const inp=el("input",{type:"number",inputmode:"numeric",min:"1",max:"120"}); inp.value=DIFF.targets[g]??"";
    inp.oninput=()=>{ DIFF.targets[g]=parseInt(inp.value,10); $("diffOk").textContent=""; };
    const minus=el("button",{type:"button",text:"−"}), plus=el("button",{type:"button",text:"+"});
    minus.onclick=()=>{ inp.value=Math.max(1,(parseInt(inp.value,10)||0)-1); inp.oninput(); };
    plus.onclick=()=>{ inp.value=(parseInt(inp.value,10)||0)+1; inp.oninput(); };
    const seg=el("div",{cls:"seg",style:"margin:0"});
    LEVELS.forEach(([v,t])=>{ const b=el("button",{type:"button",text:t}); if((DIFF.levels[g]||2)===v) b.classList.add("on");
      b.onclick=()=>{ DIFF.levels[g]=v; [...seg.children].forEach(x=>x.classList.toggle("on",x===b)); $("diffOk").textContent=""; }; seg.appendChild(b); });
    box.appendChild(el("div",{cls:"gcard"},[
      el("h3",{text:"🎮 "+(GAME_NAMES[g]||g)+(DIFF.seconds[g]?" · "+DIFF.seconds[g]+" ثانية":"")}),
      el("label",{text:"الهدف للنجاح ("+(UNIT[g]||"")+")"}),
      el("div",{cls:"num"},[plus,inp,minus]),
      el("label",{text:"السرعة"}), seg
    ]));
  });
}
async function saveDiff(){
  $("diffErr").textContent=""; $("diffOk").textContent="";
  const targets={}, levels={};
  for(const g of GAME_ORDER){
    if(DIFF.targets[g]!=null && !isNaN(DIFF.targets[g])) targets[g]=DIFF.targets[g];
    if(DIFF.levels[g]) levels[g]=DIFF.levels[g];
  }
  $("saveDiff").disabled=true;
  try{
    const r=await api("game_owner_set",{p_slug:SLUG,p_pin:PIN,p_targets:targets,p_levels:levels});
    if(badPin(r)) return;
    if(!r||r.error){ $("diffErr").textContent = r&&r.error==="bad_target" ? "الهدف لازم: مطر الكرسبي وكودو البطل بين 5 و 120 · التوصيل بين 3 و 60" : "ما انحفظت — تأكد من القيم"; return; }
    applySettings(r); $("diffOk").textContent="✅ انحفظت — تطبّق على اللاعبين الجدد من هسه";
  }catch(e){ $("diffErr").textContent="ما كدرنا نتصل — حاول مرة ثانية"; }
  finally{ $("saveDiff").disabled=false; }
}
$("saveDiff").onclick=saveDiff;

/* ---------- الإعدادات ---------- */
function applySettings(r){
  if(!r) return;
  $("wr").value=Math.round(r.win_percent); $("lim").value=r.daily_prize_limit; $("strict").checked=r.strict_lock!==false; wrHint();
  $("interval").value=r.prize_interval_minutes??60; $("oneWin").checked=r.one_win_per_customer!==false;
  OWNER_GAMES=Array.isArray(r.games)?r.games:[];
  LAST_SET=r;
  DIFF={targets:Object.assign({},r.targets||{}),levels:Object.assign({},r.levels||{}),seconds:Object.assign({},r.seconds||{})};
  drawDiff(); renderMeals(r.prizes);
}
function wrHint(){
  const v=+$("wr").value; $("wrVal").textContent=v+"%";
  $("wrHint").textContent = v===0 ? "ماكو أحد راح يربح هدية."
    : "من كل 100 زبون ينجح باللعبة، تقريباً "+v+" يربحون هدية. واللي يخسر باللعبة ما يربح أصلاً، فالعدد الحقيقي يطلع أقل.";
  $("ownerOk").textContent="";
}
async function ownerSave(){
  const pct=+$("wr").value, lim=parseInt($("lim").value,10), iv=parseInt($("interval").value||"0",10);
  $("ownerErr2").textContent=""; $("ownerOk").textContent="";
  if(isNaN(lim)||lim<0){ $("ownerErr2").textContent="اكتب رقم صحيح لعدد الهدايا"; return; }
  if(isNaN(iv)||iv<0||iv>1440){ $("ownerErr2").textContent="المدة لازم بين 0 و 1440 دقيقة"; return; }
  $("saveOwner").disabled=true;
  try{
    const r=await api("game_owner_set",{p_slug:SLUG,p_pin:PIN,p_win_percent:pct,p_daily_limit:lim,p_strict_lock:$("strict").checked,
      p_one_win:$("oneWin").checked,p_interval_minutes:iv});
    if(badPin(r)) return;
    if(!r||r.error){ $("ownerErr2").textContent="القيم غير صحيحة"; return; }
    applySettings(r); $("ownerOk").textContent="✅ انحفظت — تشتغل من هسه";
  }catch(e){ $("ownerErr2").textContent="ما كدرنا نتصل — حاول مرة ثانية"; }
  finally{ $("saveOwner").disabled=false; }
}
$("wr").addEventListener("input",wrHint);
$("saveOwner").onclick=ownerSave;

/* ---------- الجوائز ---------- */
const DAY_NAMES=["أحد","اثنين","ثلاثاء","أربعاء","خميس","جمعة","سبت"];
let LAST_SET=null;
function renderMeals(list){
  const box=$("meals"); box.innerHTML="";
  (list||[]).forEach(m=>box.appendChild(mealCard(m)));
  $("wrBlock").classList.toggle("hidden", (list||[]).length>0);
  prizeSummary(list||[]);
}
// ملخص يوضح شنو راح يصير فعلاً بالإعدادات الحالية
function prizeSummary(list){
  const on=list.filter(m=>m.active!==false && Number(m.percent)>0);
  const box=$("prizeSum");
  if(!on.length){ box.innerHTML=""; box.style.display="none"; return; }
  box.style.display="";
  const sum=on.reduce((a,m)=>a+Number(m.percent),0);
  const limited=on.every(m=>m.daily_limit!=null);
  const cap=limited?on.reduce((a,m)=>a+Number(m.daily_limit),0):null;
  const s=LAST_SET||{}; const dayCap=s.daily_prize_limit, gap=s.prize_interval_minutes||0;
  const real=cap==null?dayCap:Math.min(cap,dayCap??cap);
  const lines=[];
  lines.push(`🎯 فرصة الفوز لكل واحد ينجح: <b>${sum>=100?"100% — كل اللي ينجح يربح":(Math.round(sum*10)/10)+"%"}</b>`);
  if(real!=null) lines.push(`🎁 أقصى عدد هدايا باليوم: <b>${real}</b>`+(cap!=null&&dayCap!=null&&cap>dayCap?` (الحد العام ${dayCap} أقل من مجموع حدود الجوائز ${cap})`:""));
  if(gap>0&&real) {
    const mins=real*gap, h=Math.floor(mins/60), m=mins%60;
    lines.push(`⏱️ جائزة وحدة كل <b>${gap}</b> دقيقة كحد أقصى ← بوقت الزحمة الهدايا تخلص بعد تقريباً <b>${h?h+" ساعة ":""}${m?m+" دقيقة":""}</b>`);
    if(sum>=100 && mins<360) lines.push(`<span class="warn">⚠️ الهدايا راح تخلص بسرعة. حتى تتوزع على اليوم كله (مثلاً 12 ساعة) خلي المدة بين جائزة وجائزة تقريباً ${Math.max(gap,Math.round(720/real))} دقيقة.</span>`);
  }
  box.innerHTML=lines.join("<br>");
}
function mealCard(m){
  m=m||{id:null,name:"",kind:"meal",discount:null,percent:1,daily_limit:null,weekdays:[],active:true};
  let kind=m.kind==="discount"?"discount":"meal";
  const name=el("input",{type:"text",placeholder:"اسم الوجبة",maxlength:"60"}); name.value=kind==="meal"?(m.name||""):"";
  const disc=el("input",{type:"number",min:"1",max:"100",step:"1",inputmode:"numeric",placeholder:"نسبة الخصم %"}); disc.value=m.discount||"";
  const kMeal=el("button",{type:"button",cls:"day",text:"🍽️ وجبة"}), kDisc=el("button",{type:"button",cls:"day",text:"🏷️ خصم %"});
  const syncKind=()=>{ kMeal.classList.toggle("on",kind==="meal"); kDisc.classList.toggle("on",kind==="discount"); name.style.display=kind==="meal"?"":"none"; disc.style.display=kind==="discount"?"":"none"; };
  kMeal.onclick=()=>{ kind="meal"; syncKind(); }; kDisc.onclick=()=>{ kind="discount"; syncKind(); };
  const on=el("input",{type:"checkbox"}); on.checked=m.active!==false;
  const pct=el("input",{type:"number",min:"0",max:"100",step:"0.1",inputmode:"decimal"}); pct.value=m.percent!=null?Number(m.percent):1;
  const lim=el("input",{type:"number",min:"0",step:"1",inputmode:"numeric",placeholder:"بدون حد"}); lim.value=m.daily_limit==null?"":m.daily_limit;
  const days=new Set((m.weekdays||[]).map(Number));
  const gms=new Set((m.games||[]).map(String));
  const gameBtns=OWNER_GAMES.map(gk=>{ const b=el("button",{type:"button",cls:"day"+(gms.has(gk)?" on":""),text:GAME_NAMES[gk]||gk}); b.onclick=()=>{ gms.has(gk)?gms.delete(gk):gms.add(gk); b.classList.toggle("on"); }; return b; });
  const dayBtns=DAY_NAMES.map((d,i)=>{ const b=el("button",{type:"button",cls:"day"+(days.has(i)?" on":""),text:d}); b.onclick=()=>{ days.has(i)?days.delete(i):days.add(i); b.classList.toggle("on"); }; return b; });
  const save=el("button",{type:"button",cls:"btn",text:m.id?"حفظ":"إضافة"});
  const msg=el("span",{cls:"mmsg"});
  const card=el("div",{cls:"meal"+(on.checked?"":" off")},[
    el("div",{cls:"days",style:"margin:0 0 10px"},[kMeal,kDisc]),
    el("div",{cls:"top"},[name, disc, el("label",{cls:"sw"},[on, el("span",{text:"مفعّلة"})])]),
    el("div",{cls:"two"},[ el("div",{},[el("label",{text:"نسبة الفوز %"}),pct]), el("div",{},[el("label",{text:"حد يومي"}),lim]) ]),
    el("label",{text:"الأيام (بدون اختيار = كل يوم)",style:"margin:10px 0 0"}),
    el("div",{cls:"days",style:"margin-top:4px"},dayBtns),
    el("label",{text:"الألعاب اللي تطلع بيها (بدون اختيار = كل الألعاب)",style:"margin:4px 0 0"}),
    el("div",{cls:"days",style:"margin-top:4px"},gameBtns),
    el("div",{cls:"mrow"},[save,msg])
  ]);
  async function doSave(){
    msg.style.color="var(--bad)"; msg.textContent="";
    const p=parseFloat(pct.value), l=lim.value.trim()===""?null:parseInt(lim.value,10);
    const dv=parseInt(disc.value,10);
    if(kind==="meal" && !name.value.trim()){ msg.textContent="اكتب اسم الوجبة"; return; }
    if(kind==="discount" && (isNaN(dv)||dv<1||dv>100)){ msg.textContent="نسبة الخصم لازم بين 1 و 100"; return; }
    if(isNaN(p)||p<0||p>100){ msg.textContent="النسبة لازم بين 0 و 100"; return; }
    if(l!==null&&(isNaN(l)||l<0)){ msg.textContent="الحد اليومي غلط"; return; }
    save.disabled=true; on.disabled=true;
    try{
      const r=await api("game_owner_prize_save",{p_slug:SLUG,p_pin:PIN,p_id:m.id,p_name:kind==="meal"?name.value.trim():"خصم",p_kind:kind,p_discount:kind==="discount"?dv:null,
        p_percent:p,p_daily_limit:l,p_weekdays:[...days].sort(),p_active:on.checked,p_games:[...gms]});
      if(badPin(r)) return;
      if(!r||r.error){ msg.textContent="ما انحفظت — تأكد من القيم"; return; }
      renderMeals(r.prizes);
      $("ownerOk").textContent="✅ انحفظت «"+(kind==="meal"?name.value.trim():"خصم "+dv+"%")+"» — تشتغل من هسه";
    }catch(e){ msg.textContent="ما كدرنا نتصل — حاول مرة ثانية"; }
    finally{ save.disabled=false; on.disabled=false; }
  }
  syncKind();
  save.onclick=doSave;
  on.onchange=()=>{ card.classList.toggle("off",!on.checked); if(m.id) doSave(); };
  return card;
}
$("addMeal").onclick=()=>{ const c=mealCard(null); $("meals").appendChild(c); c.querySelector("input").focus(); };

$("loginBtn").onclick=login;
$("pin").addEventListener("keydown",e=>{ if(e.key==="Enter") login(); });
$("logout").onclick=()=>logout("");
document.querySelectorAll(".eye").forEach(b=>b.addEventListener("click",()=>{ const i=$(b.dataset.for); const show=i.type==="password"; i.type=show?"text":"password"; b.classList.toggle("on",show); i.focus(); }));
if(PIN) resume();
