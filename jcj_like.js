/**
 * ☕ jcj_like.js ＝ 日記の「いいね」を、どの画面でも同じ形で出す1つのファイル
 *
 * ★2026-12-25 作成（項目42前半・項目43）。★2026-12-30 本番へ出す形に直しました。
 *
 * ★2026-12-30 に直した3つ（審査会 2026-12-30 の条件）
 *   ① 押せなかったとき・断られたときに、画面の中に短い文を出すようにしました
 *      （顧客視点の拒否権の取り下げ条件。alert は使いません。文は印のすぐ下に出て、6秒で消えます）。
 *   ② htmlAlways() は、利用者IDが分からない画面では html() と同じ動きにしました（顧客視点 理由3）
 *      ⇒ 6つの画面のどれからでも htmlAlways() を呼べます。
 *        「同じ日記が、画面によって押せたり押せなかったりする」ことが無くなります。
 *   ③ 枠の色を #DDD6CE にしました（条件B6。#DAD0BE は決まりにも本番にも0か所でした）。
 *
 * 🔴 置き場所＝サイトのいちばん上（/jcj_like.js）。
 *   ★jcj_liff.js と同じ並びです（/jcj_liff.js の隣）。
 *   ★どの画面からも <script src="/jcj_like.js"></script> の1行で読めます。
 *
 * ★なぜ1つのファイルにするか
 *   いいねを出す画面は6つ在ります（探す／遊び方／お店のページ／チェックインの画面／
 *   みんなの一杯／コーヒー日記）。6つに同じ決まりを書くと、直すとき6か所になります。
 *   ⇒ 見た目も、押したときの動きも、ここ1か所だけに書きます。
 *
 * ★使い方は3つだけです
 *   ① JCJLike.setState(d)   … 受け口のお返事を渡す（d.likeOn / d.likes / d.mine）
 *   ② JCJLike.html(x)       … 日記1件の分の中身を返す（x.id が要ります）
 *   ③ JCJLike.bind(root)    … innerHTML で中身を置いたあとに1回 呼ぶ
 *
 * ★押せるかどうか
 *   ・利用者ID（LINEのご本人）が分かる画面 … 押せます
 *   ・分からない画面                      … 件数だけ出ます（押せません）
 *   ★2026-12-31 オーナーさまご指示＝押せる方には、件数が0のときも「♡0」と出します。
 *   ★押せない方（LINEのご本人が分からないとき）には、0のときは1文字も出しません
 *     （押しても何も起きない♡を並べないためです）。
 *
 * 🛑 この画面の決まり（PLOWの決まりそのまま）
 *   ・色は緑1色 #2B5D4F。ピンクは1色も使いません。
 *   ・説明の文は 15px・行の高さ2.0・字の間0.04em・黒 #1A1A1A。
 *   ・alert は1か所も使いません（Apps Scriptが配る画面では1文字も出ないためです）。
 *
 * ★読み込み本数（画面がサーバーへ投げる回数）
 *   ・画面を開いたとき … 0本 増えません（いいねの件数は、日記の一覧のお返事に乗って来ます）
 *   ・いいねを押したとき … 1本（action=diary_like）。★押したときだけです。
 */
(function () {
  "use strict";

  /* ★受け口の住所。
   *  ★画面の側で var JCJ_LIKE_URL = "…" を先に書いておけば、それを使います。
   *  ★書いていないときは、その画面に在る GAS_URL を使います。 */
  function endpoint() {
    try { if (typeof JCJ_LIKE_URL === "string" && JCJ_LIKE_URL) return JCJ_LIKE_URL; } catch (e1) {}
    try { if (typeof GAS_URL === "string" && GAS_URL) return GAS_URL; } catch (e2) {}
    try { if (window.GAS_URL) return String(window.GAS_URL); } catch (e3) {}
    return "";
  }

  var S = {
    on: false,        // ★CONFIG diary_like_on が on か
    likes: {},        // 日記の記録ID → 件数
    mine: {},         // 日記の記録ID → この方が押しているか
    uid: "",          // 見ている方の利用者ID（空＝押せません）
    busy: {}          // いま送っている最中の日記の記録ID
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }

  /* ☕ ★見た目の決まりを、この画面に1回だけ置きます。
   *  ★同じ画面で2回 呼ばれても、2回は置きません。 */
  var styleDone = false;
  function putStyle() {
    if (styleDone) return;
    styleDone = true;
    var css =
      /* ★2026-12-31 align-self:flex-start を足しました＝これが無いと、ご自分のコーヒー日記で
       *   ♡が日記の横いっぱい（336px）に伸びて、空っぽの長い枠に見えます。 */
      '.jcjLike{display:inline-flex;align-items:center;gap:6px;margin-top:8px;align-self:flex-start;' +
        'border:1px solid #DDD6CE;background:#fff;border-radius:999px;' +
        'padding:4px 12px;font-size:15px;line-height:2.0;letter-spacing:.04em;' +
        'color:#1A1A1A;font-family:inherit;-webkit-appearance:none;appearance:none}' +
      '.jcjLike[data-tap="1"]{cursor:pointer}' +
      '.jcjLike .jcjLikeMark{width:15px;height:15px;display:block;flex:0 0 auto}' +
      '.jcjLike .jcjLikeNum{font-weight:900;color:#2B5D4F;letter-spacing:.04em}' +
      '.jcjLike.is-mine{border-color:#2B5D4F}' +
      '.jcjLike.is-busy{opacity:.55}' +
      '.jcjLike.is-off{display:none}' +
      /* ☕ ★2026-12-30 足しました＝押せなかったときに出す文。
       *  ★15px・行の高さ2.0・字の間0.04em・黒 #1A1A1A（PLOWの決まりそのままです）。
       *  ★色は足しません（赤も、ピンクも使いません）。 */
      '.jcjLikeMsg{display:block;font-size:15px;line-height:2.0;letter-spacing:.04em;' +
        'color:#1A1A1A;margin-top:4px}' +
      /* ☕ ★2026-12-31 足しました＝いいねの色の決まり（審査会 合格・平均87.0点）。
       *  ★0件 … 線をグレー #8A8A8A にし、数字は目に見えないようにします（★画面を読み上げる機械には「0」と読まれます）。
       *  ★1件以上 … 線も数字もピンク #C04A55。
       *  ★ご自分が押したもの … 中の塗りもピンク。 */
      '.jcjLike .jcjLikeMark path{stroke:#8A8A8A}' +
      '.jcjLike:not(.hasLike) .jcjLikeNum{position:absolute;width:1px;height:1px;' +
        'margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}' +
      '.jcjLike:not(.hasLike){padding:4px 10px;gap:0}' +
      '.jcjLike.hasLike .jcjLikeMark path{stroke:#C04A55}' +
      '.jcjLike.hasLike .jcjLikeNum{color:#C04A55}' +
      '.jcjLike.is-mine .jcjLikeMark path{fill:#C04A55;stroke:#C04A55}';
    var st = document.createElement("style");
    st.setAttribute("data-jcj-like", "1");
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* ☕ ★印（ハート）。★色は緑1色です。
   *  ★押している方は中が塗られ、押していない方は線だけになります。
   *  ★絵文字を使わないのは、機種によって形も色も変わるためです。 */
  /* ☕ ★2026-12-31 足しました＝印の名前を1か所で作ります。
   *  ★hasLike … いいねが1件以上のとき。ピンクにする合図です。
   *  ★is-mine … ご自分が押したとき。
   *  ★4か所で同じ名前を作るので、ここ1つだけを直せば全部に効きます。 */
  function likeCls(n, mine) {
    return 'jcjLike' + (Number(n) > 0 ? ' hasLike' : '') + (mine ? ' is-mine' : '');
  }

  function mark(mine) {
    return '<svg class="jcjLikeMark" viewBox="0 0 16 16" aria-hidden="true">' +
      '<path d="M8 14S1.6 9.9 1.6 5.9A3.5 3.5 0 0 1 8 3.9a3.5 3.5 0 0 1 6.4 2c0 4-6.4 8.1-6.4 8.1z" ' +
      'fill="' + (mine ? '#2B5D4F' : 'none') + '" stroke="#2B5D4F" stroke-width="1.4" ' +
      'stroke-linejoin="round"/></svg>';
  }

  /* ☕ ★受け口のお返事を渡します。
   *  ★d.likeOn ／ d.likes ／ d.mine は、4つの受け口が同じ名前で返します
   *    （Apps Script の diary_like.gs の dlkDecorate_ が1か所で付けています）。 */
  function setState(d) {
    if (!d) return;
    S.on = !!d.likeOn;
    S.likes = d.likes || {};
    S.mine = {};
    (d.mine || []).forEach(function (id) { S.mine[String(id)] = true; });
  }

  /* ☕ ★見ている方の利用者IDを渡します（空のままなら、押せません）。 */
  function setUser(uid) {
    S.uid = String(uid || "").trim();
  }

  /* ☕ ★日記1件の分の中身を返します。
   *  ★x.id ＝日記の記録ID。★無いときは1文字も返しません（空の枠を出さないため）。
   *  ★2026-12-31 から、押せる方には 件数が0でも「♡0」と返します（押せない方には返しません）。
   *
   *  @param {Object} x 日記1件（.id が要ります）
   *  @return {string} 画面に置く中身（押せないときは <span>、押せるときは <button>）
   */
  function html(x) {
    if (!S.on) return "";
    var id = String((x && x.id) || "").trim();
    if (!id) return "";
    var n = Number(S.likes[id] || 0);
    var mine = !!S.mine[id];
    /* ☕ ★2026-12-31 オーナーさまご指示＝まだ誰も押していない一杯にも「♡0」を出します。
     *  ★前は 0件のとき1文字も出さず、押せる場所が どこにも見えていませんでした。
     *  ★数字は いつも出します（0のときも「0」と出します）。押せない方の0件だけは出しません。 */
    /* 🛑 ★2026-12-31 押せない方（LINEのご本人が分からないとき）に「♡0」は出しません。
     *  ★理由＝押せない♡を出すと、押しても何も起きず、
     *    さらに この画面の日記は押すとお店のページが開くため、別の画面へ飛んでしまいます。
     *  ★押せない方には、誰かが押した数（1以上）だけを出します。 */
    if (!S.uid && !n) return "";
    putStyle();
    var tap = S.uid ? "1" : "0";
    var num = '<span class="jcjLikeNum">' + esc(String(n)) + '</span>';
    var inner = mark(mine) + num;
    if (!S.uid) {
      return '<span class="' + likeCls(n, mine) + '" data-tap="0" data-like-id="' + esc(id) + '" ' +
        'role="img" aria-label="いいね ' + esc(String(n)) + '件">' + inner + '</span>';
    }
    return '<button type="button" class="' + likeCls(n, mine) + '" ' +
      'data-tap="' + tap + '" data-like-id="' + esc(id) + '" ' +
      'aria-label="いいね ' + esc(String(n)) + '件" ' +
      'aria-pressed="' + (mine ? 'true' : 'false') + '">' + inner + '</button>';
  }

  /* ☕ ★まだ誰も押していない日記にも、押せる印を出したいときに使います。
   *  ★html() も 押せる方には 0件のとき「♡0」を返します（2026-12-31 から）。
   *    ⇒ ご自分が押せるかどうかは、押したあとに初めて見えます。
   *  ★この決まりをあとで変えたくなったら、ここ1か所だけを変えます。 */
  function htmlAlways(x) {
    if (!S.on) return "";
    var id = String((x && x.id) || "").trim();
    if (!id) return "";
    /* ☕ ★2026-12-30＝利用者IDが分からない画面（楽しみ方 など）では、
     *   押せる方のときは html() と同じ動きにします（0件でも「♡0」）。押せない方には、0件のとき1文字も出しません。
     *   ★これで、6つの画面のどれからでも htmlAlways() を呼べます。 */
    if (!S.uid) return html(x);
    putStyle();
    var n = Number(S.likes[id] || 0);
    var mine = !!S.mine[id];
    return '<button type="button" class="' + likeCls(n, mine) + '" ' +
      'data-tap="1" data-like-id="' + esc(id) + '" ' +
      'aria-label="いいね ' + esc(String(n)) + '件" ' +
      'aria-pressed="' + (mine ? 'true' : 'false') + '">' + mark(mine) +
      '<span class="jcjLikeNum">' + esc(String(n)) + '</span>' + '</button>';   /* ★2026-12-31 0のときも数字を出します */
  }

  /* ☕ ★2026-12-30 足しました＝押せなかったときに、画面の中へ出す文。
   *  🛑 alert は使いません（Apps Scriptが配る画面では1文字も出ないためです）。
   *  ★印のすぐ下に出して、6秒で消します（画面の並びは動きません）。
   *  ★文は訳の置き場所（i18n_*.json）にも入れてあります
   *    ⇒ 繁體中文・Englishのときは、その言葉で出ます。
   *  🛑 ただし 2026-12-31 に足した slow の文だけは、まだ訳に入っていません。
   *    ⇒ 繁體中文・Englishの方には、この1文だけ日本語で出ます。
   *    ⇒ 次の便で、訳2ファイルと jcj_liff.js の I18N_VER と
   *      各画面の ?v= を【同じ日に】出してください。 */
  var MSG = {
    own_diary: "ご自分の一杯には、いいねを押せません。",
    not_found: "この一杯には、いま いいねを押せません。",
    missing:   "この一杯には、いま いいねを押せません。",
    off:       "いまは いいねを受け付けていません。",
    busy:      "いま混み合っています。少しあとで、もう一度 押してください。",
    /* ☕ ★2026-12-31 足しました＝12秒 待ってもお返事が返ってこなかったときの文。
     *  ★このときは【見た目を元に戻しません】。
     *    理由＝2026-12-31 にオーナーさまの画面で起きた実例では、台帳には
     *    「押した」が正しく入っていたのに、お返事だけが返って来ませんでした。
     *    戻してしまうと、うまくいったのに失敗したように見えます。
     *  🛑 この文で【お客さまに何もお願いしない】のが大事です。
     *    「もう一度 押してください」と書くと、もう一度 押した方の いいねが
     *    【取り消し】になります（1回目が届いているため）。 */
    /* 🛑 「送りました」でなく「送っています」です。
     *    12秒で打ち切った時点では、届いたかどうかは本当には分かりません。
     *    言い切ると、まれに届いていなかったときに、事実でないことを
     *    お客さまにお伝えすることになります。 */
    slow:      "いいねを送っています。数は、次に開いたときに正しく出ます。"
  };
  var MSG_SEC = 6;

  function showMsg(el, code) {
    try {
      var text = MSG[String(code || "")] || MSG.busy;
      var p = el.parentNode;
      if (!p) return;
      var box = p.querySelector ? p.querySelector('.jcjLikeMsg[data-for="' +
        String(el.getAttribute("data-like-id") || "") + '"]') : null;
      if (!box) {
        box = document.createElement("span");
        box.className = "jcjLikeMsg";
        /* ☕ ★2026-12-31 足しました＝画面を読み上げる機械に、この文を読ませます。
         *  🛑 12秒で打ち切ったときは ♡がピンクのまま（うまくいったように見える）なので、
         *     本当のことを伝えるのは この文だけです。読み上げられないと、
         *     目の見えない方に うまくいったと誤解されます。 */
        box.setAttribute("role", "status");
        box.setAttribute("data-for", String(el.getAttribute("data-like-id") || ""));
        /* 🛑 ★2026-12-31 足しました＝出した文を指で押しても、お店のページが開かないようにします。
         *  ★日記の1件ぜんぶが「押すとお店のページへ」になっている画面が3つ在ります
         *    （ご自分のコーヒー日記・近くを探す・みんなの一杯）。
         *  ★文を押して消そうとした方が、別の画面へ飛んでしまうのを止めます。 */
        box.addEventListener("click", function (ev) {
          if (ev && ev.stopPropagation) ev.stopPropagation();
        });
        /* ★訳は、画面に置いたあとに jcj_liff.js が自分で置き替えます
         *   （あとから足された文にも効く仕組みが入っています）。 */
        if (el.nextSibling) p.insertBefore(box, el.nextSibling); else p.appendChild(box);
      }
      box.textContent = text;
      if (box._t) clearTimeout(box._t);
      box._t = setTimeout(function () {
        try { if (box && box.parentNode) box.parentNode.removeChild(box); } catch (e) {}
      }, MSG_SEC * 1000);
    } catch (e) {}
  }

  /* ★1つの印の見た目を、いまの数で書き直します（画面を読み直しません）。 */
  function repaint(el) {
    var id = String(el.getAttribute("data-like-id") || "");
    var n = Number(S.likes[id] || 0);
    var mine = !!S.mine[id];
    el.innerHTML = mark(mine) + '<span class="jcjLikeNum">' + esc(String(n)) + '</span>';   /* ★2026-12-31 0のときも数字を出します。前は 押して戻すと「0」が消えていました */
    /* ☕ ★2026-12-31＝押したあとも hasLike を付け直します。
     *  ★これが無いと、押した瞬間だけピンクになって、すぐグレーに戻ります。
     *  ★className を丸ごと入れ替えない（送っている間の印 is-busy が消えるため）。 */
    el.classList.toggle("hasLike", Number(n) > 0);
    el.classList.toggle("is-mine", !!mine);
    if (el.setAttribute) el.setAttribute("aria-label", "いいね " + String(n) + "件");
    if (el.setAttribute) el.setAttribute("aria-pressed", mine ? "true" : "false");
  }

  /* ☕ ★押したときの送り先。
   *  ★送るのは【利用者ID・日記の記録ID・押したか取り消したか】の3つだけです。
   *  ★お返事を待たずに先に見た目を変えます（押した手ごたえのため）。
   *    ⇒ 断られたときは、元の見た目に戻します。
   *  🛑 alert は使いません（Apps Scriptが配る画面では alert が出ないためです。2026-11-20 実測）。
   *  ★2026-12-30＝断られたときは、印のすぐ下に短い文を出します（6秒で消えます）。
   *    ★「押したのに戻った。壊れている」と見えないようにするためです。 */
  function send(el) {
    var id = String(el.getAttribute("data-like-id") || "");
    if (!id || !S.uid) return;
    if (S.busy[id]) return;
    var url = endpoint();
    if (!url) return;

    var want = !S.mine[id];                       // ★押す／取り消す
    var before = { mine: !!S.mine[id], n: Number(S.likes[id] || 0) };

    S.busy[id] = true;
    el.classList.add("is-busy");
    S.mine[id] = want;
    S.likes[id] = Math.max(0, before.n + (want ? 1 : -1));
    repaint(el);

    /* ☕ ★2026-12-31 足しました＝お返事を待つ時間の上限（12秒）。
     *  🛑 これが無いと、お返事が返って来ないときに この印がずっと
     *     「送っている最中」のままになり、【次に押しても何も起きなくなります】。
     *     2026-12-31 にオーナーさまの画面で実際に起きました
     *     （3回目を押しても色が変わらず、画面を開き直したら直った）。
     *  ★受け口のお返事は、本番で5〜6秒かかることが在ります。12秒はその倍です。
     *  ★AbortController を持っていない古い画面でも止まらないようにしています。 */
    var ac = null, acTimer = null;
    try { if (typeof AbortController === "function") ac = new AbortController(); } catch (eA) { ac = null; }
    if (ac) {
      acTimer = setTimeout(function () { try { ac.abort(); } catch (eB) {} }, 12000);
    }

    fetch(url + "?action=diary_like" +
      "&userId=" + encodeURIComponent(S.uid) +
      "&id=" + encodeURIComponent(id) +
      "&on=" + (want ? "1" : "0") +
      "&_=" + Date.now(), (ac ? { signal: ac.signal } : undefined))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) {
          /* ☕ ★2026-12-30＝受け口が返した理由を、そのまま画面へ出します。 */
          var er = new Error("ng");
          er.code = (d && d.error) ? String(d.error) : "busy";
          throw er;
        }
        /* ★サーバーが数えた件数が返ってきたら、それで上書きします
         *   （ほかの方が同じ間に押していたときのため）。 */
        if (typeof d.count === "number") S.likes[id] = d.count;
        if (typeof d.liked === "boolean") S.mine[id] = d.liked;
      })
      .catch(function (er) {
        /* ☕ ★2026-12-31 直しました＝失敗の中身を【3つ】に分けます。
         *
         *  ① 12秒 待ってもお返事が返って来なかった（er.name が "AbortError"）
         *     ⇒ 受け口には届いています。書かれているので【戻しません】。
         *        文＝「いいねを送りました。数は、次に開いたときに正しく出ます。」
         *  ② 受け口が断った（er.code が【文字】）
         *     ⇒ 書かれていないので【元に戻します】。文＝断った理由そのもの。
         *  ③ そもそもつながらなかった（電波が切れた など）
         *     ⇒ 1文字も届いていない見込みが高いので【元に戻します】。文＝混み合っています。
         *
         *  🛑 ①と③を一緒にしてはいけません。
         *     ③で戻さないと、届いていないのに押せたように見えます。
         *  🛑 ①を er.code が在るかどうかで見分けてはいけません。
         *     12秒で切ったときの er.code には【数字の20】が入っているためです。 */
        var cd  = (er && typeof er.code === "string") ? er.code : "";
        var cut = !!(er && er.name === "AbortError");
        if (cut) {
          showMsg(el, "slow");                    // ★戻しません
        } else {
          S.mine[id] = before.mine;               // ★元に戻します
          S.likes[id] = before.n;
          showMsg(el, cd || "busy");
        }
      })
      .then(function () {
        if (acTimer) { try { clearTimeout(acTimer); } catch (eC) {} }
        delete S.busy[id];
        el.classList.remove("is-busy");
        repaint(el);
      });
  }

  /* ☕ ★innerHTML で中身を置いたあとに、1回 呼びます。
   *  ★置いた中の印ぜんぶに、押したときの動きを付けます。
   *  ★同じ所に2回 呼んでも、2回 動くことは在りません。
   *
   *  @param {Element|string} root 置いた所（省略すると画面ぜんぶ）
   */
  /**
   * ご自分のコーヒー日記（history/index.html）に置く いいね。
   * ☕ ★2026-12-31 オーナーさまご決定＝【ご自分の日記にも「♡0」を出す】。
   *  ★お言葉＝「日記を書いたらその日記に♡が出るようにして、隣に０をつける」。
   *  ★ご自分の一杯には ご自分で押せないので、押せない形（span）で出します。
   *  ★押されたときは「ご自分の一杯には、いいねを押せません。」を印のすぐ下に6秒 出します。
   *  @param {Object} x 一杯（id が要ります）
   *  @return {string} 画面に置く中身
   */
  function htmlSelf(x) {
    if (!S.on) return "";
    var id = String((x && x.id) || "").trim();
    if (!id) return "";
    putStyle();
    var n = Number(S.likes[id] || 0);
    return '<span class="' + likeCls(n, false) + '" data-tap="0" data-like-self="1" data-like-id="' + esc(id) + '" ' +
      'role="img" aria-label="いいね ' + esc(String(n)) + '件">' +
      mark(false) + '<span class="jcjLikeNum">' + esc(String(n)) + '</span></span>';
  }

  function bind(root) {
    var box = root;
    if (typeof root === "string") box = document.getElementById(root);
    if (!box) box = document;
    /* ★2026-12-31 押せない♡（data-tap="0"）も拾います。
     *  ★理由＝押せない♡を押したときに、お店のページが開いてしまっていました。
     *    拾って止めるだけにし、送りません。 */
    var list = box.querySelectorAll('.jcjLike');
    for (var i = 0; i < list.length; i++) {
      (function (el) {
        if (el.getAttribute("data-like-bound") === "1") return;
        el.setAttribute("data-like-bound", "1");
        var canTap = (el.getAttribute("data-tap") === "1");
        el.addEventListener("click", function (ev) {
          /* 🛑 日記の札そのものが「押すとお店のページへ」になっている画面が在ります
           *   （みんなの一杯・お店のカード）。
           *   ⇒ いいねを押したときに、お店のページへ飛ばないように ここで止めます。 */
          if (ev && ev.stopPropagation) ev.stopPropagation();
          if (ev && ev.preventDefault) ev.preventDefault();
          if (canTap) { send(el); return; }
          /* ★2026-12-31 ご自分の一杯のときは、押せない訳を その場に出します */
          if (el.getAttribute("data-like-self") === "1") showMsg(el, "own_diary");
        });
      })(list[i]);
    }
  }

  /* ☕ ★利用者IDを、その画面が持っている仕組みから自分で取ります。
   *  ★jcj_liff.js を読んでいる画面でだけ動きます（読んでいない画面は空のままです）。
   *  ★新しく外へ出る所（LINEへ聞きに行く回数）は1回も増えません
   *    ＝その画面が もう呼んでいる JCJ.profile() の結果を待つだけです。
   *
   *  @return {Promise<string>} 利用者ID（取れないときは空）
   */
  function pickUser() {
    try {
      if (window.JCJ && typeof window.JCJ.profile === "function") {
        return window.JCJ.profile().then(function (p) {
          setUser((p && p.userId) || "");
          return S.uid;
        }, function () { return ""; });
      }
    } catch (e) {}
    return Promise.resolve("");
  }

  window.JCJLike = {
    setState: setState,
    setUser: setUser,
    pickUser: pickUser,
    html: html,
    htmlAlways: htmlAlways,
    htmlSelf: htmlSelf,
    bind: bind,
    on: function () { return S.on; },
    count: function (id) { return Number(S.likes[String(id)] || 0); },
    mine: function (id) { return !!S.mine[String(id)]; }
  };
})();
