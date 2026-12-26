/**
 * ☕ jcj_like.js ＝ 日記の「いいね」を、どの画面でも同じ形で出す1つのファイル
 *
 * ★2026-12-25 作成（項目42前半・項目43）。★テスト環境だけ。★本番へはまだ出しません。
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
 *   ★どちらでも、件数が0のときは1文字も出しません（オーナーさまのご決定）。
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
      '.jcjLike{display:inline-flex;align-items:center;gap:6px;margin-top:8px;' +
        'border:1px solid #DAD0BE;background:#fff;border-radius:999px;' +
        'padding:4px 12px;font-size:15px;line-height:2.0;letter-spacing:.04em;' +
        'color:#1A1A1A;font-family:inherit;-webkit-appearance:none;appearance:none}' +
      '.jcjLike[data-tap="1"]{cursor:pointer}' +
      '.jcjLike .jcjLikeMark{width:15px;height:15px;display:block;flex:0 0 auto}' +
      '.jcjLike .jcjLikeNum{font-weight:900;color:#2B5D4F;letter-spacing:.04em}' +
      '.jcjLike.is-mine{border-color:#2B5D4F}' +
      '.jcjLike.is-busy{opacity:.55}' +
      '.jcjLike.is-off{display:none}';
    var st = document.createElement("style");
    st.setAttribute("data-jcj-like", "1");
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* ☕ ★印（ハート）。★色は緑1色です。
   *  ★押している方は中が塗られ、押していない方は線だけになります。
   *  ★絵文字を使わないのは、機種によって形も色も変わるためです。 */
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
   *  ★件数が0で、まだ押していないときも1文字も返しません（ご決定＝0は出さない）。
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
    if (!n && !mine) return "";
    putStyle();
    var tap = S.uid ? "1" : "0";
    var num = n ? '<span class="jcjLikeNum">' + esc(String(n)) + '</span>' : "";
    var inner = mark(mine) + num;
    if (!S.uid) {
      return '<span class="jcjLike" data-tap="0" data-like-id="' + esc(id) + '">' + inner + '</span>';
    }
    return '<button type="button" class="jcjLike' + (mine ? ' is-mine' : '') + '" ' +
      'data-tap="' + tap + '" data-like-id="' + esc(id) + '" ' +
      'aria-pressed="' + (mine ? 'true' : 'false') + '">' + inner + '</button>';
  }

  /* ☕ ★まだ誰も押していない日記にも、押せる印を出したいときに使います。
   *  ★html() は 0件のとき1文字も返しません（ご決定）。
   *    ⇒ ご自分が押せるかどうかは、押したあとに初めて見えます。
   *  ★この決まりをあとで変えたくなったら、ここ1か所だけを変えます。 */
  function htmlAlways(x) {
    if (!S.on) return "";
    var id = String((x && x.id) || "").trim();
    if (!id || !S.uid) return "";
    putStyle();
    var n = Number(S.likes[id] || 0);
    var mine = !!S.mine[id];
    return '<button type="button" class="jcjLike' + (mine ? ' is-mine' : '') + '" ' +
      'data-tap="1" data-like-id="' + esc(id) + '" ' +
      'aria-pressed="' + (mine ? 'true' : 'false') + '">' + mark(mine) +
      (n ? '<span class="jcjLikeNum">' + esc(String(n)) + '</span>' : "") + '</button>';
  }

  /* ★1つの印の見た目を、いまの数で書き直します（画面を読み直しません）。 */
  function repaint(el) {
    var id = String(el.getAttribute("data-like-id") || "");
    var n = Number(S.likes[id] || 0);
    var mine = !!S.mine[id];
    el.innerHTML = mark(mine) + (n ? '<span class="jcjLikeNum">' + esc(String(n)) + '</span>' : "");
    if (mine) el.classList.add("is-mine"); else el.classList.remove("is-mine");
    if (el.setAttribute) el.setAttribute("aria-pressed", mine ? "true" : "false");
  }

  /* ☕ ★押したときの送り先。
   *  ★送るのは【利用者ID・日記の記録ID・押したか取り消したか】の3つだけです。
   *  ★お返事を待たずに先に見た目を変えます（押した手ごたえのため）。
   *    ⇒ 断られたときは、元の見た目に戻します。
   *  🛑 alert は使いません。断られたときも、文は1文字も出しません
   *    （Apps Scriptが配る画面では alert が出ないためです。2026-11-20 実測）。 */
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

    fetch(url + "?action=diary_like" +
      "&userId=" + encodeURIComponent(S.uid) +
      "&id=" + encodeURIComponent(id) +
      "&on=" + (want ? "1" : "0") +
      "&_=" + Date.now())
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error("ng");
        /* ★サーバーが数えた件数が返ってきたら、それで上書きします
         *   （ほかの方が同じ間に押していたときのため）。 */
        if (typeof d.count === "number") S.likes[id] = d.count;
        if (typeof d.liked === "boolean") S.mine[id] = d.liked;
      })
      .catch(function () {
        S.mine[id] = before.mine;                 // ★元に戻します
        S.likes[id] = before.n;
      })
      .then(function () {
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
  function bind(root) {
    var box = root;
    if (typeof root === "string") box = document.getElementById(root);
    if (!box) box = document;
    var list = box.querySelectorAll('.jcjLike[data-tap="1"]');
    for (var i = 0; i < list.length; i++) {
      (function (el) {
        if (el.getAttribute("data-like-bound") === "1") return;
        el.setAttribute("data-like-bound", "1");
        el.addEventListener("click", function (ev) {
          /* 🛑 日記の札そのものが「押すとお店のページへ」になっている画面が在ります
           *   （みんなの一杯・お店のカード）。
           *   ⇒ いいねを押したときに、お店のページへ飛ばないように ここで止めます。 */
          if (ev && ev.stopPropagation) ev.stopPropagation();
          if (ev && ev.preventDefault) ev.preventDefault();
          send(el);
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
    bind: bind,
    on: function () { return S.on; },
    count: function (id) { return Number(S.likes[String(id)] || 0); },
    mine: function (id) { return !!S.mine[String(id)]; }
  };
})();
