// 計算ドリル：数値を毎回変えて問題を作る。答えはここで計算する
// add(項目, パターン名, 作る関数)。作る関数は {q, c, a:0, e, gen:true} を返す（c[0] が正解。表示のときに並べ替える）
const ri=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const sum=a=>a.reduce((s,v)=>s+v,0);
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function fmt(v,d){if(d===undefined)d=2;let s=(Math.round(v*Math.pow(10,d))/Math.pow(10,d)).toFixed(d);if(/^-0\.?0*$/.test(s))s=s.slice(1);return s.replace("-","−");}
// 数値の選択肢（ans 正解、wr よくある誤答、d 小数の桁、u 単位）。足りない分は正解の近くの値で埋める
function mk(q,ans,wr,e,d,u){
  u=u||"";const F=v=>fmt(v,d)+u;const c=[F(ans)];
  for(const w of wr){if(!isFinite(w))continue;const s=F(w);if(!c.includes(s))c.push(s);if(c.length===4)break;}
  let t=0;while(c.length<4&&t<300){t++;const k=(Math.random()<.5?-1:1)*(0.1+Math.random()*0.5);const v=Math.abs(ans)<1e-9?k:ans*(1+k);const s=F(v);if(!c.includes(s))c.push(s);}
  return {q,c,a:0,e,gen:true};
}
// 文字列の選択肢
function mkS(q,ans,wr,e){const c=[ans];for(const w of wr){if(!c.includes(w))c.push(w);if(c.length===4)break;}return {q,c,a:0,e,gen:true};}
function tbl(head,rows){return `<table class="qt"><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;}
const GENS=[];
const add=(t,k,fn)=>GENS.push({t,k,fn});
const cm=(tp,fn,fp,tn)=>tbl(["","予測：陽性","予測：陰性"],[["実際：陽性",tp,fn],["実際：陰性",fp,tn]]);
const big=n=>n.toLocaleString("en-US");

// ---- 機械学習の評価 ----
add("m_eval","ev_precision",()=>{const tp=ri(20,90),fp=ri(5,40),fn=ri(5,40),tn=ri(50,200),ans=tp/(tp+fp);
 return mk(`次の混同行列で、適合率（Precision）は？${cm(tp,fn,fp,tn)}`,ans,[tp/(tp+fn),(tp+tn)/(tp+fp+fn+tn),tn/(tn+fp)],
 `適合率 = TP/(TP+FP) = ${tp}/(${tp}+${fp}) ≈ ${fmt(ans,3)}。陽性と予測した ${tp+fp} 件のうち当たっていた割合。TP/(TP+FN) = ${fmt(tp/(tp+fn),3)} は再現率。`,3);});
add("m_eval","ev_recall",()=>{const tp=ri(20,90),fp=ri(5,40),fn=ri(5,40),tn=ri(50,200),ans=tp/(tp+fn);
 return mk(`次の混同行列で、再現率（Recall）は？${cm(tp,fn,fp,tn)}`,ans,[tp/(tp+fp),(tp+tn)/(tp+fp+fn+tn),fn/(tp+fn)],
 `再現率 = TP/(TP+FN) = ${tp}/(${tp}+${fn}) ≈ ${fmt(ans,3)}。実際に陽性の ${tp+fn} 件のうち見つけられた割合。`,3);});
add("m_eval","ev_f1",()=>{let p,r;do{p=pick([0.5,0.6,0.75,0.8,0.9]);r=pick([0.4,0.5,0.6,0.7,0.8]);}while(Math.abs(p-r)<0.15);const ans=2*p*r/(p+r);
 return mk(`適合率が ${p}、再現率が ${r} のとき、F値は？`,ans,[(p+r)/2,p*r,Math.sqrt(p*r)],
 `F値 = 2×適合率×再現率 /(適合率+再現率) = 2×${p}×${r}/(${p}+${r}) ≈ ${fmt(ans,3)}。単純な平均 ${fmt((p+r)/2,3)} ではない（調和平均）。`,3);});
add("m_eval","ev_acc",()=>{const tp=ri(10,60),fp=ri(5,40),fn=ri(5,40),tn=ri(100,400),N=tp+fp+fn+tn,ans=(tp+tn)/N;
 return mk(`次の混同行列で、正解率（Accuracy）は？${cm(tp,fn,fp,tn)}`,ans,[tp/(tp+fp),tp/(tp+fn),tn/(tn+fp)],
 `正解率 =(TP+TN)/全体 =(${tp}+${tn})/${N} ≈ ${fmt(ans,3)}。`,3);});
add("m_eval","ev_fpr",()=>{const tp=ri(20,90),fp=ri(5,60),fn=ri(5,40),tn=ri(50,200),ans=fp/(fp+tn);
 return mk(`次の混同行列で、偽陽性率（ROC曲線の横軸）は？${cm(tp,fn,fp,tn)}`,ans,[tn/(fp+tn),fp/(tp+fp),fn/(tp+fn)],
 `偽陽性率 = FP/(FP+TN) = ${fp}/(${fp}+${tn}) ≈ ${fmt(ans,3)}。実際は陰性なのに陽性と誤った割合で、1 − 特異度 に等しい。`,3);});
add("m_eval","ev_rmse",()=>{const n=4,y=Array.from({length:n},()=>ri(5,20)),d=Array.from({length:n},()=>pick([-3,-2,-1,1,2,3])),p=y.map((v,i)=>v+d[i]),mse=sum(d.map(x=>x*x))/n,which=pick(["MSE","RMSE","MAE"]);
 const mae=sum(d.map(Math.abs))/n,ans=which==="MSE"?mse:which==="RMSE"?Math.sqrt(mse):mae;
 return mk(`${tbl(["","1","2","3","4"],[["実際の値",...y],["予測値",...p]])}このときの ${which==="MSE"?"平均二乗誤差（MSE）":which==="RMSE"?"二乗平均平方根誤差（RMSE）":"平均絶対誤差（MAE）"}は？`,ans,[mse,Math.sqrt(mse),mae,sum(d.map(x=>x*x))].filter(v=>Math.abs(v-ans)>1e-9),
 `誤差は ${d.map(x=>fmt(x,0)).join(", ")}。MSE = (${d.map(x=>x*x).join("+")})/${n} = ${fmt(mse,2)}、RMSE = √MSE ≈ ${fmt(Math.sqrt(mse),2)}、MAE = (${d.map(Math.abs).join("+")})/${n} = ${fmt(mae,2)}。`,2);});
// ---- 強化学習 ----
add("m_rl","rl_return",()=>{const g=pick([0.5,0.8,0.9]),r=[ri(1,5),ri(1,5),ri(1,10)],ans=r[0]+g*r[1]+g*g*r[2];
 return mk(`割引率 γ = ${g} のとき、今後 ${r.join("、")} の順に報酬が得られる（その後は 0）。現在から見た割引累積報酬（収益）は？`,ans,[sum(r),r[0]+g*r[1]+g*r[2],g*r[0]+g*g*r[1]+g**3*r[2]],
 `G = r₁ + γr₂ + γ²r₃ = ${r[0]} + ${g}×${r[1]} + ${g}²×${r[2]} = ${fmt(ans,2)}。最初の報酬には割引がかからない。`,2);});
add("m_rl","rl_q",()=>{const a=pick([0.1,0.2,0.5]),g=pick([0.9,0.8]),q=ri(1,10),r=ri(-2,5),mx=ri(1,10),ans=q+a*(r+g*mx-q);
 return mk(`Q学習で、現在の Q(s,a) = ${q}、得られた報酬 r = ${r}、次の状態での最大の Q 値 = ${mx}、学習率 α = ${a}、割引率 γ = ${g} のとき、更新後の Q(s,a) は？`,ans,[q+a*(r+mx-q),r+g*mx,q+(r+g*mx-q)],
 `Q ← Q + α(r + γ·maxQ′ − Q) = ${q} + ${a}×(${r} + ${g}×${mx} − ${q}) = ${q} + ${a}×${fmt(r+g*mx-q,2)} = ${fmt(ans,2)}。`,2);});
// ---- 教師あり・教師なし ----
add("m_sup","knn",()=>{const k=pick([3,5]),n=7;let d,cls,ans;
 for(let t=0;t<50;t++){d=shuffle([1,2,3,4,5,6,7,8,9,10,11,12]).slice(0,n).map(v=>v/2);cls=Array.from({length:n},()=>pick(["A","B"]));
  const near=d.map((v,i)=>[v,cls[i]]).sort((x,y)=>x[0]-y[0]).slice(0,k),na=near.filter(x=>x[1]==="A").length;ans=na>k/2?"A":"B";
  const all=cls.filter(c=>c==="A").length>n/2?"A":"B",nearest=near[0][1];if(all!==ans||nearest!==ans)break;}
 const near=d.map((v,i)=>[v,cls[i]]).sort((x,y)=>x[0]-y[0]).slice(0,k);
 return mkS(`新しいデータと、7件の学習データとの距離・クラスは次のとおり。k近傍法（k = ${k}）で予測されるクラスは？${tbl(["距離",...d.map(v=>fmt(v,1))],[["クラス",...cls]])}`,
 `クラス ${ans}`,[`クラス ${ans==="A"?"B":"A"}`,"決められない","クラス A と B の両方"],
 `距離が近い順に ${k} 件：${near.map(x=>`${fmt(x[0],1)}(${x[1]})`).join("、")}。多数決で ${ans}。全体の多数決や、いちばん近い1件だけで決めるのではない。`);});
add("m_unsup","kmeans",()=>{const C={A:[ri(0,3),ri(0,3)],B:[ri(6,9),ri(0,3)],C:[ri(2,7),ri(6,9)]};let p,ds,ans;
 for(let t=0;t<50;t++){p=[ri(0,9),ri(0,9)];ds=Object.entries(C).map(([k,c])=>[k,(p[0]-c[0])**2+(p[1]-c[1])**2]).sort((x,y)=>x[1]-y[1]);if(ds[0][1]<ds[1][1])break;}
 ans=ds[0][0];
 return mkS(`k-means 法で、重心が A(${C.A})、B(${C.B})、C(${C.C}) のとき、点 P(${p}) が割り当てられるのは？（ユークリッド距離）`,`重心 ${ans}`,["A","B","C"].filter(x=>x!==ans).map(x=>`重心 ${x}`).concat(["どれにも割り当てない"]),
 `距離の2乗は ${["A","B","C"].map(k=>`${k}：${ds.find(x=>x[0]===k)[1]}`).join("、")}。最も近い重心 ${ans} に割り当てる。`);});
// ---- 最適化・ネットワーク ----
add("d_opt","iterations",()=>{const N=pick([6000,10000,12000,50000,60000]),B=pick([32,50,100,200,250]),E=pick([5,10,20]),per=Math.ceil(N/B),ans=per*E;
 return mk(`訓練データ ${big(N)} 件、バッチサイズ ${B}、エポック数 ${E} で学習する。重みの更新（イテレーション）は全部で何回？（端数のバッチも1回と数える）`,ans,[per,N*E,Math.ceil(N/E),E*B],
 `1エポックのイテレーション数 = ${big(N)} ÷ ${B}${N%B?` → 切り上げて`:" ="} ${per}。${E} エポックで ${per}×${E} = ${big(ans)} 回。`,0,"回");});
add("d_opt","gd_update",()=>{const w=pick([0.5,1,1.5,2,-1]),g=pick([-4,-2,-1,1,2,3,4]),eta=pick([0.01,0.05,0.1,0.5]),ans=w-eta*g;
 return mk(`勾配降下法で、重み w = ${w}、その点での誤差の勾配 ∂L/∂w = ${g}、学習率 η = ${eta} のとき、更新後の w は？`,ans,[w+eta*g,w-g,eta*g],
 `w ← w − η·∂L/∂w = ${w} − ${eta}×(${g}) = ${fmt(ans,3)}。勾配と逆の方向に動かす。`,3);});
add("d_nn","mlp_params",()=>{const L=[pick([4,8,10,16,784]),pick([16,32,64,100]),pick([8,16,32]),pick([2,3,10])];
 const ans=sum([0,1,2].map(i=>(L[i]+1)*L[i+1])),nob=sum([0,1,2].map(i=>L[i]*L[i+1]));
 return mk(`入力 ${L[0]}・隠れ層 ${L[1]}・隠れ層 ${L[2]}・出力 ${L[3]} ユニットの全結合ネットワーク（各層にバイアスあり）の重みとバイアスの総数は？`,ans,[nob,ans+L[3],sum(L)],
 `各層 (入力数+1)×出力数 を足す：${[0,1,2].map(i=>`(${L[i]}+1)×${L[i+1]}`).join(" + ")} = ${big(ans)}。バイアスを忘れると ${big(nob)}。`,0);});
add("d_act","sigmoid_grad",()=>{const p=pick([0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9]),ans=p*(1-p);
 return mk(`シグモイド関数の出力が σ(x) = ${p} のとき、その点での微分 σ′(x) は？`,ans,[1-p,p,1-p*p],
 `σ′(x) = σ(x)(1 − σ(x)) = ${p}×${fmt(1-p,1)} = ${fmt(ans,2)}。最大値は σ(x)=0.5 のときの 0.25。`,2);});
add("d_act","softmax",()=>{const z=shuffle([pick([1,2,3]),pick([0,1]),0]).map(Number),e=z.map(Math.exp),s=sum(e),i=z.indexOf(Math.max(...z)),ans=e[i]/s;
 return mk(`出力層の値が (${z.join(", ")}) のとき、ソフトマックス関数で計算した最大のクラスの確率は？（e ≈ 2.718）`,ans,[z[i]/sum(z),1/z.length,Math.max(...z)/sum(z.map(Math.abs))||0.5],
 `exp(z) は (${e.map(v=>fmt(v,3)).join(", ")})、合計 ${fmt(s,3)}。最大のクラスは ${fmt(e[i],3)}/${fmt(s,3)} ≈ ${fmt(ans,3)}。値そのものの割合ではなく指数をとってから割合にする。`,3);});
add("d_reg","dropout",()=>{const n=pick([100,200,256,500,1000]),p=pick([0.2,0.25,0.5]),ans=n*(1-p);
 return mk(`ユニット数 ${n} の層にドロップアウト率 ${p} のドロップアウトを適用する。学習時に有効になっているユニットは平均で何個？`,ans,[n*p,n,n*(1-p)/2],
 `ドロップアウト率は無効にする割合。有効なのは ${n}×(1 − ${p}) = ${fmt(ans,0)} 個。推論時はすべてのユニットを使う。`,0,"個");});
add("d_loss","cross_entropy",()=>{const k=pick([1,2,3]),p=1/2**k,ans=k*0.693;
 return mk(`分類で、正解クラスに対するモデルの予測確率が ${["","1/2","1/4","1/8"][k]} のとき、交差エントロピー誤差 −log p は？（log は自然対数、log 2 ≈ 0.693）`,ans,[p,k,1-p],
 `−log(1/${2**k}) = log ${2**k} = ${k}×log 2 ≈ ${fmt(ans,3)}。予測確率が 1 に近いほど誤差は 0 に近づく。`,3);});
// ---- 畳み込み ----
add("e_conv","conv_out",()=>{let H,K,P,S;do{H=pick([28,32,64,224,227,96]);K=pick([3,5,7,11]);P=pick([0,1,2,3]);S=pick([1,2,4]);}while((H+2*P-K)%S!==0||(H+2*P-K)<0);
 const ans=(H+2*P-K)/S+1;
 return mk(`縦横 ${H}×${H} の入力に、${K}×${K} のフィルタ、パディング ${P}、ストライド ${S} で畳み込みを行う。出力の縦（横）のサイズは？`,ans,[(H-K)/S+1,(H+P-K)/S+1,(H+2*P-K)/S,H-K+1],
 `(入力 + 2×パディング − フィルタ) ÷ ストライド + 1 =(${H} + ${2*P} − ${K}) ÷ ${S} + 1 = ${ans}。`,0);});
add("e_conv","conv_params",()=>{const K=pick([1,3,5]),C=pick([1,3,16,32,64]),F=pick([8,16,32,64,128]),ans=(K*K*C+1)*F;
 return mk(`入力チャンネル数 ${C} に対し、${K}×${K} のフィルタを ${F} 枚使う畳み込み層（各フィルタにバイアス1つ）のパラメータ数は？`,ans,[K*K*C*F,(K*K+1)*F,K*K*F],
 `(${K}×${K}×${C} + 1)×${F} = ${big(ans)}。フィルタは入力の全チャンネル分の重みを持つ。バイアスを忘れると ${big(K*K*C*F)}。`,0);});
add("e_conv","fc_params",()=>{const a=pick([128,256,512,784,1024]),b=pick([10,64,100,128,256]),ans=(a+1)*b;
 return mk(`入力 ${a} ユニット、出力 ${b} ユニットの全結合層（バイアスあり）のパラメータ数は？`,ans,[a*b,a+b,(b+1)*a],
 `(入力数 + 1)×出力数 =(${a}+1)×${b} = ${big(ans)}。+1 はバイアスの分。`,0);});
add("e_conv","pool_out",()=>{let H,K,S;do{H=pick([8,12,16,24,28,32,56]);K=pick([2,3]);S=pick([2,3]);}while((H-K)%S!==0);const ans=(H-K)/S+1;
 return mk(`縦横 ${H}×${H}、チャンネル数 ${pick([16,32,64])} の特徴マップに、${K}×${K}・ストライド ${S}（パディングなし）の最大値プーリングを行う。出力の縦（横）のサイズは？`,ans,[H/S,H-K+1,H/K],
 `(${H} − ${K}) ÷ ${S} + 1 = ${ans}。プーリングはチャンネルごとに行うので、チャンネル数は変わらない。`,0);});
add("e_conv","receptive",()=>{const n=pick([2,3,4,5]),k=pick([3,5]),ans=1+n*(k-1);
 return mk(`${k}×${k}・ストライド 1 の畳み込み層を ${n} 層重ねたとき、最後の層の1つのユニットが見ている入力の範囲（受容野）の一辺は？`,ans,[n*k,k+n,k**n],
 `1層ごとに受容野は ${k-1} ずつ広がるので 1 + ${n}×${k-1} = ${ans}。例えば 3×3 を2層重ねると 5×5 と同じ範囲を見られる。`,0,"画素");});
add("e_attn","head_dim",()=>{const d=pick([256,512,768,1024]),h=pick([4,8,12,16].filter(x=>d%x===0)),ans=d/h;
 return mk(`Transformer で、埋め込みの次元 d<sub>model</sub> = ${d}、ヘッド数 ${h} の Multi-Head Attention を使う。1つのヘッドの Query・Key の次元は（通常の設計で）いくつ？`,ans,[d,d*h,h],
 `各ヘッドは d<sub>model</sub> をヘッド数で分けた ${d}/${h} = ${ans} 次元で計算し、最後に連結して元の次元に戻す。内積は √${ans} ≈ ${fmt(Math.sqrt(ans),1)} で割る。`,0);});
// ---- 応用（軽量化・物体検出） ----
add("p_light","quant_mem",()=>{const P=pick([1,3,7,8,13,70]),from=pick([32,16]),to=pick([8,4].filter(x=>x<from)),ans=P*to/8;
 return mk(`パラメータ数 ${P}0億（${P}×10⁹）のモデルを、${from}bit から ${to}bit に量子化した。重みだけを保存するのに必要なメモリはおよそ何GB？（1GB = 10⁹ バイト）`,ans,[P*from/8,P*to,P*to/16],
 `1パラメータ ${to}bit = ${to/8} バイト。${P}×10⁹ × ${to/8} = ${fmt(ans,1)}×10⁹ バイト ≈ ${fmt(ans,1)}GB。${from}bit のままなら ${fmt(P*from/8,1)}GB。`,1,"GB");});
add("p_det","iou",()=>{let a,b,inter;do{const x=ri(0,4),y=ri(0,4);a=[x,y,x+ri(3,6),y+ri(3,6)];const u=ri(1,6),v=ri(1,6);b=[u,v,u+ri(3,6),v+ri(3,6)];
  inter=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));}while(inter===0);
 const A=(a[2]-a[0])*(a[3]-a[1]),B=(b[2]-b[0])*(b[3]-b[1]),ans=inter/(A+B-inter);
 return mk(`物体検出で、正解の枠が左上 (${a[0]}, ${a[1]})・右下 (${a[2]}, ${a[3]})、予測の枠が左上 (${b[0]}, ${b[1]})・右下 (${b[2]}, ${b[3]}) のとき、IoU は？`,ans,[inter/(A+B),inter/Math.max(A,B),inter/Math.min(A,B)],
 `正解の面積 ${A}、予測の面積 ${B}、重なり ${inter}。IoU = 重なり ÷(合わせた面積）= ${inter} ÷(${A}+${B}−${inter}) ≈ ${fmt(ans,3)}。`,3);});
// ---- 数理・統計 ----
add("x_calc","partial",()=>{const a=ri(1,4),b=ri(1,4),c=ri(1,5),x=ri(1,3),y=ri(1,3),v=pick(["x","y"]);
 const ans=v==="x"?2*a*x*y+b*y*y:a*x*x+2*b*x*y+c;
 return mk(`f(x, y) = ${a===1?"":a}x²y + ${b===1?"":b}xy² + ${c}y を ${v} で偏微分した値の、(x, y) = (${x}, ${y}) での値は？`,ans,
 v==="x"?[a*x*x+2*b*x*y+c,2*a*x*y+b*y*y+c,a*x*y+b*y*y]:[2*a*x*y+b*y*y,a*x*x+2*b*x*y,a*x*x+b*x*y+c],
 v==="x"?`y を定数とみなして x で微分：∂f/∂x = ${2*a}xy + ${b}y²。(${x}, ${y}) を代入して ${2*a}×${x}×${y} + ${b}×${y*y} = ${ans}。`:`x を定数とみなして y で微分：∂f/∂y = ${a}x² + ${2*b}xy + ${c}。(${x}, ${y}) を代入して ${a}×${x*x} + ${2*b}×${x}×${y} + ${c} = ${ans}。`,0);});
add("x_calc","chain",()=>{let a,b,n,x,u;do{a=ri(2,4);b=pick([-3,-2,-1,1,2,3]);n=pick([2,3]);x=ri(0,2);u=a*x+b;}while(Math.abs(u)<2);const ans=n*u**(n-1)*a;
 return mk(`y = (${a}x ${b<0?"−":"+"} ${Math.abs(b)})${n===2?"²":"³"} を x で微分した値の、x = ${x} での値は？`,ans,[n*u**(n-1),u**n,n*a*x**(n-1)],
 `連鎖律：u = ${a}x${b<0?"−":"+"}${Math.abs(b)} とおくと dy/dx = ${n}u${n===3?"²":""}×${a}。x = ${x} で u = ${u}、${n}×${u}${n===3?"²":""}×${a} = ${ans}。中の微分（×${a}）を忘れないこと。`,0);});
add("x_calc","cosine",()=>{let p,q;do{p=[ri(-3,4),ri(-3,4)];q=[ri(-3,4),ri(-3,4)];}while(!(p[0]||p[1])||!(q[0]||q[1]));
 const dot=p[0]*q[0]+p[1]*q[1],np=Math.hypot(...p),nq=Math.hypot(...q),ans=dot/(np*nq);
 return mk(`ベクトル a = (${p.join(", ")}) と b = (${q.join(", ")}) のコサイン類似度は？`,ans,[dot,dot/(np+nq),dot/(np*np)],
 `内積 = ${p[0]}×${q[0]} + ${p[1]}×${q[1]} = ${dot}。|a| = √${p[0]**2+p[1]**2} ≈ ${fmt(np,3)}、|b| = √${q[0]**2+q[1]**2} ≈ ${fmt(nq,3)}。${dot} ÷(${fmt(np,3)}×${fmt(nq,3)}) ≈ ${fmt(ans,3)}。`,3);});
add("x_calc","distance",()=>{const p=[ri(0,6),ri(0,6)],q=[ri(0,9),ri(0,9)],dx=Math.abs(p[0]-q[0]),dy=Math.abs(p[1]-q[1]);if(!dx&&!dy)q[0]+=3;
 const DX=Math.abs(p[0]-q[0]),DY=Math.abs(p[1]-q[1]),w=pick(["ユークリッド","マンハッタン"]),eu=Math.hypot(DX,DY),mh=DX+DY,ans=w==="ユークリッド"?eu:mh;
 return mk(`点 A(${p.join(", ")}) と点 B(${q.join(", ")}) の${w}距離は？`,ans,[w==="ユークリッド"?mh:eu,Math.max(DX,DY),DX*DX+DY*DY].filter(v=>Math.abs(v-ans)>1e-9),
 `座標の差は ${DX} と ${DY}。ユークリッド距離 = √(${DX}²+${DY}²) ≈ ${fmt(eu,2)}、マンハッタン距離 = ${DX}+${DY} = ${mh}。`,2);});
add("x_calc","matshape",()=>{const [m,n,k]=shuffle([2,3,4,5,6]).slice(0,3);
 return mkS(`(${m}×${n}) の行列と (${n}×${k}) の行列の積は、何行何列の行列になる？`,`${m}行${k}列`,[`${n}行${n}列`,`${k}行${m}列`,`${m}行${n}列`,`${m*n}行${k}列`],
 `(m×n)(n×k) = (m×k)。左の列数 ${n} と右の行数 ${n} が一致するので計算でき、結果は ${m}行${k}列。`);});
add("x_stat","bayes",()=>{const pre=pick([0.01,0.02,0.05,0.1]),se=pick([0.9,0.95,0.99]),sp=pick([0.9,0.95,0.98]),tp=pre*se,fp=(1-pre)*(1-sp),ans=tp/(tp+fp);
 return mk(`ある病気の有病率は ${pre*100}%。検査は病気の人の ${se*100}% を陽性と判定し、病気でない人の ${fmt((1-sp)*100,0)}% を誤って陽性と判定する。陽性と判定された人が実際に病気である確率は？`,ans,[se,pre,1-fp],
 `P(病気|陽性) = ${pre}×${se} ÷(${pre}×${se} + ${fmt(1-pre,2)}×${fmt(1-sp,2)}) = ${fmt(tp,4)} ÷ ${fmt(tp+fp,4)} ≈ ${fmt(ans,3)}。有病率が低いと、検査の精度が高くても陽性の多くは誤り（偽陽性）になる。`,3);});
add("x_stat","expect",()=>{const v=[0,pick([10,50,100]),pick([500,1000])],p=[null,pick([0.2,0.1,0.3]),pick([0.01,0.02,0.05])];p[0]=1-p[1]-p[2];const ans=v[1]*p[1]+v[2]*p[2];
 return mk(`くじの賞金と確率が次のとき、賞金の期待値は？${tbl(["賞金（円）",...v],[["確率",...p.map(x=>fmt(x,2))]])}`,ans,[sum(v)/3,v[1]*p[1],v[2]*p[2]],
 `期待値 = Σ 賞金×確率 = 0×${fmt(p[0],2)} + ${v[1]}×${p[1]} + ${v[2]}×${p[2]} = ${fmt(ans,1)} 円。`,1,"円");});
add("x_stat","scaling",()=>{const w=pick(["z","mm"]);
 if(w==="z"){const m=ri(40,70),s=pick([5,10,15,20]),z=pick([-2,-1.5,-1,-0.5,0.5,1,1.5,2]),x=m+s*z;
  return mk(`平均 ${m}、標準偏差 ${s} のデータで、値 ${fmt(x,1)} を標準化（z = (x − 平均)/標準偏差）した値は？`,z,[(x-m),x/s,(x-m)/(s*s)],`z = (${fmt(x,1)} − ${m})/${s} = ${fmt(z,2)}。`,2);}
 const mn=ri(0,20),mx=mn+pick([40,50,80,100]),x=ri(mn+1,mx-1),ans=(x-mn)/(mx-mn);
 return mk(`最小値 ${mn}、最大値 ${mx} のデータで、値 ${x} を最小値0・最大値1に正規化した値は？`,ans,[x/mx,(x-mn)/mx,(mx-x)/(mx-mn)],`(x − 最小)/(最大 − 最小) = (${x} − ${mn})/(${mx} − ${mn}) ≈ ${fmt(ans,3)}。`,3);});
add("x_info","entropy",()=>{const D=pick([[1/2,1/2],[1/2,1/4,1/4],[1/4,1/4,1/4,1/4],[1/2,1/4,1/8,1/8],[1/8,1/8,1/8,1/8,1/2]]),ans=-sum(D.map(p=>p*Math.log2(p))),lab=p=>`1/${Math.round(1/p)}`;
 return mk(`確率が (${D.map(lab).join(", ")}) の分布のエントロピーは何ビット？（H = −Σ p log₂ p）`,ans,[D.length/2,Math.log2(D.length)+0.5,-sum(D.map(p=>Math.log2(p)))/D.length*2].filter(v=>Math.abs(v-ans)>1e-9),
 `${D.map(p=>`${lab(p)}×${Math.round(-Math.log2(p))}`).join(" + ")} = ${fmt(ans,2)} ビット。確率 1/2ⁿ の事象の情報量は n ビット。`,2,"ビット");});
add("x_info","gini",()=>{const a=ri(1,9),b=ri(1,9),c=pick([0,ri(1,6)]),n=a+b+c,P=[a,b,c].filter(Boolean).map(v=>v/n),ans=1-sum(P.map(p=>p*p));
 return mk(`決定木のあるノードに、クラス A が ${a} 件・B が ${b} 件${c?`・C が ${c} 件`:""}ある。このノードのジニ不純度は？`,ans,[sum(P.map(p=>p*p)),1-Math.max(...P),-sum(P.map(p=>p*Math.log2(p)))],
 `ジニ不純度 = 1 − Σp² = 1 − (${[a,b,c].filter(Boolean).map(v=>`(${v}/${n})²`).join(" + ")}) ≈ ${fmt(ans,3)}。1つのクラスだけなら 0。`,3);});
add("x_info","info",()=>{const k=pick([1,2,3,4,5,6]),ans=k;
 return mk(`確率 1/${2**k} で起きる事象が起きたと知ったときの情報量は何ビット？（情報量 = −log₂ p）`,ans,[2**k,k+1,2*k,k-1,k+2],`−log₂(1/${2**k}) = log₂ ${2**k} = ${k} ビット。起きにくい事象ほど情報量は大きい。`,0,"ビット");});

// 出題：fid（分野）または tid（項目）で絞る。pool を渡すとその中から選ぶ
function genOne(o){o=o||{};let L=GENS;if(o.tid)L=GENS.filter(g=>g.t===o.tid);else if(o.fid)L=GENS.filter(g=>TOPIC[g.t].f===o.fid);if(o.pool)L=o.pool;
 const g=pick(L),q=g.fn();q.t=g.t;q.f=TOPIC[g.t].f;q.k=g.k;q.id="g";return q;}
