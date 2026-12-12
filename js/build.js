// 用語（TERMS）から「説明に当てはまる用語は？」の問題を作り、すべての問題に変わらない id を付ける
// id は問題文（用語の問題は用語）から作るので、問題を追加・並べ替えても成績はずれない
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
function seeded(seed){let a=parseInt(seed,36)||1;return ()=>{a|=0;a=(a+0x6d2b79f5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
TERMS.forEach(w=>w.f=TOPIC[w.t].f);
// 選択肢は同じ項目の用語を優先し、足りなければ同じ分野から。乱数は用語ごとに固定（模試を閉じて再開しても同じ選択肢）
TERMS.forEach(w=>{
  const r=seeded(hash(w.w)),sh=a=>a.map(x=>[r(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
  const pool=sh(TERMS.filter(x=>x!==w&&x.t===w.t)).concat(sh(TERMS.filter(x=>x!==w&&x.t!==w.t&&x.f===w.f)));
  const others=[];for(const x of pool){if(others.length===3)break;if(x.w!==w.w)others.push(x);}
  Q.push({t:w.t,w:1,q:`次の説明に当てはまる用語は？<div class="def">${w.d}</div>`,c:[w.w,...others.map(x=>x.w)],a:0,
    e:`<b>${w.w}</b>：${w.d}<div class="others">${others.map(x=>`<b>${x.w}</b>：${x.d}`).join("<br>")}</div>`});
});
Q.forEach(q=>{q.f=TOPIC[q.t].f;q.id=(q.w?"w":"k")+hash(q.w?q.c[0]:q.q);});
const QID={};Q.forEach(q=>QID[q.id]=q);
