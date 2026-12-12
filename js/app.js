// 画面・出題・採点・成績の保存（成績は端末の localStorage だけに置く）

// ---------- 保存 ----------
const KEY="gkentei_v1";
let S={};
try{const r=localStorage.getItem(KEY);if(r)S=JSON.parse(r)||{};}catch(e){}
// st: 知識・用語の問題ごと [正解数, 解答数]（キーは問題の id）／dr: 分野ごとの計算／gp: 計算パターンごと／tp: 項目ごと
// mk: チェックした問題（知識・用語は "q"+id、計算は問題そのものを保存）／gl: 計算パターンごとの直近の正誤（1/0）
// srs: 知識・用語の復習 [段階, 次に出す日]／log: 直近の解答 [分野, 正誤]／mock: 模試の記録／cur: 途中の模試
function initS(){["st","dr","gp","tp","srs","gl","mk"].forEach(k=>S[k]=S[k]||{});["log","mock"].forEach(k=>S[k]=S[k]||[]);}
initS();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
const today=()=>{const d=new Date();return Math.floor((d.getTime()-d.getTimezoneOffset()*60000)/864e5);};
// 記録をブラウザーに消されにくくする（対応しているブラウザーだけ。断られても今までどおり動く）
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}

const $=id=>document.getElementById(id);
const pc=(a,b)=>b?Math.round(a/b*100)+"%":"—";
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const PASS=70; // 合格の目安（％）。合格基準は公表されていないので、一般に言われる7割を目安にする
const MOCKS={full:{n:145,min:100,name:"本番形式"},mini:{n:50,min:35,name:"ミニ模試"}};
const NK=Q.filter(q=>!q.w).length,NW=Q.filter(q=>q.w).length;

// 復習の間隔（日）：正解するたびに段階が上がり、間違えると今日に戻る
const IV=[0,1,3,7,14,30];
function record(q,ok){
  const inc=(o,k)=>{const v=o[k]||[0,0];v[1]++;if(ok)v[0]++;o[k]=v;};
  inc(S.tp,q.t);
  if(q.gen){inc(S.dr,q.f);inc(S.gp,q.k);S.gl[q.k]=ok?1:0;}
  else{
    const first=!S.st[q.id];inc(S.st,q.id);
    const s=S.srs[q.id]||[0,0];s[0]=ok?Math.min(first?2:s[0]+1,5):0;s[1]=today()+IV[s[0]];S.srs[q.id]=s;
  }
  S.log.push([q.f,ok?1:0]);if(S.log.length>1500)S.log.splice(0,S.log.length-1500);
}
const dueList=()=>Q.filter(q=>S.srs[q.id]&&S.srs[q.id][1]<=today());
// 未回答・間違えた問題（直近の解答が不正解）を、全体・分野・項目で絞って数える
function lists(o){
  o=o||{};const inK=q=>o.tid?q.t===o.tid:o.fid?q.f===o.fid:true,inG=g=>o.tid?g.t===o.tid:o.fid?TOPIC[g.t].f===o.fid:true;
  const K=Q.filter(inK),G=GENS.filter(inG);
  const gWrong=g=>S.gl[g.k]!==undefined?S.gl[g.k]===0:!!(S.gp[g.k]&&S.gp[g.k][0]<S.gp[g.k][1]);
  return {unK:K.filter(q=>!S.st[q.id]),unG:G.filter(g=>!S.gp[g.k]),wrK:K.filter(q=>S.srs[q.id]&&S.srs[q.id][0]===0),wrG:G.filter(gWrong)};
}
const cntUn=L=>L.unK.length+L.unG.length,cntWr=L=>L.wrK.length+L.wrG.length;
const kind=q=>q.gen?"計算":q.w?"用語":"知識";

// ---------- チェック（復習したい問題に印を付ける） ----------
// 計算問題は数値ごと保存するので、同じ問題をもう一度解ける
const markKey=q=>q.gen?q.uid:"q"+q.id;
const isMarked=q=>!!(markKey(q)&&S.mk[markKey(q)]);
function toggleMark(q){
  if(isMarked(q))delete S.mk[markKey(q)];
  else if(q.gen){q.uid=q.uid||"g"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);S.mk[q.uid]={q:q.q,c:q.c,a:q.a,e:q.e,f:q.f,t:q.t,k:q.k,gen:true,uid:q.uid,d:Date.now()};}
  else S.mk["q"+q.id]=Date.now();
  save();return isMarked(q);
}
function markedList(o){
  o=o||{};const inS=q=>o.tid?q.t===o.tid:o.fid?q.f===o.fid:true;
  return Object.entries(S.mk).map(([k,v])=>k[0]==="q"?QID[k.slice(1)]:Object.assign({},v)).filter(q=>q&&TOPIC[q.t]&&inS(q));
}
const markBtn=(on,js)=>`<button class="mark ${on?"on":""}" onclick="${js}">${on?"★ チェック済み":"☆ チェック"}</button>`;
function markCur(b){const on=toggleMark(set[idx]);b.outerHTML=markBtn(on,"markCur(this)");}
function filterBtns(o,cls){
  const L=lists(o),a=JSON.stringify(o).replace(/"/g,"'"),u=cntUn(L),w=cntWr(L),m=markedList(o).length;
  return `<button class="${cls}" onclick="start(Object.assign(${a},{mode:'un'}))" ${u?"":"disabled"}>未回答<b>${u}</b></button>
  <button class="${cls}" onclick="start(Object.assign(${a},{mode:'wrong'}))" ${w?"":"disabled"}>間違い<b>${w}</b></button>
  <button class="${cls}" onclick="start(Object.assign(${a},{mode:'mark'}))" ${m?"":"disabled"}>★チェック<b>${m}</b></button>`;
}

// 推定得点率：分野ごとの直近の正答率を、本番形式の模試の配分（FIELDS の m）で重み付け
const NEED=8;
function estimate(){
  let need=0,tot=0;const W=sum(FIELDS.map(f=>f.m));
  for(const f of FIELDS){const L=S.log.filter(x=>x[0]===f.id).slice(-40);if(L.length<NEED){need+=NEED-L.length;continue;}tot+=f.m*sum(L.map(x=>x[1]))/L.length;}
  return need?{need}:{score:Math.round(tot/W*100)};
}
function coverage(){const a=Q.filter(q=>S.st[q.id]).length+GENS.filter(g=>S.gp[g.k]).length;return {a,n:Q.length+GENS.length};}
function topicInfo(t){
  const kq=Q.filter(q=>q.t===t.id),kg=GENS.filter(g=>g.t===t.id),seen=kq.filter(q=>S.st[q.id]).length+kg.filter(g=>S.gp[g.k]).length,all=kq.length+kg.length,st=S.tp[t.id]||[0,0];
  const acc=st[1]?st[0]/st[1]:0;
  const status=!st[1]?["未着手","s0"]:acc<0.7?["要復習","s1"]:seen<all?["途中","s2"]:["仕上がり","s3"];
  return {nk:kq.filter(q=>!q.w).length,nw:kq.filter(q=>q.w).length,kg:kg.length,seen,all,st,acc,status};
}
const cntTxt=i=>[`知識${i.nk}`,i.nw?`用語${i.nw}`:"",i.kg?`計算${i.kg}`:""].filter(Boolean).join("・");

// ---------- 学習（ホーム） ----------
function home(){
  const e=estimate(),cv=coverage(),due=dueList().length;
  let h=`<div class="card"><div class="score-row"><div><div class="small">推定得点率</div>
   ${e.score!==undefined?`<div class="big-num ${e.score>=PASS?"ok":"ng"}">${e.score}<small>%</small></div>`:`<div class="big-num muted">—</div><div class="small">あと ${e.need} 問ほど解くと表示</div>`}</div>
   <div><div class="small">合格の目安</div><div class="big-num">${PASS}<small>%</small></div></div>
   <div><div class="small">網羅率</div><div class="big-num">${Math.round(cv.a/cv.n*100)}<small>%</small></div></div></div>
   <div class="bar"><i style="width:${cv.a/cv.n*100}%"></i></div>
   <p class="small" style="margin:0 0 10px">知識 ${NK}問・用語 ${NW}語・計算 ${GENS.length}パターンのうち ${cv.a} を解いた</p>
   <button class="big" onclick="start({mode:'review'})" ${due?"":"disabled"}>今日の復習（${due}問）</button>
   <button class="big sec" onclick="go('mockhome')">模擬試験（145問・100分／ミニ50問）</button></div>
  <div class="card"><p class="small" style="margin:0 0 8px">練習する</p>
   <button class="big" onclick="start({mode:'mix',n:10})">ミックス10問</button>
   <div class="row"><button class="big sec" onclick="start({mode:'k',n:10})">知識10問</button><button class="big sec" onclick="start({mode:'w',n:10})">用語10問</button><button class="big sec" onclick="start({mode:'g',n:10})">計算10問</button></div>
   <button class="big sec" onclick="start({mode:'weak',n:10})">苦手な項目から10問</button>
   <button class="big sec" onclick="start({mode:'speed',n:20})">スピード20問（1問30秒）</button>
   <div class="row">${filterBtns({},"big sec cnt")}</div>
   <p class="small" style="margin:2px 0 0">「間違い」は直近の解答が不正解だった問題で、正解すると外れます（計算は数値を変えて出題）。「★チェック」は問題画面で ☆ を押した問題で、計算も同じ数値のまま出ます。</p></div>
  <p class="small" style="margin:12px 2px 8px">分野別（％は正答率）</p>`;
  FIELDS.forEach(f=>{
    let a=0,b=0;Q.filter(q=>q.f===f.id).forEach(q=>{const s=S.st[q.id];if(s){a+=s[0];b+=s[1];}});
    const d=S.dr[f.id]||[0,0],nk=Q.filter(q=>q.f===f.id).length,ng=GENS.filter(g=>TOPIC[g.t].f===f.id).length;
    h+=`<div class="fbox"><div class="fname">${f.name}<small>${f.sub}</small></div><div class="row">
    <button class="fbtn" onclick="start({mode:'k',fid:'${f.id}',all:1})">知識・用語 ${nk}問<b>${pc(a,b)}</b></button>
    ${ng?`<button class="fbtn" onclick="start({mode:'g',fid:'${f.id}',n:10})">計算 ${ng}種<b>${pc(d[0],d[1])}</b></button>`:""}</div>
    <div class="row chips">${filterBtns({fid:f.id},"chip")}</div></div>`;
  });
  h+=`<button class="link" onclick="go('backup')">記録の引き継ぎ・控え</button><br><button class="link" onclick="resetAll()">成績をリセット</button><span id="rs" class="small"></span>`;
  $("home").innerHTML=h;
}
// ---------- 記録の引き継ぎ（機種変更・別のブラウザーへ／念のための控え） ----------
const toCode=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const fromCode=t=>JSON.parse(decodeURIComponent(escape(atob(String(t).replace(/\s+/g,"")))));
function backup(){
  $("backup").innerHTML=`<button class="link" onclick="go('home')">← 学習へ</button>
  <div class="card"><p style="margin:0 0 6px"><b>記録の引き継ぎ・控え</b></p>
   <p class="small" style="margin:0 0 8px">成績はこの端末のブラウザーの中にだけ保存されています。「コードを作る」で出た文字列をコピーし、新しい端末のこの画面に貼り付けて「読み込む」を押すと、記録を移せます。メモアプリなどに貼っておけば、念のための控えにもなります。</p>
   <button class="big sec" id="bk">コードを作る</button>
   <textarea id="bkt" rows="4" placeholder="ここにコードが出ます／新しい端末ではここに貼り付け" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
   <div class="row"><button class="big sec" id="cp">コピー</button><button class="big sec" id="rd">読み込む</button></div>
   <p class="small" id="bkm" style="margin:4px 0 0"></p></div>`;
  const msg=t=>$("bkm").textContent=t,rd=$("rd"),disarm=()=>{delete rd.dataset.arm;rd.textContent="読み込む";};
  $("bkt").oninput=disarm;
  $("bk").onclick=()=>{$("bkt").value=toCode(S);disarm();msg("コードを作りました。全部コピーして、新しい端末や控えに貼り付けてください。");};
  $("cp").onclick=()=>{const t=$("bkt");if(!t.value){msg("先に「コードを作る」を押してください。");return;}t.select();const done=()=>msg("コピーしました。");try{navigator.clipboard.writeText(t.value).then(done,()=>{document.execCommand("copy");done();});}catch(e){document.execCommand("copy");done();}};
  rd.onclick=()=>{
    let o;try{o=fromCode($("bkt").value);if(!o||typeof o!=="object"||!o.st||typeof o.st!=="object")throw 0;}
    catch(e){disarm();msg("コードを読み込めませんでした。途中で切れずに全部コピーできているか確かめてください。");return;}
    if(!rd.dataset.arm){rd.dataset.arm=1;rd.textContent="もう一度押すと読み込みます";
      msg(`このコードの記録（解いた知識・用語 ${Object.keys(o.st).length}問・模擬試験 ${(o.mock||[]).length}回）で、この端末の今の記録（${Object.keys(S.st).length}問・${S.mock.length}回）を置き換えます。`);return;}
    S=o;initS();save();disarm();msg("読み込みました。");
  };
}
let confirmReset=false;
function resetAll(){
  if(!confirmReset){confirmReset=true;$("rs").textContent=" もう一度押すとすべての記録を消します";return;}
  S={};initS();save();confirmReset=false;home();
}

// ---------- 範囲チェック ----------
function topics(){
  const cv=coverage();
  let h=`<div class="card"><p style="margin:0 0 6px"><b>出題範囲チェック</b></p>
  <p class="small" style="margin:0 0 8px">G検定シラバスの大項目・中項目ごとに、問題がどれだけあり、どこまで解けているかを表示します。項目をタップすると要点と練習。</p>
  <div class="meta"><span>網羅率 ${cv.a} / ${cv.n}</span><span>${Math.round(cv.a/cv.n*100)}%</span></div><div class="bar"><i style="width:${cv.a/cv.n*100}%"></i></div>
  <p class="small" style="margin:0"><span class="badge s0">未着手</span> <span class="badge s1">要復習</span>（正答率70%未満） <span class="badge s2">途中</span> <span class="badge s3">仕上がり</span></p></div>`;
  FIELDS.forEach(f=>{
    h+=`<p class="small" style="margin:14px 2px 6px"><b>${f.name}</b>　本番形式の模試で ${f.m}問</p>`;
    TOPICS.filter(t=>t.f===f.id).forEach(t=>{const i=topicInfo(t);
      h+=`<button class="trow" onclick="openTopic('${t.id}')"><span class="tname">${t.name}<small>${cntTxt(i)}　${i.seen}/${i.all}　正答率 ${pc(i.st[0],i.st[1])}</small></span><span class="badge ${i.status[1]}">${i.status[0]}</span></button>`;});
  });
  $("topics").innerHTML=h;
}
function openTopic(id){
  const t=TOPIC[id],i=topicInfo(t),f=FIELDS.find(x=>x.id===t.f),W=TERMS.filter(w=>w.t===id);
  $("topic").innerHTML=`<button class="link" onclick="go('topics')">← 範囲チェックへ</button>
  <div class="card"><p class="small" style="margin:0">${f.name}</p><h2 style="margin:2px 0 4px;font-size:18px">${t.name}</h2>
  <p class="small" style="margin:0 0 8px">${t.terms}</p>
  <div class="meta"><span>解いた ${i.seen} / ${i.all}　正答率 ${pc(i.st[0],i.st[1])}</span><span class="badge ${i.status[1]}">${i.status[0]}</span></div>
  <button class="big" onclick="start({mode:'mix',tid:'${id}',n:10})">この項目を10問</button>
  <div class="row"><button class="big sec" onclick="start({mode:'k',tid:'${id}',all:1})">知識・用語 ${i.nk+i.nw}問</button>${i.kg?`<button class="big sec" onclick="start({mode:'g',tid:'${id}',n:10})">計算 ${i.kg}種</button>`:""}</div>
  <div class="row chips">${filterBtns({tid:id},"chip")}</div></div>
  <div class="card f"><h3>要点</h3>${t.n.map(x=>`<p>・${x}</p>`).join("")}</div>
  ${W.length?`<div class="card f"><h3>この項目の用語</h3>${W.map(w=>`<p><b>${w.w}</b>　${w.d}</p>`).join("")}</div>`:""}`;
  go("topic");
}

// ---------- 練習の出題 ----------
let set=[],idx=0,correct=0,missed=[],hits=[],last=null,backTo="home",qTimer=null;
function pickK(L,n){// まだ解いていない問題・正答率の低い問題を先に出す
  const w=q=>{const s=S.st[q.id];return (s?s[0]/s[1]:-1)+Math.random()*0.35;};
  L=L.map(q=>[w(q),q]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);return n?L.slice(0,n):shuffle(L);
}
function weakPick(n){// 正答率の低い項目ほど出やすくする（解いていない項目はふつう）
  const tw={};TOPICS.forEach(t=>{const s=S.tp[t.id];tw[t.id]=s&&s[1]>=3?Math.round((1-s[0]/s[1])*8)+1:3;});
  const out=[],used=new Set();let guard=0;
  while(out.length<n&&guard++<500){
    const tot=sum(TOPICS.map(t=>tw[t.id]));let r=Math.random()*tot,t=TOPICS[0];for(const x of TOPICS){r-=tw[x.id];if(r<0){t=x;break;}}
    const K=Q.filter(q=>q.t===t.id&&!used.has(q.id)),G=GENS.filter(g=>g.t===t.id);
    if(G.length&&Math.random()<0.25){out.push(genOne({pool:G}));continue;}
    if(!K.length)continue;const q=pickK(K,1)[0];used.add(q.id);out.push(q);
  }
  return out;
}
function start(o){
  last=o;backTo=o.tid?"topic":"home";
  const byScope=q=>o.tid?q.t===o.tid:o.fid?q.f===o.fid:true;
  const n=o.n;
  if(o.mode==="review")set=shuffle(dueList()).slice(0,30);
  else if(o.mode==="mark")set=shuffle(markedList(o)).slice(0,30);
  else if(o.mode==="un"||o.mode==="wrong"){// 1回 20問まで。続きは結果画面から
    const L=lists(o),K=o.mode==="un"?L.unK:L.wrK,G=o.mode==="un"?L.unG:L.wrG;
    set=shuffle(K.map(q=>({q})).concat(G.map(g=>({g})))).slice(0,20).map(x=>x.q||genOne({pool:[x.g]}));}
  else if(o.mode==="k")set=pickK(Q.filter(q=>byScope(q)&&(o.all||!q.w)),o.all?Math.min(n||30,30):n);
  else if(o.mode==="w")set=pickK(Q.filter(q=>byScope(q)&&q.w),n);
  else if(o.mode==="g")set=Array.from({length:n||10},()=>genOne({fid:o.fid,tid:o.tid}));
  else if(o.mode==="weak")set=weakPick(n||10);
  else if(o.mode==="speed")set=pickK(Q.filter(byScope),n||20);
  else{const hasG=GENS.some(g=>o.tid?g.t===o.tid:o.fid?TOPIC[g.t].f===o.fid:true);
    const ng=hasG?Math.max(1,Math.round((n||10)*(o.tid?0.3:0.15))):0;
    const k=pickK(Q.filter(byScope),(n||10)-ng);
    const g=Array.from({length:(n||10)-k.length},()=>genOne({fid:o.fid,tid:o.tid}));set=shuffle(k.concat(g));}
  if(!set.length){go(backTo);return;}
  idx=0;correct=0;missed=[];hits=[];go("quiz");render();
}
const SPEED_SEC=30;
function render(){
  const q=set[idx],t=TOPIC[q.t],sp=last&&last.mode==="speed";
  const order=shuffle(q.c.map((_,i)=>i));
  let h=`<div class="meta"><span>${t.name}（${kind(q)}）</span><span>${sp?`<b id="qt" class="qtime">${SPEED_SEC}</b>　`:""}${idx+1} / ${set.length}</span></div><div class="bar"><i style="width:${idx/set.length*100}%"></i></div>
  <div class="card"><div class="mrow">${markBtn(isMarked(q),"markCur(this)")}</div><div class="qtext">${q.q}</div>`;
  order.forEach(i=>h+=`<button class="choice" data-i="${i}">${q.c[i]}</button>`);
  h+=`<div id="fb"></div></div><button class="link" onclick="stopQ();go(backTo)">← やめる</button>`;
  $("quiz").innerHTML=h;
  document.querySelectorAll("#quiz .choice").forEach(b=>b.onclick=()=>answer(+b.dataset.i));
  stopQ();
  if(sp){const end=Date.now()+SPEED_SEC*1000;qTimer=setInterval(()=>{const r=Math.ceil((end-Date.now())/1000),el=$("qt");if(el){el.textContent=Math.max(0,r);el.classList.toggle("warn",r<=10);}if(r<=0){stopQ();answer(-1);}},250);}
  window.scrollTo(0,0);
}
function stopQ(){clearInterval(qTimer);qTimer=null;}
function answer(i){
  stopQ();
  const q=set[idx],ok=i===q.a;
  document.querySelectorAll("#quiz .choice").forEach(b=>{b.disabled=true;const k=+b.dataset.i;if(k===q.a)b.classList.add("ok");else if(k===i)b.classList.add("ng");});
  record(q,ok);if(ok){correct++;hits.push(q);}else missed.push(q);save();
  const due=!q.gen&&S.srs[q.id]?S.srs[q.id][1]-today():null;
  $("fb").innerHTML=`<div class="exp ${ok?"ok":"ng"}"><b class="v">${ok?"正解":i<0?"時間切れ":"不正解"}</b>${q.e}
  ${due!==null?`<div class="small" style="margin-top:6px">${due<=0?"今日の復習にもう一度出ます":`次の復習：${due}日後`}</div>`:""}</div>
  <button class="big" id="nx">${idx+1<set.length?"次の問題":"結果を見る"}</button>`;
  $("nx").onclick=()=>{idx++;idx<set.length?render():result();};
  $("fb").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function result(){
  const e=estimate();
  let h=`<div class="card"><p class="small" style="text-align:center;margin:0">結果</p><div class="score">${correct} / ${set.length}</div>
  <p style="text-align:center;margin:0 0 12px" class="small">正答率 ${Math.round(correct/set.length*100)}%${e.score!==undefined?`　推定得点率 ${e.score}%`:""}</p>`;
  if(last&&last.mode==="mark"){const r=markedList(last).length;if(r)h+=`<button class="big" id="more">もう一度チェックした問題を解く（${r}問）</button>`;}
  else if(last&&(last.mode==="un"||last.mode==="wrong")){const L=lists(last),r=last.mode==="un"?cntUn(L):cntWr(L);
    h+=r?`<button class="big" id="more">続けて解く（${last.mode==="un"?"未回答":"間違い"} 残り ${r}問）</button>`:`<p class="small" style="text-align:center;margin:0 0 10px">${last.mode==="un"?"未回答の問題はもうありません":"間違えた問題はもうありません"}</p>`;}
  else if(last&&last.mode!=="review"&&!(last.mode==="k"&&last.all))h+=`<button class="big" id="more">続けて${last.mode==="speed"?20:10}問</button>`;
  const hm=hits.filter(isMarked);
  if(last&&last.mode==="mark"&&hm.length)h+=`<button class="big sec" id="um">正解した ${hm.length} 問のチェックを外す</button>`;
  if(missed.length)h+=`<button class="big sec" id="rm">間違えた ${missed.length} 問をもう一度</button>`;
  h+=`<button class="big sec" onclick="go(backTo)">戻る</button></div>`;
  $("quiz").innerHTML=h;
  if($("more"))$("more").onclick=()=>start(Object.assign({},last,["un","wrong","mark"].includes(last.mode)?{}:{n:last.mode==="speed"?20:10}));
  if(missed.length)$("rm").onclick=()=>{set=shuffle(missed);idx=0;correct=0;missed=[];hits=[];render();};
  if($("um"))$("um").onclick=function(){hm.forEach(q=>{if(isMarked(q))toggleMark(q);});this.outerHTML=`<p class="small" style="text-align:center;margin:0 0 10px">チェックを外しました（残り ${markedList(last).length}問）</p>`;};
  window.scrollTo(0,0);
}

// ---------- 模擬試験（本番形式 145問・100分／ミニ 50問・35分） ----------
let timer=null,mockSubmitArm=false;
const curMs=()=>S.cur.min*60*1000;
function mockHome(){
  const c=S.cur,H=S.mock.slice().reverse();
  let h=`<div class="card"><p style="margin:0 0 6px"><b>模擬試験</b></p>
  <p class="small" style="margin:0 0 10px">本番（オンライン試験）と同じ 145問・100分。1問あたり約41秒なので、迷った問題は見直し印を付けて先に進むのがコツです。分野の配分はシラバスの比重に合わせ、計算問題も少し混ぜます。解答中は正誤を表示しません。合格基準は公表されていないため、${PASS}% を目安として表示します。</p>
  ${c?`<button class="big" onclick="mockResume()">${MOCKS[c.kind].name}の続きから（残り ${fmtTime(c.start+curMs()-Date.now())}）</button><button class="big sec" id="mnew">破棄して新しく始める</button>`:
   `<button class="big" onclick="mockStart('full')">本番形式を始める（145問・100分）</button><button class="big sec" onclick="mockStart('mini')">ミニ模試を始める（50問・35分）</button>`}</div>`;
  if(H.length){
    h+=`<div class="card"><p class="small" style="margin:0 0 6px">これまでの成績（得点率）</p><div class="trend">${S.mock.slice(-12).map(m=>`<i class="${m.s>=PASS?"ok":"ng"}" style="height:${Math.max(4,m.s)}%" title="${m.s}"></i>`).join("")}<span class="line60" style="bottom:${PASS}%"></span></div>
    ${tblHtml(["日付","種類","得点率","時間",""],H.slice(0,15).map(m=>[new Date(m.d).toLocaleDateString("ja-JP",{month:"numeric",day:"numeric"}),m.kind==="mini"?"ミニ":"本番",`<b>${m.s}%</b>`,fmtTime(m.sec*1000),m.s>=PASS?`<span class="badge s3">目安到達</span>`:`<span class="badge s1">あと${PASS-m.s}%</span>`]))}</div>`;
  }
  $("mockhome").innerHTML=h;
  if($("mnew"))$("mnew").onclick=function(){if(this.dataset.arm){S.cur=null;save();mockHome();}else{this.dataset.arm=1;this.textContent="もう一度押すと破棄します";}};
}
function tblHtml(head,rows){return `<table class="qt"><tr>${head.map(x=>`<th>${x}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</table>`;}
function fmtTime(ms){ms=Math.max(0,ms);const s=Math.round(ms/1000);return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;}
// 分野ごとの出題数：本番形式は FIELDS の m。ミニは同じ比率で縮める（最大剰余法）
function alloc(n){
  const W=sum(FIELDS.map(f=>f.m)),raw=FIELDS.map(f=>f.m*n/W),out=raw.map(Math.floor);
  raw.map((v,i)=>[v-Math.floor(v),i]).sort((a,b)=>b[0]-a[0]).slice(0,n-sum(out)).forEach(([_,i])=>out[i]++);
  return out;
}
function mockStart(kindName){
  const M=MOCKS[kindName],cnt=alloc(M.n),out=[];
  FIELDS.forEach((f,fi)=>{
    const m=cnt[fi],ng=Math.min(m,Math.round(f.g*M.n/145)),nt=m-ng,nw=Math.round(nt*0.35);
    const K=shuffle(Q.filter(q=>q.f===f.id&&!q.w)),Wd=shuffle(Q.filter(q=>q.f===f.id&&q.w));
    const pickW=Wd.slice(0,Math.min(nw,Wd.length)),pickK=K.slice(0,nt-pickW.length);
    const qs=pickK.concat(pickW,Wd.slice(pickW.length,pickW.length+Math.max(0,nt-pickW.length-pickK.length))).map(q=>({kid:q.id}));
    const P=shuffle(GENS.filter(g=>TOPIC[g.t].f===f.id));
    for(let i=0;i<ng&&P.length;i++)qs.push(genOne({pool:[P[i%P.length]]}));
    out.push(...shuffle(qs));// 分野の順はそのまま、分野の中は並べ替える
  });
  out.forEach(x=>x.order=shuffle(mq(x).c.map((_,i)=>i)));
  S.cur={kind:kindName,min:M.min,qs:out,ans:out.map(()=>null),flag:out.map(()=>false),start:Date.now(),idx:0};save();
  mockResume();
}
const mq=x=>x.kid!==undefined?QID[x.kid]:x;
// アプリの更新で問題が消えていたら、その問題を外して続ける
function fixCur(){const M=S.cur;if(!M)return;const keep=M.qs.map(x=>!!mq(x));if(keep.every(Boolean))return;
  ["qs","ans","flag"].forEach(k=>M[k]=M[k].filter((_,i)=>keep[i]));M.idx=Math.min(M.idx,M.qs.length-1);save();}
function paceTxt(){const M=S.cur,per=curMs()/M.qs.length,el=Date.now()-M.start,done=M.ans.filter(a=>a!==null).length,d=Math.round(done-el/per);
  return d>=0?`<span class="pace ok">ペース +${d}</span>`:`<span class="pace ng">ペース ${d}</span>`;}
function mockResume(){if(!S.cur)return go("mockhome");fixCur();if(Date.now()-S.cur.start>=curMs())return mockFinish();go("mock");mockRender();
  clearInterval(timer);timer=setInterval(()=>{if(!S.cur){clearInterval(timer);return;}const r=S.cur.start+curMs()-Date.now();const el=$("mtime");if(el){el.textContent=fmtTime(r);el.classList.toggle("warn",r<10*60*1000);}const pe=$("mpace");if(pe)pe.innerHTML=paceTxt();if(r<=0)mockFinish();},1000);}
function mockRender(pal){
  const M=S.cur,x=M.qs[M.idx],q=mq(x),f=FIELDS.find(v=>v.id===q.f),done=M.ans.filter(a=>a!==null).length;mockSubmitArm=false;
  let h=`<div class="mhead"><span>${M.kind==="mini"?"ミニ模試":"模擬試験"} ${M.idx+1}/${M.qs.length}　<span class="small">解答 ${done}</span></span><span id="mtime" class="mtime">${fmtTime(M.start+curMs()-Date.now())}</span></div>
  <div class="meta"><span id="mpace">${paceTxt()}</span><span class="small">1問あたり約${Math.round(curMs()/1000/M.qs.length)}秒</span></div>
  <div class="bar"><i style="width:${done/M.qs.length*100}%"></i></div>`;
  if(pal){h+=`<div class="card"><p class="small" style="margin:0 0 8px">問題の一覧（★は見直し）</p><div class="pal">${M.qs.map((_,i)=>`<button class="${M.ans[i]!==null?"done":""} ${i===M.idx?"cur":""}" onclick="mockGo(${i})">${i+1}${M.flag[i]?"★":""}</button>`).join("")}</div>
    <button class="big" id="msub">提出する（未解答 ${M.qs.length-done}問）</button><button class="big sec" onclick="mockRender()">問題に戻る</button></div>`;
    $("mock").innerHTML=h;$("msub").onclick=function(){if(mockSubmitArm)mockFinish();else{mockSubmitArm=true;this.textContent="もう一度押すと提出します";}};return;}
  h+=`<div class="card"><p class="small" style="margin:0 0 4px">${f.name}</p><div class="qtext">${q.q}</div>`;
  x.order.forEach(i=>h+=`<button class="choice ${M.ans[M.idx]===i?"sel":""}" onclick="mockPick(${i})">${q.c[i]}</button>`);
  h+=`</div><div class="row"><button class="big sec" onclick="mockGo(${M.idx-1})" ${M.idx?"":"disabled"}>← 前</button>
  <button class="big sec" onclick="mockFlag()">${M.flag[M.idx]?"★ 見直し中":"☆ 見直し"}</button>
  <button class="big sec" onclick="mockGo(${M.idx+1})" ${M.idx+1<M.qs.length?"":"disabled"}>次 →</button></div>
  <button class="big" onclick="mockRender(true)">問題の一覧・提出</button>
  <button class="link" onclick="clearInterval(timer);go('mockhome')">← 中断（時間は進みます）</button>`;
  $("mock").innerHTML=h;window.scrollTo(0,0);
}
// 選ぶと自動で次の問題へ（本番のテンポに近づける）。最後の問題では進まない
function mockPick(i){const M=S.cur,was=M.ans[M.idx];M.ans[M.idx]=was===i?null:i;save();
  if(was===null&&M.ans[M.idx]!==null&&M.idx+1<M.qs.length){M.idx++;save();}mockRender();}
function mockGo(i){const M=S.cur;if(i<0||i>=M.qs.length)return;M.idx=i;save();mockRender();}
function mockFlag(){const M=S.cur;M.flag[M.idx]=!M.flag[M.idx];save();mockRender();}
function mockFinish(){
  clearInterval(timer);const M=S.cur;if(!M)return;
  const sec=Math.min(curMs(),Date.now()-M.start)/1000,byF={};let c=0;
  M.qs.forEach((x,i)=>{const q=mq(x),ok=M.ans[i]===q.a;if(ok)c++;record(q,ok);const v=byF[q.f]||[0,0];v[1]++;if(ok)v[0]++;byF[q.f]=v;});
  const s=Math.round(c/M.qs.length*100);
  S.mock.push({d:Date.now(),kind:M.kind,s,c,n:M.qs.length,sec:Math.round(sec),f:byF});if(S.mock.length>50)S.mock.shift();
  const R=M;S.cur=null;save();
  const weak=FIELDS.map(f=>[f,byF[f.id]||[0,0]]).filter(([_,v])=>v[1]&&v[0]/v[1]<PASS/100).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]).slice(0,3);
  let h=`<div class="card"><p class="small" style="text-align:center;margin:0">${R.kind==="mini"?"ミニ模試":"模擬試験"}の結果</p><div class="score ${s>=PASS?"okc":"ngc"}">${s}<small>%</small></div>
  <p style="text-align:center;margin:0 0 6px">${s>=PASS?`<span class="badge s3">合格の目安（${PASS}%）に到達</span>`:`<span class="badge s1">目安の ${PASS}% まであと ${PASS-s}%</span>`}</p>
  <p class="small" style="text-align:center;margin:0 0 10px">${c} / ${R.qs.length} 問正解　時間 ${fmtTime(sec*1000)}</p>
  ${tblHtml(["分野","正解",""],FIELDS.map(f=>{const v=byF[f.id]||[0,0];return [f.name,`${v[0]} / ${v[1]}`,`<span class="minibar"><i style="width:${v[1]?v[0]/v[1]*100:0}%"></i></span>`];}))}
  ${weak.length?`<p class="small" style="margin:10px 0 6px">正答率が低かった分野</p><div class="row chips">${weak.map(([f])=>`<button class="chip" onclick="start({mode:'k',fid:'${f.id}',all:1})">${f.name}</button>`).join("")}</div>`:""}
  <button class="big" style="margin-top:10px" onclick="go('mockhome')">模試のページへ</button></div>
  <p class="small" style="margin:12px 2px 6px">見直し（タップで解説）</p>`;
  REV=R.qs.map(mq);
  R.qs.forEach((x,i)=>{const q=mq(x),a=R.ans[i],ok=a===q.a;
    h+=`<details class="rev ${ok?"ok":"ng"}"><summary>${ok?"○":"×"} ${i+1}. ${TOPIC[q.t].name}（${kind(q)}）${R.flag[i]?" ★":""}</summary><div class="mrow">${markBtn(isMarked(q),`markRev(${i},this)`)}</div><div class="qtext">${q.q}</div>
    <p class="small">あなたの答え：${a===null?"未解答":q.c[a]}<br>正解：<b>${q.c[q.a]}</b></p><div class="exp ${ok?"ok":"ng"}">${q.e}</div></details>`;});
  $("mock").innerHTML=h;go("mock");window.scrollTo(0,0);
}

let REV=[];
function markRev(i,b){const on=toggleMark(REV[i]);b.outerHTML=markBtn(on,`markRev(${i},this)`);}

// ---------- 用語集・公式・年表 ----------
let wtab="w",wq="",wf="";
function words(){
  const T=[["w","用語集"],["f","計算の公式"],["h","年表・人物"]];
  let h=`<div class="subtabs">${T.map(([k,n])=>`<button class="${k===wtab?"on":""}" onclick="wtab='${k}';words()">${n}</button>`).join("")}</div>`;
  if(wtab==="w"){
    h+=`<div class="card"><input id="wq" type="search" placeholder="用語・説明の文字で検索（例：勾配、Attention）" value="${esc(wq)}" autocomplete="off">
    <select id="wf"><option value="">すべての分野（${TERMS.length}語）</option>${FIELDS.map(f=>`<option value="${f.id}" ${wf===f.id?"selected":""}>${f.name}</option>`).join("")}</select></div><div id="wlist"></div>`;
    $("words").innerHTML=h;
    const draw=()=>{const k=wq.trim().toLowerCase(),L=TERMS.filter(w=>(!wf||w.f===wf)&&(!k||(w.w+w.d).toLowerCase().includes(k)));
      let out=`<p class="small" style="margin:0 2px 6px">${L.length}語</p>`;
      FIELDS.forEach(f=>{const F=L.filter(w=>w.f===f.id);if(!F.length)return;
        out+=`<div class="card f"><h3>${f.name}</h3>${F.map(w=>`<p class="term"><b>${w.w}</b><span class="small">　${TOPIC[w.t].name}</span><br>${w.d}</p>`).join("")}</div>`;});
      $("wlist").innerHTML=out;};
    $("wq").oninput=e=>{wq=e.target.value;draw();};$("wf").onchange=e=>{wf=e.target.value;draw();};draw();return;
  }
  h+=wtab==="f"?FORMULA:HISTORY;
  $("words").innerHTML=h;
}
const FORMULA=`
<div class="card f"><h3>評価指標（混同行列）</h3>
<table class="qt"><tr><th></th><th>予測：陽性</th><th>予測：陰性</th></tr><tr><td>実際：陽性</td><td>TP</td><td>FN</td></tr><tr><td>実際：陰性</td><td>FP</td><td>TN</td></tr></table>
<p>正解率 =(TP+TN)/全体</p><p>適合率 = TP/(TP+FP)　陽性と予測した中の正解</p><p>再現率（真陽性率）= TP/(TP+FN)　陽性のうち見つけた割合</p>
<p>特異度 = TN/(TN+FP)　偽陽性率 = FP/(FP+TN) = 1 − 特異度</p><p>F値 = 2×適合率×再現率 /(適合率+再現率)</p>
<p>ROC曲線：横軸 偽陽性率・縦軸 真陽性率。AUC 1 が最良、0.5 はランダム</p>
<p>MSE = 誤差²の平均　RMSE = √MSE　MAE = |誤差|の平均</p></div>
<div class="card f"><h3>CNN のサイズとパラメータ数</h3>
<p>出力サイズ =(入力 + 2×パディング − フィルタ) ÷ ストライド + 1</p>
<p>畳み込み層のパラメータ数 =(フィルタ縦×横×入力チャンネル + 1)× フィルタ枚数</p>
<p>全結合層のパラメータ数 =(入力数 + 1)× 出力数</p>
<p>プーリング層：パラメータなし。チャンネル数は変わらない</p>
<p>受容野：k×k（ストライド1）を n 層重ねると 1 + n(k−1)</p></div>
<div class="card f"><h3>学習の計算</h3>
<p>勾配降下法 w ← w − η·∂L/∂w（η：学習率）</p>
<p>1エポックのイテレーション数 = データ数 ÷ バッチサイズ</p>
<p>シグモイド σ(x) = 1/(1+e<sup>−x</sup>)、σ′(x) = σ(x)(1−σ(x))、最大 0.25</p>
<p>tanh′(x) = 1 − tanh²(x)、最大 1　ReLU′ = 1（x>0）・0（x≤0）</p>
<p>ソフトマックス yᵢ = e<sup>zᵢ</sup> / Σ e<sup>zⱼ</sup></p>
<p>交差エントロピー = −Σ tᵢ log yᵢ（正解クラスだけなら −log p）</p>
<p>Attention(Q,K,V) = softmax(QKᵀ/√d<sub>k</sub>)V</p></div>
<div class="card f"><h3>強化学習</h3>
<p>割引累積報酬 G = r₁ + γr₂ + γ²r₃ + …</p>
<p>Q学習 Q(s,a) ← Q(s,a) + α(r + γ·max Q(s′,a′) − Q(s,a))</p></div>
<div class="card f"><h3>数学・統計・情報理論</h3>
<p>(xⁿ)′ = nxⁿ⁻¹　(eˣ)′ = eˣ　(log x)′ = 1/x</p>
<p>連鎖律 dy/dx = dy/du · du/dx</p>
<p>行列の積 (m×n)(n×k) → (m×k)</p>
<p>コサイン類似度 = a·b /(|a||b|)</p>
<p>ユークリッド距離 √Σ(xᵢ−yᵢ)²　マンハッタン距離 Σ|xᵢ−yᵢ|</p>
<p>ベイズの定理 P(A|B) = P(B|A)P(A)/P(B)</p>
<p>標準化 z =(x − 平均)/標準偏差　正規化 =(x − 最小)/(最大 − 最小)</p>
<p>情報量 −log₂ p　エントロピー H = −Σ p log₂ p</p>
<p>ジニ不純度 = 1 − Σ pᵢ²</p>
<p>量子化のメモリ：パラメータ数 × ビット数 ÷ 8（バイト）</p></div>`;
const HISTORY=`
<div class="card f"><h3>年表</h3>
<table class="qt hist">
<tr><td>1946</td><td>ENIAC（汎用電子計算機）</td></tr>
<tr><td>1950</td><td>チューリングテストの提案</td></tr>
<tr><td>1956</td><td>ダートマス会議（「人工知能」という言葉）／ロジック・セオリスト</td></tr>
<tr><td>1958</td><td>パーセプトロン（ローゼンブラット）</td></tr>
<tr><td>1960年代</td><td>第1次AIブーム（推論・探索）。ELIZA、DENDRAL</td></tr>
<tr><td>1969</td><td>パーセプトロンの限界の指摘（ミンスキーとパパート）／フレーム問題の提起</td></tr>
<tr><td>1970年代</td><td>MYCIN。冬の時代</td></tr>
<tr><td>1980</td><td>ネオコグニトロン（福島邦彦）／中国語の部屋（サール）</td></tr>
<tr><td>1980年代</td><td>第2次AIブーム（知識・エキスパートシステム）。第五世代コンピュータ（1982〜）、Cyc（1984〜）</td></tr>
<tr><td>1986</td><td>誤差逆伝播法の普及（ラメルハートら）</td></tr>
<tr><td>1997</td><td>ディープ・ブルーがチェスの世界王者に勝利／LSTM</td></tr>
<tr><td>1998</td><td>LeNet（ルカン）</td></tr>
<tr><td>2006</td><td>深層信念ネットワーク・オートエンコーダによる事前学習（ヒントン）</td></tr>
<tr><td>2011</td><td>ワトソンがクイズ番組で優勝</td></tr>
<tr><td>2012</td><td>AlexNet が ILSVRC で優勝。第3次AIブーム本格化</td></tr>
<tr><td>2013</td><td>word2vec／DQN</td></tr>
<tr><td>2014</td><td>GAN／VGG・GoogLeNet／seq2seq</td></tr>
<tr><td>2015</td><td>ResNet（ILSVRC 優勝、人間の誤り率を下回る）</td></tr>
<tr><td>2016</td><td>AlphaGo がイ・セドルに勝利／WaveNet</td></tr>
<tr><td>2017</td><td>Transformer／AlphaGo Zero</td></tr>
<tr><td>2018</td><td>BERT・GPT／AI・データの利用に関する契約ガイドライン</td></tr>
<tr><td>2019</td><td>人間中心のAI社会原則／OECD AI原則</td></tr>
<tr><td>2020</td><td>GPT-3／スケーリング則</td></tr>
<tr><td>2021</td><td>CLIP・DALL·E</td></tr>
<tr><td>2022</td><td>ChatGPT の公開。拡散モデルによる画像生成の普及</td></tr>
<tr><td>2023</td><td>広島AIプロセス</td></tr>
<tr><td>2024</td><td>AI事業者ガイドライン／EU AI法の成立／日本の AISI 設置</td></tr>
<tr><td>2025</td><td>日本のAI法の成立・施行</td></tr>
</table></div>
<div class="card f"><h3>人物</h3>
<p><b>アラン・チューリング</b>　チューリングテスト</p>
<p><b>ジョン・マッカーシー</b>　「人工知能」の命名、フレーム問題（ヘイズと）、LISP</p>
<p><b>マービン・ミンスキー</b>　ダートマス会議の主催者の一人。パーセプトロンの限界を指摘</p>
<p><b>ニューウェルとサイモン</b>　ロジック・セオリスト</p>
<p><b>ジョセフ・ワイゼンバウム</b>　ELIZA</p>
<p><b>テリー・ウィノグラード</b>　SHRDLU</p>
<p><b>ジョン・サール</b>　中国語の部屋、強いAI・弱いAI</p>
<p><b>スティーブン・ハルナッド</b>　シンボルグラウンディング問題</p>
<p><b>ハンス・モラベック</b>　モラベックのパラドックス</p>
<p><b>レイ・カーツワイル</b>　シンギュラリティ（2045年）</p>
<p><b>フランク・ローゼンブラット</b>　パーセプトロン</p>
<p><b>福島邦彦</b>　ネオコグニトロン</p>
<p><b>ジェフリー・ヒントン</b>　誤差逆伝播法の普及、事前学習、AlexNet</p>
<p><b>ヤン・ルカン</b>　LeNet（CNN）</p>
<p><b>ヨシュア・ベンジオ</b>　ニューラル言語モデル。ヒントン・ルカンとともにチューリング賞（2018年度）</p>
<p><b>イアン・グッドフェロー</b>　GAN</p>
<p><b>トマス・ミコロフ</b>　word2vec</p>
<p><b>デミス・ハサビス</b>　DeepMind の創業者。AlphaGo</p></div>`;

// ---------- 電卓 ----------
let calcE="",calcAns=0;
function calcOpen(){$("calc").classList.remove("hide");calcShow();}
function calcClose(){$("calc").classList.add("hide");}
function calcShow(r){$("cexp").textContent=calcE||"0";$("cres").textContent=r!==undefined?r:"";}
function calcKey(k){
  if(k==="C"){calcE="";return calcShow();}
  if(k==="←"){calcE=calcE.replace(/(Ans|log₂|ln|.)$/,"");return calcShow();}
  if(k==="="){try{const v=calcEval(calcE);calcAns=v;calcShow("= "+(Math.abs(v)<1e-12?0:+v.toPrecision(10)));}catch(e){calcShow("式を確認してください");}return;}
  if(k==="x²")k="^2";
  if(k==="1/x"){calcE="1÷("+(calcE||"0")+")";return calcShow();}
  calcE+=k;calcShow();
}
// + − × ÷ ^ √ ln log₂ e ( ) と小数・Ans を読む小さな構文解析（eval は使わない）
function calcEval(s){
  let i=0;const eat=c=>{if(s.startsWith(c,i)){i+=c.length;return true;}return false;};
  function expr(){let v=term();for(;;){if(eat("+"))v+=term();else if(eat("−")||eat("-"))v-=term();else return v;}}
  function term(){let v=unary();for(;;){if(eat("×"))v*=unary();else if(eat("÷"))v/=unary();else return v;}}
  function unary(){if(eat("−")||eat("-"))return -unary();return power();}
  function power(){const b=prim();if(eat("^"))return Math.pow(b,unary());return b;}
  function prim(){
    if(eat("√"))return Math.sqrt(unary());
    if(eat("ln"))return Math.log(unary());
    if(eat("log₂"))return Math.log2(unary());
    if(eat("e"))return Math.E;
    if(eat("(")){const v=expr();eat(")");return v;}
    if(eat("Ans"))return calcAns;
    const m=/^\d*\.?\d+/.exec(s.slice(i));if(!m)throw 0;i+=m[0].length;return parseFloat(m[0]);
  }
  const v=expr();if(i<s.length)throw 0;return v;
}

// ---------- 画面切り替え ----------
const VIEWS=["home","topics","topic","mockhome","mock","words","quiz","backup"];
const TABOF={home:"home",quiz:"home",topics:"topics",topic:"topics",mockhome:"mockhome",mock:"mockhome",words:"words",backup:"home"};
function go(v){
  if(v!=="quiz")stopQ();
  VIEWS.forEach(x=>$(x).classList.toggle("hide",x!==v));
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("on",t.dataset.v===TABOF[v]));
  if(v==="home")home();else if(v==="topics")topics();else if(v==="mockhome")mockHome();else if(v==="words")words();else if(v==="backup")backup();
  if(v!=="mock")clearInterval(timer);
  window.scrollTo(0,0);
}
document.querySelectorAll(".tab").forEach(t=>t.onclick=()=>go(t.dataset.v));
document.querySelectorAll("#calc [data-k]").forEach(b=>b.onclick=()=>calcKey(b.dataset.k));
save();
go("home");
// オフライン対応（ホーム画面アプリ用）
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost")){
  window.addEventListener("load",()=>{navigator.serviceWorker.register("sw.js").catch(()=>{});});
}
