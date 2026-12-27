// 問題データと計算ドリルのテスト
// 使い方: node tests/check.mjs [生成回数]   （既定は 1 パターンあたり 2000 回）
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = p => readFileSync(join(root, p), "utf8");
const RUNS = Number(process.argv[2] || 2000);

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error("  NG: " + msg); } };
const section = name => console.log("■ " + name);

// 乱数を固定して、失敗したときに同じ問題を再現できるようにする
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const math = Object.create(Math);
math.random = mulberry32(20261212);
const ctx = vm.createContext({ Math: math, console });
// index.html と同じ順番でデータを読む
const scripts = [...read("index.html").matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]).filter(p => p !== "js/app.js");
vm.runInContext(scripts.map(read).join("\n") + "\n;globalThis.__ = {FIELDS, TOPICS, TOPIC, Q, QID, TERMS, GENS, fmt};", ctx);
const { FIELDS, TOPICS, TOPIC, Q, QID, TERMS, GENS, fmt } = ctx.__;
new vm.Script(read("js/app.js")); // 画面のコードは文法だけ確かめる
for (const f of ["js/data/f1_ai.js", "js/data/f3_ml.js", "js/data/f4_dl.js", "js/data/f5_elem.js", "js/data/f6_app.js", "js/data/f7_impl.js", "js/data/f9_law.js", "js/data/f10_eth.js"])
  ok(scripts.includes(f), `index.html が ${f} を読んでいない`);

section("分野");
const ids = FIELDS.map(f => f.id);
ok(new Set(ids).size === ids.length, "分野の id が重複している");
ok(FIELDS.reduce((s, f) => s + f.m, 0) === 145, "本番形式の模擬試験の配分の合計が 145 問でない");
for (const f of FIELDS) {
  ok(Q.some(q => q.f === f.id && !q.w), `${f.id}: 知識問題がない`);
  const g = GENS.filter(x => TOPIC[x.t].f === f.id).length;
  ok(f.g === 0 || g >= 1, `${f.id}: 模擬試験に計算問題を ${f.g} 問出すのに、計算ドリルがない`);
  const k = Q.filter(q => q.f === f.id).length;
  ok(k >= (f.m - f.g) * 1.5, `${f.id}: 模擬試験 ${f.m - f.g} 問に対して知識・用語が ${k} 問しかない`);
}

section(`出題範囲の項目 ${TOPICS.length} 個`);
const tids = TOPICS.map(t => t.id);
ok(new Set(tids).size === tids.length, "項目の id が重複している");
for (const t of TOPICS) {
  ok(ids.includes(t.f), `${t.id}: 分野 ${t.f} がない`);
  ok(Array.isArray(t.n) && t.n.length > 0, `${t.id}: 要点がない`);
  const nk = Q.filter(q => q.t === t.id && !q.w).length, nw = TERMS.filter(w => w.t === t.id).length;
  ok(nk >= 3, `${t.id}（${t.name}）: 知識問題が ${nk} 問しかない`);
  ok(nw >= 3, `${t.id}（${t.name}）: 用語が ${nw} 語しかない`);
}

const NK = Q.filter(q => !q.w).length;
section(`知識問題 ${NK} 問・用語 ${TERMS.length} 語`);
const seenQ = new Set(), seenId = new Set();
Q.forEach((q, i) => {
  const at = `${q.w ? "用語" : "知識"}問題（${String(q.w ? q.c[0] : q.q).replace(/<[^>]+>/g, "").slice(0, 24)}…）`;
  ok(TOPIC[q.t] !== undefined, `${at}: 項目 ${q.t} がない`);
  ok(ids.includes(q.f), `${at}: 分野 ${q.f} がない`);
  ok(q.c.length === 4 && new Set(q.c).size === 4, `${at}: 選択肢が4つでないか重複している`);
  // 選択肢は表示のたびに並べ替わるので、解説で「2つ目は…」のように順番で指さない
  ok(!/つ目の選択肢|[2-4]つ目は|最後の選択肢/.test(q.e), `${at}: 解説が選択肢を順番で指している`);
  ok(Number.isInteger(q.a) && q.a >= 0 && q.a < q.c.length, `${at}: 正解の番号が範囲外`);
  ok(q.q.trim() && q.e.trim(), `${at}: 問題文か解説が空`);
  ok(!seenQ.has(q.q), `${at}: 同じ問題文がある`); seenQ.add(q.q);
  ok(typeof q.id === "string" && !seenId.has(q.id), `${at}: id が重複している`); seenId.add(q.id);
  ok(QID[q.id] === q, `${at}: id で引けない`);
  ok(!/undefined|NaN|null/.test(q.q + q.c.join("") + q.e), `${at}: 文字化けした値がある`);
  // HTML のタグの対応（開きっぱなしで画面が崩れないか）
  for (const tag of ["sub", "sup", "b", "div"]) {
    const s = q.q + q.e + q.c.join("");
    ok((s.match(new RegExp(`<${tag}[ >]`, "g")) || []).length === (s.match(new RegExp(`</${tag}>`, "g")) || []).length, `${at}: <${tag}> の閉じ忘れ`);
  }
});
// 知識問題で、正解の選択肢だけ極端に長い（長さで当てられる）ものを見つける
const KQ = Q.filter(q => !q.w), longer = r => KQ.filter(q => q.c[0].length > r * Math.max(...q.c.slice(1).map(c => c.length)));
const giveaway = longer(1.7).filter(q => q.c[0].length > 25);
ok(giveaway.length === 0, `正解だけ極端に長い知識問題が ${giveaway.length} 問: ` + giveaway.slice(0, 5).map(q => q.q.slice(0, 20)).join(" / "));
ok(longer(1.15).length <= KQ.length * 0.2, `正解が他の選択肢より目立って長い知識問題が ${longer(1.15).length} 問（2割以下にする）`);

section("用語");
const words = TERMS.map(w => w.w);
const dup = words.filter((w, i) => words.indexOf(w) !== i);
ok(dup.length === 0, `同じ用語が2回ある: ${dup.join("、")}`);
const defs = TERMS.map(w => w.d);
ok(new Set(defs).size === defs.length, "同じ説明の用語がある");
for (const w of TERMS) {
  ok(TOPIC[w.t] !== undefined, `${w.w}: 項目 ${w.t} がない`);
  // 説明の中に答え（用語そのもの）が書いてあると問題にならない
  const core = w.w.replace(/（.*?）/g, "").replace(/[（）]/g, "");
  ok(!w.d.includes(core), `${w.w}: 説明に用語そのものが入っている`);
  ok(w.d.length >= 12, `${w.w}: 説明が短すぎる`);
}
// 用語の問題の選択肢は、読み込むたびに同じ（模試を閉じて再開しても同じ）
const again = vm.createContext({ Math, console });
vm.runInContext(scripts.filter(p => !p.includes("drills")).map(read).join("\n") + "\n;globalThis.__ = {Q};", again);
const Q2 = again.__.Q;
ok(Q.filter(q => q.w).every((q, i) => JSON.stringify(q.c) === JSON.stringify(Q2.filter(x => x.w)[i].c)), "用語の問題の選択肢が読み込むたびに変わる");

section("模擬試験の配分");
for (const n of [145, 50]) {
  const W = FIELDS.reduce((s, f) => s + f.m, 0), raw = FIELDS.map(f => f.m * n / W), out = raw.map(Math.floor);
  raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).slice(0, n - out.reduce((s, v) => s + v, 0)).forEach(([_, i]) => out[i]++);
  ok(out.reduce((s, v) => s + v, 0) === n, `${n} 問の配分の合計が合わない`);
  FIELDS.forEach((f, i) => ok(Q.filter(q => q.f === f.id).length >= out[i], `${n} 問の模試で ${f.name} の問題が足りない`));
}

let patterns = 0, total = 0;
ok(new Set(GENS.map(g => g.k)).size === GENS.length, "計算パターンの名前が重複している");
for (const g of GENS) {
  patterns++;
  ok(TOPIC[g.t] !== undefined, `${g.k}: 項目 ${g.t} がない`);
  let bad = 0, example = "";
  for (let i = 0; i < RUNS; i++) {
    const q = g.fn(); total++;
    const text = q.q + q.c.join("|") + q.e;
    const good = q.a === 0 && q.c.length === 4 && new Set(q.c).size === 4 &&
      !/NaN|undefined|Infinity|null/.test(text) && q.gen === true;
    if (!good) { bad++; example ||= JSON.stringify(q.c) + " " + q.q.slice(0, 50); }
  }
  ok(bad === 0, `${g.k}: ${RUNS} 回中 ${bad} 回おかしい 例 ${example}`);
}
section(`計算ドリル ${patterns} パターン × ${RUNS} 回 = ${total} 問`);

section("計算の答えの検算");
const pickQ = (k, re) => { const g = GENS.find(x => x.k === k); for (let i = 0; i < 500; i++) { const q = g.fn(); const m = q.q.match(re); if (m) return [q, m]; } return [null, null]; };
// 畳み込みの出力サイズを別の式で確かめる
for (let i = 0; i < 300; i++) {
  const q = GENS.find(x => x.k === "conv_out").fn();
  const [, H, K, P, S] = q.q.match(/(\d+)×\d+ の入力に、(\d+)×\d+ のフィルタ、パディング (\d+)、ストライド (\d+)/).map(Number);
  let n = 0; for (let x = -P; x + K <= H + P; x += S) n++;
  ok(Number(q.c[0]) === n, `畳み込みの出力サイズ ${q.c[0]} が数え上げ ${n} と違う`);
}
for (let i = 0; i < 300; i++) {
  const q = GENS.find(x => x.k === "ev_precision").fn();
  const nums = [...q.q.matchAll(/<td>(\d+)<\/td>/g)].map(m => Number(m[1])), [tp, fn, fp] = nums;
  ok(q.c[0] === fmt(tp / (tp + fp), 3), "適合率の答えが違う");
}
{ const [q] = pickQ("entropy", /\(1\/2, 1\/2\)/); if (q) ok(q.c[0] === "1.00ビット", "公平なコインのエントロピーが 1 ビットでない"); }
{ const [q, m] = pickQ("bayes", /有病率は 1%。検査は病気の人の 99% を陽性と判定し、病気でない人の 5%/); if (q) ok(q.c[0] === fmt(0.0099 / (0.0099 + 0.99 * 0.05), 3), "ベイズの計算が違う"); }

section("オフライン用のファイル");
const sw = read("sw.js");
const files = [...sw.matchAll(/"\.\/([^"]*)"/g)].map(m => m[1]).filter(Boolean);
for (const p of files) ok(existsSync(join(root, p)), `sw.js の ${p} がない`);
for (const p of scripts.concat(["js/app.js"])) ok(files.includes(p), `sw.js に ${p} が入っていない（オフラインで開けない）`);
const manifest = JSON.parse(read("manifest.webmanifest"));
for (const ic of manifest.icons) ok(existsSync(join(root, ic.src)), `manifest の ${ic.src} がない`);
for (const m of read("index.html").matchAll(/(?:href|src)="([^"]+)"/g)) ok(existsSync(join(root, m[1])), `index.html の ${m[1]} がない`);

// 新しい版に切り替わるとき、自分の古い保存分だけを消し、ほかのアプリの保存分には触らない
{
  const on = {}, now = sw.match(/const CACHE = "([^"]+)"/)[1], old = now.replace(/v\d+$/, "v0"), store = new Set([now, old, "other-app-v1"]);
  new Function("self", "caches", sw)({ addEventListener: (k, f) => { on[k] = f; }, clients: { claim() {} } }, { keys: async () => [...store], delete: async k => store.delete(k) });
  let done; on.activate({ waitUntil: p => { done = p; } }); await done;
  ok(store.has(now) && store.has("other-app-v1") && !store.has(old), "sw.js：ほかのアプリの保存分を消しているか、自分の古い保存分が残っている");
}

console.log(failed ? `\n失敗 ${failed} 件` : "\nすべて OK");
process.exit(failed ? 1 : 0);
