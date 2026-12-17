{
/* Vibe front end.
   LIVE: served by server.js, everything goes through /api.
   DEMO: no server answers /api (a preview), sample data is used. */
/* Logos: put official logo files in public/logos/ named as the 4th value (e.g. logos/openai.svg).
   If a file is missing, a letter tile is shown instead. */
const BRAND={OpenAI:["#ececf1","#111114","O","openai"],Anthropic:["#ead7c3","#3b2716","A","claude-color"],Google:["#cddcff","#1b3c94","G","gemini-color"],xAI:["#23232b","#ffffff","X","grok"],
  Perplexity:["#c6efe9","#0c4944","P","perplexity-color"],DeepSeek:["#d3daff","#25349e","D","deepseek-color"],Moonshot:["#2a2a33","#e8e8f0","K","kimi-color"],Alibaba:["#e3d8ff","#47289c","Q","qwen-color"],
  Meta:["#d2e6ff","#0a4ba3","L","meta-color"],Mistral:["#ffdfc4","#873a00","M","mistral-color"]};
const LOGO_OVERRIDE={}; // a model can have its own logo file
/* Full model names and OpenRouter release dates. The live server sends these itself; this list is the fallback. */
const releases={"openai/gpt-6.3-astra":{"name":"GPT-6.3 Astra","time":1796996550},"anthropic/claude-sonnet-5.5":{"name":"Claude Sonnet 5.5","time":1790618686},"anthropic/claude-opus-5.5":{"name":"Claude Opus 5.5","time":1790094732},"google/gemini-4-neon":{"name":"Gemini 4 Neon","time":1795006977},"x-ai/grok-4.7":{"name":"Grok 4.7","time":1790007541},"perplexity/sonar-pro":{"name":"Sonar Pro","time":1741312423},"deepseek/deepseek-v4.1-flash-1214":{"name":"DeepSeek V4.1 Flash 1214","time":1797250980},"moonshotai/kimi-k3.1-pro":{"name":"Kimi K3.1 Pro","time":1792778188},"qwen/qwen4-max":{"name":"Qwen4 Max","time":1794795526},"google/gemini-3.8-flash":{"name":"Gemini 3.8 Flash","time":1788362056},"meta-llama/llama-4-maverick":{"name":"Llama 4 Maverick","time":1743881822},"mistralai/mistral-large-4-0":{"name":"Mistral Large 4","time":1791294122},"google/gemini-nano-banana-3":{"name":"Nano Banana 3","time":1796749366}};
function decorate(models){
  return models.map(m=>{const r=releases[m.id]||{};return {...m,name:m.label||r.name||m.name,time:m.time||r.time||0}});
}
function sortModels(items){
  const order=$("order").value;
  items.sort((a,b)=>order==="az"?a.name.localeCompare(b.name):!a.time||!b.time?b.time-a.time:order==="old"?a.time-b.time:b.time-a.time);
}
function dateLabel(m){
  if(!m.time)return "—";
  const date=new Date(m.time*1000).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
  return (m.time===Math.max(...MODELS.map(x=>x.time))?'<strong>Latest</strong>':'')+date;
}
let MODELS=decorate([
  {key:"gpt",id:"openai/gpt-6.3-astra",name:"ChatGPT",brand:"OpenAI",desc:"The all-rounder most people know",tasks:["write","code","reason"],level:4},
  {key:"claude",id:"anthropic/claude-sonnet-5.5",name:"Claude Sonnet",brand:"Anthropic",desc:"Best for writing and everyday coding",tasks:["write","code"],level:3},
  {key:"claude-opus",id:"anthropic/claude-opus-5.5",name:"Claude Opus",brand:"Anthropic",desc:"Deepest thinking for the hardest problems",tasks:["code","reason"],level:4},
  {key:"gemini",id:"google/gemini-4-neon",name:"Gemini",brand:"Google",desc:"Huge memory, great with long documents",tasks:["research","reason"],level:4},
  {key:"grok",id:"x-ai/grok-4.7",name:"Grok",brand:"xAI",desc:"Current events, sharp and less filtered",tasks:["research","write"],level:3},
  {key:"sonar",id:"perplexity/sonar-pro",name:"Perplexity",brand:"Perplexity",desc:"Searches the web and cites its sources",tasks:["research"],level:3},
  {key:"deepseek",id:"deepseek/deepseek-v4.1-flash-1214",name:"DeepSeek",brand:"DeepSeek",desc:"Strong reasoning at a tiny price",tasks:["code","reason","fast"],level:1},
  {key:"kimi",id:"moonshotai/kimi-k3.1-pro",name:"Kimi",brand:"Moonshot",desc:"Long, agent-style coding tasks",tasks:["code","reason"],level:2},
  {key:"qwen",id:"qwen/qwen4-max",name:"Qwen",brand:"Alibaba",desc:"Top open model for code and maths",tasks:["code"],level:2},
  {key:"gemini-flash",id:"google/gemini-3.8-flash",name:"Gemini Flash",brand:"Google",desc:"Instant answers for quick questions",tasks:["fast"],level:2},
  {key:"llama",id:"meta-llama/llama-4-maverick",name:"Llama",brand:"Meta",desc:"Open-source, fast and light",tasks:["fast"],level:1},
  {key:"mistral",id:"mistralai/mistral-large-4-0",name:"Mistral Large",brand:"Mistral",desc:"Natural in many languages",tasks:["write"],level:1},
  {key:"image",id:"google/gemini-nano-banana-3",name:"Nano Banana",brand:"Google",desc:"Creates and edits images from text",tasks:["image"],image:true,level:3},
]);
const TASKS=[["all","All models"],["write","Writing"],["code","Coding"],["research","Research"],["reason","Reasoning"],["fast","Fast & cheap"],["image","Images"]];
const CHIPS=[
  ["write","Write","claude","Draft a launch thread for my project…","M4 20h4L19 9l-4-4L4 16v4z"],
  ["code","Code","claude","Paste code or describe what to build…","M8 8l-5 4 5 4M16 8l5 4-5 4"],
  ["research","Research","sonar","What do you want researched, with sources?","M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5"],
  ["reason","Think hard","claude-opus","Give me a hard problem to reason through…","M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2"],
  ["image","Create image","image","Describe the image you want…","M4 5h16v14H4zM4 15l4-4 5 5M14 13l2-2 4 4"],
  ["fast","Quick answer","gemini-flash","Ask a quick question…","M13 3L5 14h6l-1 7 8-11h-6z"],
];
let POOL=30000,poolUsd=300,dripPct=0.1,intervalMin=10,minimum=500000,unitUsd=0.001;
const DEMO_ELIGIBLE=620e6;
const SAMPLE_BOARD=[["7xKp…9fQa",41.2e6],["Gm3t…Lw2e",28.9e6],["9QbV…r7Cd",19.4e6],["F2aa…x1Mz",12.7e6],["Dw8n…kP4s",8.1e6],["4hTe…Ue6j",5.6e6],["Bq1Z…oY0v",3.3e6],["Rk5c…3nHf",1.2e6]];

const $=i=>document.getElementById(i);
const fmt=(n,d=0)=>Number(n).toLocaleString("en-US",{maximumFractionDigits:d,minimumFractionDigits:d});
const short=n=>n>=1e6?(n/1e6).toFixed(n>=1e7?1:2).replace(/\.?0+$/,"")+"M":n>=1e3?Math.round(n/1e3)+"K":fmt(n);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const isHolder=b=>b>=minimum;
const demoRate=b=>isHolder(b)?POOL*b/DEMO_ELIGIBLE*60/intervalMin:0; // credits per hour
const ivlTxt=()=>intervalMin%60===0?(intervalMin===60?"hour":intervalMin/60+" hours"):intervalMin+" minutes";
const pctTxt=x=>!x?"0%":x>=.1?(x*100).toFixed(1)+"%":x>=.001?(x*100).toFixed(2)+"%":(x*100).toFixed(4)+"%";
const usd=x=>"$"+Number(x).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const modelOf=k=>MODELS.find(m=>m.key===k)||MODELS[0];
const tile=(m,cls="tile")=>{const [bg,fg,l,f]=BRAND[m.brand]||["#333","#fff","?",""];const file=LOGO_OVERRIDE[m.key]||f;
  return `<span class="${cls}" style="background:${bg};color:${fg}">${l}${file&&LIVE?`${logoImg(file)}`:""}</span>`};
/* tries name.svg, name.png, then name.svg.svg / name.png.png (Windows sometimes doubles the extension) */
const logoImg=f=>`<img src="logos/${f}.svg" alt="" data-f="${f}" onerror="logoNext(this)">`;
window.logoNext=img=>{const ext=[".png",".svg.svg",".png.png"],i=+(img.dataset.i||0);if(i<ext.length){img.dataset.i=i+1;img.src="logos/"+img.dataset.f+ext[i]}else img.remove()};
const uid=()=>Math.random().toString(36).slice(2,10);
let LIVE=false;

let S={wallet:null,token:null,bal:0,credits:0,rate:0,next:0,demo:false,model:"claude",chats:[],cur:null,task:"all"};
try{const s=JSON.parse(localStorage.getItem("hm3")||"null");if(s)S={...S,...s}}catch(e){}
let busy=false;
const save=()=>{try{localStorage.setItem("hm3",JSON.stringify({...S,chats:S.chats.slice(0,50).map(c=>({...c,msgs:c.msgs.map(({images,...m})=>images?{...m,lost:images.length}:m)}))}))}catch(e){}};
const cur=()=>S.chats.find(c=>c.id===S.cur)||null;

async function api(path,opts={}){
  const r=await fetch(path,{...opts,headers:{"Content-Type":"application/json",...(S.token?{Authorization:"Bearer "+S.token}:{})}});
  let j={};try{j=await r.json()}catch(e){}
  if(!r.ok){const e=new Error(j.error||"Server error "+r.status);e.status=r.status;throw e}
  return j;
}
let tt;function toast(t){const el=$("toast");el.textContent=t;el.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>el.classList.remove("on"),2800)}

/* ---------- markdown ---------- */
function md(src){
  const blocks=[];
  src=String(src||"").replace(/```([\w+-]*)[^\n]*\n?([\s\S]*?)(```|$)/g,(_,l,c)=>{blocks.push([l,c.replace(/\n$/,"")]);return `\n\u0000${blocks.length-1}\u0000\n`});
  const inl=t=>t.replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/(^|[\s(])\*([^*\n]+)\*/g,"$1<i>$2</i>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  let out="",list=null,para=[];
  const flush=()=>{if(para.length){out+=`<p>${inl(para.join("<br>"))}</p>`;para=[]}};
  const endList=()=>{if(list){out+=`</${list}>`;list=null}};
  for(const L of esc(src).split("\n")){
    let m;
    if(m=L.match(/^\u0000(\d+)\u0000$/)){flush();endList();const[l,c]=blocks[+m[1]];out+=`<div class="code"><div class="ch"><span>${esc(l||"code")}</span><button class="cp">Copy</button></div><pre><code>${esc(c)}</code></pre></div>`;continue}
    if(m=L.match(/^(#{1,3})\s+(.*)/)){flush();endList();const h=m[1].length+2;out+=`<h${h}>${inl(m[2])}</h${h}>`;continue}
    if(m=L.match(/^\s*[-*•]\s+(.*)/)){flush();if(list!=="ul"){endList();out+="<ul>";list="ul"}out+=`<li>${inl(m[1])}</li>`;continue}
    if(m=L.match(/^\s*\d+[.)]\s+(.*)/)){flush();if(list!=="ol"){endList();out+="<ol>";list="ol"}out+=`<li>${inl(m[1])}</li>`;continue}
    if(!L.trim()){flush();endList();continue}
    endList();para.push(L);
  }
  flush();endList();return out;
}

/* ---------- rendering ---------- */
function renderChats(){
  if(!S.chats.length){$("chats").innerHTML=`<h6>Chats</h6><div class="empty">Your conversations will show up here.</div>`;return}
  const day=new Date();day.setHours(0,0,0,0);
  const groups=[["Today",c=>c.ts>=day.getTime()],["Earlier",c=>c.ts<day.getTime()]];
  $("chats").innerHTML=groups.map(([g,f])=>{const list=S.chats.filter(f);return list.length?`<h6>${g}</h6>`+list.map(c=>
    `<div class="ci${c.id===S.cur?" on":""}"><button class="o" data-id="${c.id}">${esc(c.title)}</button><button class="del" data-del="${c.id}" aria-label="Delete chat"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`).join(""):""}).join("");
}
function renderHome(){
  $("tasks").innerHTML=CHIPS.filter(c=>MODELS.some(m=>m.key===c[2]||m.tasks.includes(c[0]))).map(c=>`<button data-chip="${c[0]}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="${c[4]}"/></svg>${c[1]}</button>`).join("");
  const row=MODELS.map(m=>`<span>${tile(m)}${esc(m.name)}</span>`).join("");
  $("lineup").innerHTML=row+row;
  const h=new Date().getHours(),part=h<5?"night":h<12?"morning":h<18?"afternoon":"evening";
  $("greet").innerHTML=S.wallet?`Good ${part}, holder.`:`What’s the vibe?`;
  $("lead").textContent=S.wallet?(S.credits>0?`You have ${fmt(S.credits,1)} credits. Pick a model and ask anything.`:`Your wallet is connected. Credits arrive after you've held $VIBE through a full payout window.`)
    :LIVE?"No subscription. Connect a wallet that holds $VIBE and credits drip in every "+ivlTxt()+" from trading fees. Spend them on any model below."
    :"Interactive demo · Wallet, credits and AI replies are simulated.";
}
function renderThread(){
  const c=cur(),has=!!(c&&c.msgs.length);
  $("home").hidden=has;$("thread").hidden=!has;
  $("dock").classList.toggle("idle",!has);
  (has?$("dockSlot"):$("homeSlot")).appendChild($("composer"));
  if(!has){renderHome();return}
  $("thread").innerHTML=c.msgs.map((m,i)=>{
    if(m.r==="u")return `<div class="m u"><div class="bub">${esc(m.t)}</div></div>`;
    const mod=modelOf(m.m);
    const body=m.typing&&!m.t?`<div class="think"><i></i><i></i><i></i></div>`
      :m.err?`<p class="err">${esc(m.t)}</p>`:md(m.t);
    const imgs=m.images?.length?`<div class="imgs">${m.images.map(u=>`<img src="${esc(u)}" alt="Generated image">`).join("")}</div>`
      :m.lost?`<p class="err">Image not kept after reload.</p>`:"";
    const foot=m.typing?"":`<div class="foot">${m.spent!=null?`−${fmt(m.spent,2)} credits`:""}<button data-copy="${i}">Copy</button>${m.err?`<button data-retry="${i}">Retry</button>`:""}</div>`;
    return `<div class="m a"><div class="who">${tile(mod)}${esc(m.name||mod.name)}</div><div class="md">${imgs}${body}</div>${foot}</div>`;
  }).join("");
  $("scroller").scrollTop=1e9;
}
function renderPick(){
  const quick=MODELS.slice().sort((a,b)=>b.time-a.time).slice(0,5);
  $("models").innerHTML='<h6>Recently added</h6>'+quick.map((m,i)=>'<button data-index="'+i+'" aria-pressed="'+(S.model===m.key)+'">'+tile(m)+esc(m.name)+'</button>').join('')+'<button id="browse"><span>⊞</span> All models <small>'+MODELS.length+'</small></button>';
  $("models").onclick=e=>{
    const btn=e.target.closest("button");if(!btn)return;
    $("app").classList.remove("open");
    if(btn.id==="browse"){requestAnimationFrame(()=>$("pickBtn").click());return}
    S.model=quick[Number(btn.dataset.index)].key;save();renderPick();closePops();ta.placeholder="Ask anything…";ta.focus();
  };
  const m=modelOf(S.model);
  $("pickTile").outerHTML=tile(m,"tile").replace('class="tile"','class="tile" id="pickTile"');
  $("pickName").textContent=m.name;
  $("est").hidden=true;
}
function renderPicker(){
  $("ptabs").innerHTML=TASKS.filter(t=>t[0]==="all"||MODELS.some(m=>m.tasks.includes(t[0]))).map(t=>`<button data-task="${t[0]}" class="${S.task===t[0]?"on":""}">${t[1]}</button>`).join("");
  const q=$("psearch").value.trim().toLowerCase();
  const list=MODELS.filter(m=>(S.task==="all"||m.tasks.includes(S.task))&&(!q||(m.name+m.brand+m.desc).toLowerCase().includes(q)));
  sortModels(list);
  $("plist").innerHTML=list.map(m=>`<button class="mi${m.key===S.model?" on":""}" data-model="${m.key}">${tile(m)}<span><b>${esc(m.name)}${m.image?'<span class="tag">Images</span>':""}${m.key==="sonar"?'<span class="tag">Web</span>':""}</b><small>${esc(m.brand)} · ${esc(m.desc)}</small></span><span class="added">${dateLabel(m)}</span></button>`).join("")
    ||`<div class="empty">No model matches.</div>`;
}
function ring(pct){const r=26,c=2*Math.PI*r;return `<svg class="ring" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="6"/><circle cx="32" cy="32" r="${r}" fill="none" stroke="url(#lg)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-pct/100)}" transform="rotate(-90 32 32)"/></svg>`}
const mins=t=>Math.max(0,Math.ceil((t-Date.now())/60e3));
function renderWallet(){
  const ok=isHolder(S.bal);
  const pct=S.wallet?(ok?100:Math.min(100,S.bal/minimum*100)):0;
  $("credNum").textContent=fmt(S.credits,S.credits<100?2:0);
  $("credRate").textContent=S.wallet&&S.rate?`+${fmt(S.rate,1)}/h`:"";
  const wb=$("walletBtn");
  if(S.wallet){
    wb.classList.add("on");
    const h=[...S.wallet].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7);
    wb.innerHTML=`<span class="av" style="background:conic-gradient(from ${h%360}deg,hsl(${h%360} 80% 72%),hsl(${(h>>8)%360} 70% 60%),hsl(${h%360} 80% 72%))"></span>${esc(S.wallet.slice(0,4)+"…"+S.wallet.slice(-4))}`;
  }else{wb.classList.remove("on");wb.innerHTML=LIVE?`Connect<span class="lng">&nbsp;wallet</span>`:`Try demo`}
  $("perk").innerHTML=S.wallet
    ?`<div class="r">${ring(pct).replace('width="64" height="64"','width="44" height="44"')}<div><small>${ok?(S.share?pctTxt(S.share)+" of each drip":"Holder"):"Below minimum"}</small><strong>${fmt(S.credits,1)}</strong></div></div>`
    :`<div class="r"><svg width="44" height="44" viewBox="0 0 32 32"><path d="M16 2c6 8 10 12.6 10 17.4a10 10 0 0 1-20 0C6 14.6 10 10 16 2z" fill="url(#lg)" opacity=".9"/></svg><div><small>Holder perks</small><span style="font-size:14px">Connect to start earning</span></div></div>`;
  const nextLine=LIVE?(S.rate>0?`in ${mins(S.next)} min`:"after a full window held"):"every "+ivlTxt();
  $("drip").innerHTML=`<div class="dh">${ring(pct)}<div><small>Your AI credits</small><strong>${fmt(S.credits,2)}</strong><i>${S.rate?`+${fmt(S.rate,1)} per hour`:" "}</i></div></div>
    <div class="drow"><span>Holding</span><span>${short(S.bal)} $VIBE</span></div>
    <div class="drow"><span>Your share</span><span>${S.wallet?(ok?pctTxt(S.share):"below "+short(minimum)):"—"}</span></div>
    <div class="drow"><span>Fee pool</span><span>${usd(poolUsd)}</span></div>
    <div class="drow"><span>Next drip</span><span>${fmt(POOL)} credits / ${intervalMin} min</span></div>
    <div class="drow"><span>Next payout</span><span>${S.wallet?nextLine:"—"}</span></div>
    <div class="dbtns"><button id="dHow">How it works</button>${S.wallet?`<button id="dOut">Disconnect</button>`:`<button id="dIn">Connect</button>`}</div>`;
  $("dHow").onclick=()=>{closePops();location.hash="how-it-works"};
  ($("dOut")||{}).onclick=()=>{closePops();disconnect()};
  ($("dIn")||{}).onclick=()=>{closePops();openM("mConnect")};
  upSend();
}
function renderTiers(){
  const pc=(dripPct*100).toLocaleString("en-US",{maximumFractionDigits:2})+"%";
  $("poolTxt").textContent=pc;
  document.querySelectorAll(".ivl").forEach(e=>e.textContent=ivlTxt());
  document.querySelectorAll(".ivlw").forEach(e=>e.textContent=intervalMin===60?"hourly":intervalMin%60===0?intervalMin/60+"-hour":intervalMin+"-minute");
  $("ivlStat").textContent=intervalMin%60===0?intervalMin/60+" h":intervalMin+" min";
  const exPool=300,exDrip=exPool*dripPct,exCred=exDrip/unitUsd;
  $("mathEx").innerHTML=`<b>Example</b> The pool holds ${usd(exPool)}, so this payout releases ${usd(exDrip)} (${pc}), or ${fmt(exCred)} credits. Eligible holders own 50,000,000 $VIBE in total. You hold 1,000,000, which is 2%, so you get ${fmt(exCred*.02)} credits. At the next payout the pool holds ${usd(exPool-exDrip)} and releases ${usd((exPool-exDrip)*dripPct)}.`;
  $("mathHead").textContent=`Credits from a ${fmt(exCred)}-credit payout`;
  $("mathRows").innerHTML=[.005,.02,.1].map(x=>`<tr><td>${pctTxt(x)}</td><td>${fmt(exCred*x)}</td></tr>`).join("");
  $("poolUsdTxt").textContent=usd(poolUsd);
  $("dripPctTxt").textContent=$("dripPctTxt2").textContent=(dripPct*100).toLocaleString("en-US",{maximumFractionDigits:2})+"%";
  $("minGuide").textContent=minimum.toLocaleString("en-US");
  $("unit").textContent=unitUsd.toLocaleString("en-US",{style:"currency",currency:"USD",minimumFractionDigits:3,maximumFractionDigits:6});
  $("previewNote").hidden=LIVE;
  $("wMin").textContent=minimum.toLocaleString("en-US");
  $("wPool").textContent=(dripPct*100).toLocaleString("en-US",{maximumFractionDigits:2})+"%";
  $("wCount").textContent=MODELS.length;
  $("wCaption").innerHTML=LIVE?"VIBE &nbsp; / &nbsp; LIVE ON SOLANA":"VIBE &nbsp; / &nbsp; INTERACTIVE DEMO";
  $("wTry").textContent=LIVE?"Open chat":"Try the demo";
  $("wDirNote").textContent=LIVE?"Pick a model and start chatting. Every model draws from the same credits.":"Wallet balances, credits and replies are simulated in this demo.";
  $("cTitle").textContent=LIVE?"Connect your wallet":"Try Vibe";
  $("cText").textContent=LIVE?"We read your $VIBE balance and you sign one message to prove the wallet is yours.":"Demo only. Wallet, credits and AI replies are simulated. No signature required.";
}
function routeGuide(){
  const reading=location.hash==="#how-it-works";
  closePops();
  $("guide").hidden=!reading;
  $("guide").parentElement.classList.toggle("reading",reading);
  for(const btn of [$("howBtn"),$("chatTab")]){
    if((btn.id==="howBtn")===reading)btn.setAttribute("aria-current","page");else btn.removeAttribute("aria-current");
  }
  if(reading)$("guide").scrollTop=0;
  document.title=reading?"How it works · Vibe":"Vibe";
}
function showChat(){
  if(location.hash==="#how-it-works"){location.hash="chat";routeGuide()}
}
$("chatTab").onclick=$("backChat").onclick=showChat;
$("models").addEventListener("click",showChat,true);
$("chats").addEventListener("click",showChat,true);
addEventListener("hashchange",routeGuide);
queueMicrotask(routeGuide);
function landing(){
  const home=!["#chat","#how-it-works"].includes(location.hash);
  $("welcome").hidden=!home;$("app").hidden=home;
  if(home){
    document.title="Vibe · One balance for AI";
    $("directory").innerHTML=MODELS.map((m,i)=>'<button data-i="'+i+'">'+tile(m)+esc(m.name)+'<small>'+esc(m.brand)+'</small></button>').join("");
    $("welcome").scrollTop=location.hash==="#models-list"?$("models-list").offsetTop:0;
  }
}
$("directory").onclick=e=>{const b=e.target.closest("button");if(!b)return;S.model=MODELS[+b.dataset.i].key;save();renderPick();location.hash="chat"};
addEventListener("hashchange",landing);
queueMicrotask(landing);

function renderAll(){renderChats();renderPick();renderWallet();renderThread()}

/* ---------- popovers & modals ---------- */
function openPop(id,anchor){
  closePops();const p=$(id),r=anchor.getBoundingClientRect();p.hidden=false;
  const w=p.offsetWidth,h=p.offsetHeight;
  let left=Math.min(Math.max(12,r.left),innerWidth-w-12);
  if(id==="drip")left=Math.max(12,r.right-w);
  let top=r.bottom+8;if(top+h>innerHeight-12)top=Math.max(12,r.top-h-8);
  p.style.left=left+"px";p.style.top=top+"px";
}
const closePops=()=>document.querySelectorAll(".pop").forEach(p=>p.hidden=true);
document.addEventListener("mousedown",e=>{if(!e.target.closest(".pop,#pickBtn,#credPill"))closePops()});
const openM=id=>{closePops();if(id==="mConnect")resetConnect();if(id==="mBoard")renderBoard();$(id).hidden=false;$("app").classList.remove("open")};
document.querySelectorAll(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m||e.target.closest("[data-close]"))m.hidden=true}));
addEventListener("keydown",e=>{
  if(e.key==="Escape"){closePops();document.querySelectorAll(".modal").forEach(m=>m.hidden=true)}
  if(!$("welcome").hidden)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();newChat()}
});
async function renderBoard(){
  let rows;
  if(LIVE){
    $("lbNote").hidden=true;$("lbBody").innerHTML=`<tr><td colspan="4">Loading…</td></tr>`;
    try{rows=(await api("/api/top")).map(r=>[r.wallet,r.balance,0,r.perDay])}catch(e){$("lbBody").innerHTML=`<tr><td colspan="4">${esc(e.message)}</td></tr>`;return}
    if(!rows.length){$("lbBody").innerHTML=`<tr><td colspan="4">No holders yet. The first payout runs within a few minutes.</td></tr>`;return}
  }else{
    rows=SAMPLE_BOARD.map(r=>[r[0],r[1],0,demoRate(r[1])*24]);
    if(S.wallet)rows.push([S.wallet.slice(0,4)+"…"+S.wallet.slice(-4),S.bal,1,demoRate(S.bal)*24]);
    rows.sort((a,b)=>b[1]-a[1]);
  }
  $("lbBody").innerHTML=rows.map((r,i)=>`<tr class="${r[2]?"me":""}"><td>${i+1}</td><td>${esc(r[0])}</td><td>${short(r[1])}</td><td>${fmt(r[3])}</td></tr>`).join("");
}

/* ---------- wallet ---------- */
const WALLETS=[
  {n:"Phantom",f:"phantom",c:"linear-gradient(135deg,#ab9ff2,#7b6be0)",get:()=>window.phantom?.solana||(window.solana?.isPhantom&&window.solana),open:()=>`https://phantom.app/ul/browse/${encodeURIComponent(location.href)}?ref=${encodeURIComponent(location.origin)}`},
  {n:"Solflare",f:"solflare",c:"linear-gradient(135deg,#ffc35a,#fc7227)",get:()=>window.solflare,open:()=>`https://solflare.com/ul/v1/browse/${encodeURIComponent(location.href)}?ref=${encodeURIComponent(location.origin)}`},
  {n:"Backpack",f:"backpack",c:"linear-gradient(135deg,#ff6b6b,#e33e3f)",get:()=>window.backpack,open:()=>"https://backpack.app/download"},
];
/* Wallet logos: put phantom / solflare / backpack (.svg or .png) in public/logos/ */
const wIcon=w=>`<i style="background:${w.c}">${logoImg(w.f)}</i>`;
function resetConnect(){
  $("wl").hidden=false;$("steps").hidden=true;$("wnote").hidden=true;
  if(!LIVE){$("wl").innerHTML='<button data-w="demo">Try the demo wallet</button>';return}
  $("wl").innerHTML=WALLETS.map((w,i)=>w.get()||!LIVE
    ?`<button data-w="${i}">${wIcon(w)}${w.n}<small>${w.get()?"Detected":LIVE?"":"Not installed"}</small></button>`
    :`<a href="${esc(w.open())}">${wIcon(w)}${w.n}<small>Open in app</small></a>`).join("")
   +(LIVE?"":`<button data-w="demo"><i style="background:linear-gradient(135deg,#a3b8ff,#6af2c8)"></i>Try the demo wallet<small>No extension needed</small></button>`);
}
const STEPS=["Connect wallet","Sign ownership message","Read $VIBE balance","Load your credits"];
const step=n=>$("steps").innerHTML=STEPS.map((s,i)=>`<li class="${i<n?"ok":i===n?"run":""}"><span>${i<n?"✓":""}</span>${s}</li>`).join("");
const b64=u8=>{let s="";u8.forEach(x=>s+=String.fromCharCode(x));return btoa(s)};
async function refreshMe(){
  if(!LIVE||!S.token)return;
  try{const me=await api("/api/me");Object.assign(S,{wallet:me.wallet,bal:me.balance,credits:me.credits,rate:me.ratePerHour,share:me.share||0,next:me.nextSnapshot});save();renderWallet();if($("thread").hidden)renderHome()}
  catch(e){if(e.status===401){Object.assign(S,{token:null,wallet:null});save();renderWallet()}}
}
$("wl").addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;
  $("wl").hidden=true;$("steps").hidden=false;$("wnote").hidden=true;
  if(b.dataset.w==="demo"||!LIVE){
    for(let i=0;i<4;i++){step(i);await wait(420)}step(4);
    const bal=6.8e6;Object.assign(S,{wallet:"HoLd7q2mXv9NdemoWALLET8rT3kP4sYe",token:null,bal,demo:true,rate:demoRate(bal),share:bal/DEMO_ELIGIBLE,credits:250,next:Date.now()+36e5});
    save();renderWallet();renderThread();await wait(600);$("mConnect").hidden=true;toast("Demo wallet connected");return;
  }
  try{
    const p=WALLETS[+b.dataset.w].get();
    step(0);const res=await p.connect();const addr=(res?.publicKey||p.publicKey).toString();
    step(1);const {message}=await api("/api/nonce?wallet="+encodeURIComponent(addr));
    const signed=await p.signMessage(new TextEncoder().encode(message),"utf8");
    step(2);const {token}=await api("/api/verify",{method:"POST",body:JSON.stringify({wallet:addr,signature:b64(new Uint8Array(signed.signature||signed))})});
    S.token=token;S.demo=false;step(3);await refreshMe();step(4);
    await wait(500);$("mConnect").hidden=true;renderThread();toast("Wallet verified");
  }catch(err){
    $("wnote").hidden=false;$("steps").hidden=true;$("wl").hidden=false;
    $("wnote").textContent=(err.code===4001||/reject|cancel/i.test(err.message||""))?"You cancelled in the wallet. Nothing happened.":(err.message||"Couldn't connect");
  }
});
function disconnect(){Object.assign(S,{wallet:null,token:null,bal:0,credits:0,rate:0,demo:false});save();renderWallet();renderThread();WALLETS.forEach(w=>{try{w.get()?.disconnect?.()}catch(e){}})}

/* ---------- chat ---------- */
const ta=$("prompt");
function upSend(){$("send").disabled=!(ta.value.trim()&&!busy)}
ta.addEventListener("input",()=>{ta.style.height="auto";ta.style.height=Math.min(ta.scrollHeight,240)+"px";upSend()});
ta.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!$("send").disabled)send()}});
$("send").onclick=()=>send();
function newChat(){showChat();S.cur=null;save();renderChats();renderThread();ta.focus();$("app").classList.remove("open")}

function demoReply(t,m){
  if(m.image)return `Here's a first take on **${t.slice(0,60)}**. Ask me to change the colours, style or framing.`;
  return `*Demo reply: on the live site this answer comes from ${m.name}.*\n\nHere's how I'd approach **"${t.slice(0,80)}"**:\n\n1. Pin down the single result you want.\n2. Do the smallest version of it today.\n3. Look at what happened and adjust.\n\n\`\`\`js\n// a tiny example\nconst next = goals.filter(g => g.doable).slice(0, 1);\n\`\`\`\n\nTell me more about your situation and I'll get specific.`;
}
function demoImage(seed){
  const c=document.createElement("canvas");c.width=c.height=512;const x=c.getContext("2d");
  const h=[...seed].reduce((a,ch)=>a*31+ch.charCodeAt(0)>>>0,9)%360;
  const g=x.createLinearGradient(0,0,512,512);g.addColorStop(0,`hsl(${h} 70% 22%)`);g.addColorStop(1,`hsl(${(h+80)%360} 70% 55%)`);
  x.fillStyle=g;x.fillRect(0,0,512,512);
  for(let i=0;i<5;i++){x.beginPath();x.arc(100+i*80,260+Math.sin(i+h)*90,40+i*12,0,7);x.fillStyle=`hsla(${(h+i*40)%360},80%,75%,.35)`;x.fill()}
  return c.toDataURL("image/png");
}
async function send(retryIdx){
  let c=cur();
  if(!S.wallet){openM("mConnect");return}
  let t;
  if(retryIdx!=null){c.msgs.splice(retryIdx,1);t=c.msgs[c.msgs.length-1].t}
  else{
    t=ta.value.trim();if(!t)return;
    if(!c){c={id:uid(),title:t.slice(0,48),ts:Date.now(),msgs:[]};S.chats.unshift(c);S.cur=c.id}
    c.msgs.push({r:"u",t});c.ts=Date.now();ta.value="";ta.style.height="auto";
  }
  const m=modelOf(S.model);
  const a={r:"a",t:"",m:m.key,name:m.name,typing:true};c.msgs.push(a);
  busy=true;upSend();renderChats();renderThread();
  let reply="",images=[],spent=null,err=false;
  if(LIVE){
    try{
      const history=c.msgs.filter(x=>!x.typing&&!x.err).map(x=>({role:x.r==="u"?"user":"assistant",content:x.t}));
      const j=await api("/api/chat",{method:"POST",body:JSON.stringify({model:m.key,messages:history})});
      reply=j.reply||"";images=j.images||[];spent=j.spent;S.credits=j.credits;
    }catch(e){reply=e.message;err=true;if(e.status===401){S.token=null;S.wallet=null}}
  }else{
    await wait(700);reply=demoReply(t,m);if(m.image)images=[demoImage(t)];
    spent=(t.length+reply.length)/4*0.002*(m.level||1)+(m.image?40:0);
    if(spent>S.credits){reply="Not enough credits for this one. Pick a cheaper model or wait for the next drip.";err=true;spent=null}else S.credits-=spent;
  }
  a.images=images;
  if(!err&&reply){const step=Math.max(4,Math.ceil(reply.length/90));for(let i=step;i<reply.length;i+=step){a.t=reply.slice(0,i);renderThread();await wait(14)}}
  Object.assign(a,{t:reply,typing:false,spent,err});
  busy=false;save();renderThread();renderWallet();upSend();
}
$("thread").addEventListener("click",async e=>{
  const cp=e.target.closest(".cp"),cy=e.target.closest("[data-copy]"),rt=e.target.closest("[data-retry]");
  let text=null;
  if(cp)text=cp.closest(".code").querySelector("code").textContent;
  if(cy)text=cur().msgs[+cy.dataset.copy].t;
  if(text!=null){try{await navigator.clipboard.writeText(text);toast("Copied")}catch(_){toast("Copy isn't allowed here")}}
  if(rt&&!busy)send(+rt.dataset.retry);
});

/* ---------- wiring ---------- */
$("pickBtn").onclick=e=>{if(!$("picker").hidden){closePops();return}renderPicker();openPop("picker",$("pickBtn"));$("psearch").focus({preventScroll:true})};
$("credPill").onclick=()=>{if(!$("drip").hidden){closePops();return}renderWallet();openPop("drip",$("credPill"))};
$("walletBtn").onclick=()=>S.wallet?(renderWallet(),openPop("drip",$("walletBtn"))):openM("mConnect");
$("perk").onclick=()=>S.wallet?(renderWallet(),openPop("drip",$("perk"))):openM("mConnect");
$("order").onchange=renderPicker;$("psearch").oninput=renderPicker;
$("ptabs").onclick=e=>{const b=e.target.closest("[data-task]");if(b){S.task=b.dataset.task;renderPicker()}};
$("plist").onclick=e=>{const b=e.target.closest("[data-model]");if(b){S.model=b.dataset.model;save();renderPick();closePops();ta.focus()}};
$("tasks").onclick=e=>{
  const b=e.target.closest("[data-chip]");if(!b)return;
  const c=CHIPS.find(x=>x[0]===b.dataset.chip);
  const m=MODELS.find(x=>x.key===c[2])||MODELS.find(x=>x.tasks.includes(c[0]));
  if(m){S.model=m.key;save();renderPick()}
  ta.placeholder=c[3];ta.focus();
};
$("chats").onclick=e=>{
  const d=e.target.closest("[data-del]"),o=e.target.closest("[data-id]");
  if(d){S.chats=S.chats.filter(c=>c.id!==d.dataset.del);if(S.cur===d.dataset.del)S.cur=null;save();renderChats();renderThread();return}
  if(o){S.cur=o.dataset.id;save();renderChats();renderThread();$("app").classList.remove("open")}
};
$("newChat").onclick=newChat;
$("howBtn").onclick=()=>location.hash="how-it-works";
$("boardBtn").onclick=()=>openM("mBoard");
const mob=()=>matchMedia("(max-width:860px)").matches;
$("collapse").onclick=()=>$("app").classList.add("collapsed");
$("expand").onclick=()=>mob()?$("app").classList.toggle("open"):$("app").classList.remove("collapsed");
$("app").addEventListener("click",e=>{if(mob()&&$("app").classList.contains("open")&&!e.target.closest("aside,#expand"))$("app").classList.remove("open")});

/* ---------- ticking ---------- */
let last=Date.now();
setInterval(()=>{
  const now=Date.now(),dt=(now-last)/36e5;last=now;
  if(!LIVE&&S.wallet&&S.rate){S.credits+=S.rate*dt;$("credNum").textContent=fmt(S.credits,S.credits<100?2:0)}
  if(LIVE&&S.wallet&&S.next&&now>S.next+30e3){S.next=now+60e3;refreshMe()}
},1000);
setInterval(()=>{if(LIVE)refreshMe();else save()},60e3);

/* ---------- boot ---------- */
S.chats.forEach(c=>c.msgs=c.msgs.filter(m=>!m.typing));
renderTiers();renderAll();
(async()=>{
  try{
    const r=await fetch("/api/config");if(!r.ok)throw 0;
    const cfg=await r.json();if(!cfg.live)throw 0;
    LIVE=true;POOL=cfg.poolPerHour||0;poolUsd=cfg.poolUsd||0;dripPct=cfg.dripPct||dripPct;intervalMin=cfg.intervalMin||intervalMin;minimum=cfg.minHold||minimum;unitUsd=cfg.creditUsd||unitUsd;
    if(cfg.models?.length)MODELS=decorate(cfg.models);
    if(!MODELS.some(m=>m.key===S.model))S.model=MODELS[0].key;
    if(S.demo)Object.assign(S,{wallet:null,token:null,bal:0,credits:0,rate:0,demo:false});
    renderTiers();renderAll();landing();refreshMe();
  }catch(e){LIVE=false}
})();
}
