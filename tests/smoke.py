"""スマホ幅のブラウザーで開き、練習・範囲チェック・模擬試験・用語集・電卓・記録の引き継ぎ・オフライン起動まで通るか確かめる。

使い方: pip install playwright && playwright install chromium
        python3 tests/smoke.py            （CHROME_PATH で使うブラウザーを指定できる）
"""
import functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
handler = functools.partial(Quiet, directory=ROOT)
server = socketserver.TCPServer(("127.0.0.1", 0), handler)
port = server.server_address[1]
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://localhost:{port}/"
KEY = "gkentei_v1"

failed = []
def check(cond, msg):
    print(("  OK  " if cond else "  NG  ") + msg)
    if not cond: failed.append(msg)

with sync_playwright() as p:
    opts = {"executable_path": os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}
    browser = p.chromium.launch(**opts)
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    stored = lambda k: page.evaluate(f"Object.keys((JSON.parse(localStorage.getItem('{KEY}'))||{{}}).{k}||{{}}).length")

    page.goto(url)
    check(page.locator(".fbox").count() == 10, "学習ホームに 10 分野が並ぶ")
    page.evaluate("navigator.serviceWorker.ready")
    time.sleep(1)

    # 知識・用語・計算
    page.click("#home >> text=知識10問")
    check("（知識）" in page.locator("#quiz .meta").inner_text(), "知識10問は知識問題が出る")
    page.click("#quiz .choice >> nth=0")
    check(page.locator("#quiz .exp").count() == 1, "答えると解説が出る")
    for _ in range(9):
        page.click("#nx"); page.click("#quiz .choice >> nth=0")
    page.click("#nx")
    check(page.locator("#quiz .score").inner_text().endswith("/ 10"), "10 問解くと結果が出る")
    page.click("#quiz >> text=戻る")

    page.click("#home >> text=用語10問")
    check(page.locator("#quiz .def").count() == 1 and "（用語）" in page.locator("#quiz .meta").inner_text(), "用語10問は説明から用語を当てる問題が出る")
    page.click('#quiz .choice[data-i="1"]')
    check(page.locator("#quiz .exp .others").count() == 1, "用語の問題はほかの選択肢の説明も出る")
    page.click("#quiz >> text=やめる")

    page.click(".fbox >> nth=4 >> .fbtn >> nth=1")
    check("（計算）" in page.locator("#quiz .meta").inner_text() and page.evaluate("set[0].f") == "elem", "分野別の計算ドリルが開く")
    page.click("#quiz .choice >> nth=1")
    check(page.locator("#quiz .choice.ok").count() == 1, "計算ドリルで正解の選択肢が示される")
    page.click("#quiz >> text=やめる")
    check(page.locator(".fbox >> nth=0 >> .fbtn").count() == 1, "計算問題のない分野には計算ボタンを出さない")

    # 未回答・間違い
    un_before = page.evaluate("cntUn(lists({}))")
    wr = page.evaluate("cntWr(lists({}))")
    check(wr > 0, "間違えた問題が数えられる")
    check(un_before == page.evaluate("Q.length+GENS.length") - stored("st") - stored("gp"), "未回答の数が解いた数と合う")
    page.click("#home .cnt >> nth=1")
    n = int(page.locator("#quiz .meta span >> nth=1").inner_text().split("/")[1])
    check(n == min(20, wr), f"間違いだけで {wr} 問（最大20）が出る")
    for i in range(n):
        page.click('#quiz .choice[data-i="0"]'); page.click("#nx")
    check(page.evaluate("cntWr(lists({}))") == max(0, wr - 20), "正解すると間違えた問題から外れる")
    page.click("#quiz >> text=戻る")
    un_before = page.evaluate("cntUn(lists({}))")
    page.click(".fbox >> nth=8 >> .chip >> nth=0")
    check(page.evaluate("set.every(q=>q.f==='law')"), "分野ごとに未回答だけ解ける")
    page.click('#quiz .choice[data-i="0"]')
    page.click("#quiz >> text=やめる")
    check(page.evaluate("cntUn(lists({}))") == un_before - 1, "答えると未回答が減る")

    # チェック
    page.click("#home >> text=計算10問")
    page.click("#quiz .mark")
    check(page.locator("#quiz .mark.on").count() == 1, "問題画面で ☆ を押すとチェックが付く")
    calc_q = page.locator("#quiz .qtext").inner_html()
    page.click("#quiz >> text=やめる")
    page.click("#home >> text=用語10問")
    page.click("#quiz .mark"); page.click("#quiz .mark"); page.click("#quiz .mark")
    check(page.evaluate("Object.keys(S.mk).length") == 2, "もう一度押すと外れる・付け直せる")
    page.click("#quiz >> text=やめる")
    check("★チェック\n2" in page.locator("#home .cnt >> nth=2").inner_text(), "ホームにチェックした数が出る")
    page.click("#home .cnt >> nth=2")
    check(page.locator("#quiz .meta span >> nth=1").inner_text().endswith("1 / 2"), "チェックした問題だけが出る")
    texts = []
    for i in range(2):
        texts.append(page.locator("#quiz .qtext").inner_html())
        page.click('#quiz .choice[data-i="0"]'); page.click("#nx")
    check(calc_q in texts, "計算問題は同じ数値のまま出る")
    page.click("#quiz >> text=チェックを外す")
    check(page.evaluate("Object.keys(S.mk).length") == 0, "正解した問題のチェックをまとめて外せる")
    page.click("#quiz >> text=戻る")

    # 苦手・スピード
    page.click("#home >> text=苦手な項目から10問")
    check(page.locator("#quiz .meta span >> nth=1").inner_text().endswith("1 / 10"), "苦手な項目から10問が出る")
    page.click("#quiz >> text=やめる")
    page.click("#home >> text=スピード20問")
    t0 = int(page.locator("#qt").inner_text()); time.sleep(2.2)
    check(t0 == 30 and int(page.locator("#qt").inner_text()) <= 28, "スピード練習で1問30秒のカウントダウンが進む")
    page.evaluate("answer(-1)")
    check("時間切れ" in page.locator("#quiz .exp").inner_text(), "時間切れは不正解として解説が出る")
    page.click("#quiz >> text=やめる")

    # 範囲チェック
    page.click(".tab[data-v=topics]")
    n_topics = page.locator(".trow").count()
    check(n_topics == page.evaluate("TOPICS.length"), f"範囲チェックに全項目（{n_topics}）が並ぶ")
    page.click(".trow >> nth=14")
    check(page.locator("#topic h3", has_text="要点").count() == 1 and page.locator("#topic h3", has_text="この項目の用語").count() == 1, "項目を開くと要点と用語が出る")
    page.click("#topic >> text=この項目を10問")
    page.click("#quiz .choice >> nth=0")
    check(page.locator("#quiz .exp").count() == 1, "項目別の練習で解ける")

    # ミニ模試（自動で次へ・ペース・再開・提出）
    page.click(".tab[data-v=mockhome]")
    page.click("text=ミニ模試を始める")
    check(page.locator(".mhead").inner_text().startswith("ミニ模試 1/50"), "ミニ模試が 50 問で始まる")
    check("ペース" in page.locator("#mpace").inner_text(), "模試にペースの表示が出る")
    check(page.locator("#mock .exp").count() == 0, "模擬試験の途中は解説を出さない")
    page.click("#mock .choice >> nth=0")
    check(page.locator(".mhead").inner_text().startswith("ミニ模試 2/50"), "選ぶと次の問題へ進む")
    for i in range(49):
        page.click("#mock .choice >> nth=0")
    page.reload()
    page.click(".tab[data-v=mockhome]")
    check(page.locator("text=ミニ模試の続きから").count() == 1, "閉じても模擬試験の続きから再開できる")
    page.click("text=続きから")
    page.click("text=問題の一覧・提出")
    check("未解答 0問" in page.locator("#msub").inner_text(), "全問に答えると未解答 0")
    page.click("#msub"); page.click("#msub")
    check(page.locator("#mock .score").count() == 1 and page.locator("details.rev").count() == 50, "提出すると得点率と 50 問の見直しが出る")
    page.click("details.rev >> nth=0")
    page.click("details.rev >> nth=0 >> .mark")
    check(page.evaluate("Object.keys(S.mk).length") == 1, "模擬試験の見直しからチェックできる")
    page.click("text=模試のページへ")
    check(page.locator(".trend i").count() == 1, "模擬試験の記録が残る")
    page.click("text=本番形式を始める")
    check(page.locator(".mhead").inner_text().startswith("模擬試験 1/145") and page.locator("#mtime").inner_text().startswith("100:") or page.locator("#mtime").inner_text().startswith("99:"), "本番形式は 145 問・100 分で始まる")
    counts = page.evaluate("(()=>{const o={};S.cur.qs.forEach(x=>{const q=mq(x);o[q.f]=(o[q.f]||0)+1;});return FIELDS.map(f=>o[f.id]||0);})()")
    check(counts == page.evaluate("FIELDS.map(f=>f.m)"), f"本番形式の分野ごとの問題数がシラバスの配分どおり {counts}")
    page.click("text=中断（時間は進みます）")
    page.click("#mnew"); page.click("#mnew")
    check(page.evaluate("S.cur") is None, "途中の模試を破棄できる")

    # 用語集
    page.click(".tab[data-v=words]")
    all_terms = page.evaluate("TERMS.length")
    check(page.locator("#wlist .term").count() == all_terms, f"用語集に全 {all_terms} 語が並ぶ")
    page.fill("#wq", "勾配")
    n_hit = page.locator("#wlist .term").count()
    check(0 < n_hit < all_terms, f"用語集を検索できる（勾配：{n_hit}語）")
    page.select_option("#wf", "law")
    check(page.locator("#wlist .term").count() == 0 or "法律" in page.locator("#wlist h3").first.inner_text(), "分野で絞り込める")
    page.click(".subtabs button >> nth=1")
    check(page.locator("#words h3", has_text="CNN").count() == 1, "計算の公式が出る")
    page.click(".subtabs button >> nth=2")
    check(page.locator("#words .hist tr").count() >= 20, "年表が出る")

    # 電卓
    page.click(".fab")
    for k in ["√", "2", "×", "(", "3", "+", "4", ")", "x²", "="]:
        page.click(f'#calc [data-k="{k}"]')
    check(page.locator("#cres").inner_text() == "= 69.29646456", "電卓で √2×(3+4)² が計算できる")
    page.click('#calc [data-k="C"]')
    for k in ["log₂", "8", "+", "ln", "e", "="]:
        page.click(f'#calc [data-k="{k}"]')
    check(page.locator("#cres").inner_text() == "= 4", "電卓で log₂8 + ln e = 4 が計算できる")
    page.click("#calc >> text=閉じる")

    page.click(".tab[data-v=home]")
    saved = stored("st")
    check(saved > 0, "成績が端末に保存される")
    check("今日の復習（0問）" not in page.inner_text("#home"), "間違えた問題が今日の復習に入る")

    # 記録の引き継ぎ
    page.click("text=記録の引き継ぎ・控え")
    page.click("#bk")
    code = page.input_value("#bkt")
    check(len(code) > 20, "記録の引き継ぎでコードが作れる")
    page.click("#backup >> text=← 学習へ")
    page.click("text=成績をリセット"); page.click("text=成績をリセット")
    check(stored("st") == 0, "リセットで記録が消える")
    page.click("text=記録の引き継ぎ・控え")
    page.fill("#bkt", "こわれたコード")
    page.click("#rd")
    check("読み込めませんでした" in page.inner_text("#bkm"), "こわれたコードは読み込まない")
    page.fill("#bkt", code)
    page.click("#rd")
    check(stored("st") == 0, "1 回押しただけでは記録を置き換えない")
    page.click("#rd")
    check(stored("st") == saved, "コードを読み込むと記録が元に戻る")
    page.click(".tab[data-v=home]")

    ctx.set_offline(True)
    server.shutdown()
    page.reload()
    check(page.locator(".fbox").count() == 10, "オフラインでも開ける")
    page.click("#home >> text=計算10問")
    check(page.locator("#quiz .qtext").count() == 1, "オフラインでも計算ドリルが出る")

    check(not errors, "スクリプトのエラーがない" + (f": {errors}" if errors else ""))
    browser.close()

print("\n失敗 %d 件" % len(failed) if failed else "\nすべて OK")
sys.exit(1 if failed else 0)
