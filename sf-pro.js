/* StudyFlow Pro — تحسينات شاملة (وحدة واحدة، بدون مكتبات خارجية).
   1) شريط إمكانية الوصول: تكبير الخط، تباعد أوسع، تقليل الحركة، توضيح الروابط.
   2) ملاحظات سريعة: زر عائم + لوحة جانبية (إضافة/تثبيت/بحث/حذف/تصدير).
   3) هدف المذاكرة اليومي: حلقة تقدم + سلسلة أيام (streak) + رسم أسبوعي لدقائق
      التركيز، بيتحقن في لوحة التحكم ويتحدث لحظيًا مع البيانات.
   4) النسخ الاحتياطي والاستعادة: تصدير كل البيانات (localStorage + ملفات PDF
      في IndexedDB) كملف JSON واحد، واستعادته بنقرة، من صفحة الإعدادات.
   كل البيانات بتفضل على جهاز المستخدم زي باقي التطبيق. */
(function () {
  'use strict';
  if (window.__sfProReady) return;
  window.__sfProReady = true;

  /* ---------- أدوات مشتركة ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function readJson(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function writeJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function fmtTime(ts) {
    try { return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(ts)); }
    catch (e) { return new Date(ts).toLocaleString(); }
  }
  function css(t) { var s = el('style'); s.textContent = t; document.head.appendChild(s); }
  function toast(msg, ok) {
    var t = el('div', { 'class': 'sfpro-toast', role: 'status' }, esc(msg));
    if (ok === false) t.style.background = '#b91c1c';
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('sfpro-toast-show'); }, 10);
    setTimeout(function () { t.classList.remove('sfpro-toast-show'); setTimeout(function () { t.remove(); }, 350); }, 2600);
  }
  function download(name, text, mime) {
    var b = new Blob([text], { type: mime || 'application/json;charset=utf-8' });
    var a = el('a', { href: URL.createObjectURL(b), download: name });
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  /* ---------- أنماط لوحات الحقن (تنسيق موحد داكن/فاتح) ---------- */
  css(
    /* أزرار عائمة */
    '.sfpro-fab{position:fixed;z-index:96000;left:16px;width:48px;height:48px;border-radius:14px;border:0;cursor:pointer;' +
    'background:#1f2937;color:#e5e7eb;font:700 13px Cairo,Tahoma,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.35);' +
    'display:flex;align-items:center;justify-content:center;gap:4px;transition:transform .15s,background .15s}' +
    '.sfpro-fab:hover{background:#111827;transform:translateY(-2px)}' +
    '.sfpro-fab:active{transform:scale(.94)}' +
    '.sfpro-fab svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    '#sfpro-fab-notes{bottom:calc(214px + env(safe-area-inset-bottom,0px))}' +
    '#sfpro-fab-a11y{bottom:calc(272px + env(safe-area-inset-bottom,0px))}' +
    /* لوحة جانبية عامة */
    '.sfpro-sheet{position:fixed;top:0;bottom:0;inset-inline-end:0;width:min(360px,94vw);z-index:97000;' +
    'background:#111827;color:#f3f4f6;border-inline-start:1px solid #374151;box-shadow:-12px 0 40px rgba(0,0,0,.4);' +
    'display:flex;flex-direction:column;font-family:Cairo,Tahoma,sans-serif;direction:rtl;' +
    'transform:translateX(-105%);transition:transform .22s ease-out;visibility:hidden}' +
    '[dir="ltr"] .sfpro-sheet{transform:translateX(105%)}' +
    '.sfpro-sheet.sfpro-open{transform:translateX(0);visibility:visible}' +
    '.sfpro-sheet-h{display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid #374151}' +
    '.sfpro-sheet-h b{font-size:16px;flex:1}' +
    '.sfpro-icobtn{border:1px solid #374151;background:transparent;color:#9ca3af;border-radius:10px;min-width:40px;height:40px;' +
    'cursor:pointer;font:600 14px Cairo,sans-serif;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 12px}' +
    '.sfpro-icobtn:hover{color:#f3f4f6;border-color:#6b7280}' +
    '.sfpro-sheet-b{flex:1;overflow-y:auto;padding:14px 16px}' +
    '.sfpro-sheet-f{padding:12px 16px;border-top:1px solid #374151;font-size:12px;color:#9ca3af;display:flex;gap:8px;align-items:center;flex-wrap:wrap}' +
    /* ملاحظات */
    '.sfpro-note-add{display:flex;gap:8px;margin-bottom:12px}' +
    '.sfpro-note-add textarea{flex:1;background:#1f2937;border:1px solid #374151;border-radius:12px;color:#f3f4f6;' +
    'padding:10px 12px;font:400 14px/1.8 Cairo,sans-serif;min-height:76px;resize:vertical;box-sizing:border-box}' +
    '.sfpro-note-add textarea:focus{border-color:#6485f4;outline:none}' +
    '.sfpro-note-add button{border:0;border-radius:12px;background:#6485f4;color:#fff;font:700 14px Cairo,sans-serif;' +
    'padding:0 16px;cursor:pointer;min-height:44px}' +
    '.sfpro-note-add button:disabled{opacity:.5;cursor:default}' +
    '.sfpro-note-search{width:100%;background:#1f2937;border:1px solid #374151;border-radius:12px;color:#f3f4f6;' +
    'padding:9px 12px;font:400 13px Cairo,sans-serif;box-sizing:border-box;margin-bottom:10px}' +
    '.sfpro-note-search:focus{border-color:#6485f4;outline:none}' +
    '.sfpro-note{background:#1f2937;border:1px solid #374151;border-radius:12px;padding:10px 12px;margin-bottom:8px}' +
    '.sfpro-note.pinned{border-color:#6485f4}' +
    '.sfpro-note p{margin:0;font-size:14px;line-height:1.9;white-space:pre-wrap;word-break:break-word}' +
    '.sfpro-note-bar{display:flex;align-items:center;gap:4px;margin-top:8px}' +
    '.sfpro-note-bar small{color:#9ca3af;font-size:11.5px;flex:1}' +
    '.sfpro-note-bar button{border:0;background:transparent;color:#9ca3af;cursor:pointer;font:600 12px Cairo,sans-serif;' +
    'padding:4px 8px;border-radius:8px;min-height:32px}' +
    '.sfpro-note-bar button:hover{color:#f3f4f6;background:#374151}' +
    '.sfpro-note-bar button.on{color:#a5b4fc}' +
    '.sfpro-empty{text-align:center;color:#6b7280;font-size:13.5px;padding:26px 8px;line-height:2}' +
    /* إمكانية الوصول */
    '.sfpro-a11y-row{display:flex;align-items:center;gap:10px;background:#1f2937;border:1px solid #374151;border-radius:12px;' +
    'padding:12px;margin-bottom:8px}' +
    '.sfpro-a11y-row>div{flex:1}' +
    '.sfpro-a11y-row b{display:block;font-size:14px}' +
    '.sfpro-a11y-row small{color:#9ca3af;font-size:12px;line-height:1.7;display:block;margin-top:2px}' +
    '.sfpro-switch{position:relative;width:46px;height:26px;flex:none}' +
    '.sfpro-switch input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}' +
    '.sfpro-switch i{position:absolute;inset:0;background:#374151;border-radius:999px;transition:background .18s;pointer-events:none}' +
    '.sfpro-switch i::after{content:"";position:absolute;top:3px;inset-inline-start:3px;width:20px;height:20px;background:#fff;' +
    'border-radius:50%;transition:transform .18s}' +
    '.sfpro-switch input:checked+i{background:#6485f4}' +
    '.sfpro-switch input:checked+i::after{transform:translateX(-20px)}' +
    '[dir="ltr"] .sfpro-switch input:checked+i::after{transform:translateX(20px)}' +
    '.sfpro-seg{display:flex;background:#1f2937;border:1px solid #374151;border-radius:10px;overflow:hidden;flex:none}' +
    '.sfpro-seg button{border:0;background:transparent;color:#9ca3af;font:700 14px Cairo,sans-serif;width:40px;height:38px;cursor:pointer}' +
    '.sfpro-seg button.on{background:#6485f4;color:#fff}' +
    '.sfpro-seg button:hover:not(.on){color:#f3f4f6}' +
    /* لوحة الهدف اليومي في الداشبورد */
    '.sfpro-goal{display:flex;gap:18px;align-items:center;flex-wrap:wrap}' +
    '.sfpro-ring{position:relative;width:110px;height:110px;flex:none}' +
    '.sfpro-ring svg{width:100%;height:100%;transform:rotate(-90deg)}' +
    '.sfpro-ring .bgc{stroke:#374151;fill:none;stroke-width:9}' +
    '.sfpro-ring .fgc{stroke:#6485f4;fill:none;stroke-width:9;stroke-linecap:round;transition:stroke-dashoffset .6s ease-out}' +
    '.sfpro-ring b{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font:800 19px Cairo,sans-serif}' +
    '.sfpro-ring b small{font:600 11px Cairo,sans-serif;opacity:.65}' +
    '.sfpro-goal-info{flex:1;min-width:210px}' +
    '.sfpro-goal-info h3{margin:0 0 6px;font-size:16.5px}' +
    '.sfpro-goal-info p{margin:0 0 10px;font-size:13px;opacity:.75;line-height:1.8}' +
    '.sfpro-goal-edit{display:flex;gap:8px;align-items:center;flex-wrap:wrap}' +
    '.sfpro-goal-edit input{width:84px;background:#1f2937;border:1px solid #374151;border-radius:10px;color:#f3f4f6;' +
    'padding:8px 10px;font:700 14px Cairo,sans-serif;box-sizing:border-box}' +
    '.sfpro-chip{display:inline-flex;align-items:center;gap:6px;background:rgba(100,133,244,.14);color:#a5b4fc;' +
    'border-radius:999px;padding:4px 12px;font:700 12.5px Cairo,sans-serif;margin:3px 0}' +
    /* الرسم الأسبوعي */
    '.sfpro-week{display:flex;gap:8px;align-items:flex-end;height:96px;margin-top:14px;padding-top:12px;border-top:1px dashed #4b5563}' +
    '.sfpro-wcol{flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0}' +
    '.sfpro-wbar{width:100%;max-width:34px;background:#374151;border-radius:6px 6px 3px 3px;position:relative;min-height:3px;transition:height .5s ease-out}' +
    '.sfpro-wbar i{position:absolute;bottom:0;left:0;right:0;background:#6485f4;border-radius:6px 6px 3px 3px}' +
    '.sfpro-wbar.hot i{background:#f59e0b}' +
    '.sfpro-wcol small{font-size:10.5px;opacity:.6;white-space:nowrap}' +
    '.sfpro-wcol b{font-size:10px;opacity:.75}' +
    /* نسخ احتياطي */
    '.sfpro-bk-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}' +
    '.sfpro-btn{border:0;border-radius:10px;background:#6485f4;color:#fff;font:700 13.5px Cairo,sans-serif;' +
    'padding:10px 16px;cursor:pointer;min-height:44px;display:inline-flex;align-items:center;gap:6px}' +
    '.sfpro-btn:hover{filter:brightness(1.08)}' +
    '.sfpro-btn:disabled{opacity:.55;cursor:default}' +
    '.sfpro-btn.sec{background:#374151;color:#e5e7eb}' +
    '.sfpro-bk-note{font-size:12.5px;opacity:.7;line-height:1.9;margin:8px 0 0}' +
    /* توست */
    '.sfpro-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%) translateY(20px);z-index:99000;' +
    'background:#065f46;color:#fff;font:700 13.5px Cairo,sans-serif;padding:11px 20px;border-radius:12px;' +
    'opacity:0;transition:opacity .3s,transform .3s;box-shadow:0 10px 30px rgba(0,0,0,.35);direction:rtl;max-width:90vw;text-align:center}' +
    '.sfpro-toast-show{opacity:1;transform:translateX(-50%) translateY(0)}' +
    /* تطبيق إمكانية الوصول */
    'html.sfpro-fs-1{font-size:112.5%}html.sfpro-fs-2{font-size:125%}html.sfpro-fs-3{font-size:137.5%}' +
    'html.sfpro-space body{line-height:1.95!important}' +
    'html.sfpro-space p,html.sfpro-space li{line-height:2!important;margin-bottom:.5em}' +
    'html.sfpro-motion *{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}' +
    'html.sfpro-links a{text-decoration:underline!important;text-underline-offset:3px}' +
    '@media (prefers-reduced-motion:reduce){.sfpro-sheet{transition:none}.sfpro-wbar,.sfpro-ring .fgc{transition:none}}'
  );

  /* =====================================================================
     1) شريط إمكانية الوصول
     ===================================================================== */
  var A11Y_KEY = 'sf_pro_a11y';
  var a11y = readJson(A11Y_KEY, { fs: 0, space: false, motion: false, links: false });

  function applyA11y() {
    var h = document.documentElement;
    h.classList.remove('sfpro-fs-1', 'sfpro-fs-2', 'sfpro-fs-3');
    if (a11y.fs > 0) h.classList.add('sfpro-fs-' + a11y.fs);
    h.classList.toggle('sfpro-space', !!a11y.space);
    h.classList.toggle('sfpro-motion', !!a11y.motion);
    h.classList.toggle('sfpro-links', !!a11y.links);
    writeJson(A11Y_KEY, a11y);
  }

  function buildA11ySheet() {
    if ($('#sfpro-a11y-sheet')) return;
    var sh = el('aside', { id: 'sfpro-a11y-sheet', class: 'sfpro-sheet', role: 'dialog', 'aria-label': 'إعدادات إمكانية الوصول' });
    sh.innerHTML =
      '<div class="sfpro-sheet-h"><b>إمكانية الوصول</b>' +
      '<button type="button" class="sfpro-icobtn" data-close aria-label="إغلاق">✕</button></div>' +
      '<div class="sfpro-sheet-b">' +
      '<div class="sfpro-a11y-row"><div><b>حجم الخط</b><small>يكبّر كل التطبيق بالتدريج ويحفظ اختيارك.</small></div>' +
      '<div class="sfpro-seg" id="sfpro-fsseg">' +
      '<button type="button" data-fs="0" title="افتراضي">أ</button>' +
      '<button type="button" data-fs="1" title="أكبر قليلًا">أ+</button>' +
      '<button type="button" data-fs="2" title="كبير">أ++</button>' +
      '<button type="button" data-fs="3" title="الأكبر">أ+++</button>' +
      '</div></div>' +
      '<div class="sfpro-a11y-row"><div><b>تباعد أسطر أوسع</b><small>مسافات أكبر بين السطور والفقرات للقراءة المريحة.</small></div>' +
      '<label class="sfpro-switch"><input type="checkbox" id="sfpro-sw-space"><i></i></label></div>' +
      '<div class="sfpro-a11y-row"><div><b>تقليل الحركة</b><small>يوقف كل الحركات والانتقالات في التطبيق.</small></div>' +
      '<label class="sfpro-switch"><input type="checkbox" id="sfpro-sw-motion"><i></i></label></div>' +
      '<div class="sfpro-a11y-row"><div><b>توضيح الروابط</b><small>يضع خطًا واضحًا تحت كل الروابط لتسهيل تمييزها.</small></div>' +
      '<label class="sfpro-switch"><input type="checkbox" id="sfpro-sw-links"><i></i></label></div>' +
      '</div>' +
      '<div class="sfpro-sheet-f"><span>الاختصار: Ctrl + Shift + A</span></div>';
    document.body.appendChild(sh);

    function sync() {
      var seg = $('#sfpro-fsseg', sh);
      Array.prototype.forEach.call(seg.children, function (b) {
        b.classList.toggle('on', +b.getAttribute('data-fs') === a11y.fs);
      });
      $('#sfpro-sw-space', sh).checked = !!a11y.space;
      $('#sfpro-sw-motion', sh).checked = !!a11y.motion;
      $('#sfpro-sw-links', sh).checked = !!a11y.links;
    }
    $('#sfpro-fsseg', sh).addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      a11y.fs = +b.getAttribute('data-fs');
      applyA11y(); sync();
    });
    $('#sfpro-sw-space', sh).addEventListener('change', function (e) { a11y.space = e.target.checked; applyA11y(); });
    $('#sfpro-sw-motion', sh).addEventListener('change', function (e) { a11y.motion = e.target.checked; applyA11y(); });
    $('#sfpro-sw-links', sh).addEventListener('change', function (e) { a11y.links = e.target.checked; applyA11y(); });
    $('[data-close]', sh).addEventListener('click', function () { toggleSheet(sh, false); });
    sh.__sync = sync;
  }

  function toggleSheet(sh, open) {
    if (!sh) return;
    if (open && sh.__sync) sh.__sync();
    sh.classList.toggle('sfpro-open', !!open);
    var anyOpen = !!$('.sfpro-sheet.sfpro-open');
    document.body.style.overflow = anyOpen ? 'hidden' : '';
  }

  function buildA11yFab() {
    if ($('#sfpro-fab-a11y')) return;
    var b = el('button', { id: 'sfpro-fab-a11y', class: 'sfpro-fab', type: 'button', title: 'إمكانية الوصول', 'aria-label': 'إعدادات إمكانية الوصول' });
    b.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><path d="M12 9v5l3 6M12 14l-3 6M4 10c2.5.8 5.3 1.2 8 1.2s5.5-.4 8-1.2"/></svg>';
    b.addEventListener('click', function () {
      var sh = $('#sfpro-a11y-sheet');
      toggleSheet(sh, !(sh && sh.classList.contains('sfpro-open')));
    });
    document.body.appendChild(b);
  }

  /* =====================================================================
     2) ملاحظات سريعة
     ===================================================================== */
  var NOTES_KEY = 'sf_pro_notes';
  function getNotes() { var n = readJson(NOTES_KEY, []); return Array.isArray(n) ? n : []; }

  function buildNotesSheet() {
    if ($('#sfpro-notes-sheet')) return;
    var sh = el('aside', { id: 'sfpro-notes-sheet', class: 'sfpro-sheet', role: 'dialog', 'aria-label': 'ملاحظات سريعة' });
    sh.innerHTML =
      '<div class="sfpro-sheet-h"><b>ملاحظات سريعة</b>' +
      '<button type="button" class="sfpro-icobtn" id="sfpro-notes-export" title="تصدير الكل كنص">تصدير</button>' +
      '<button type="button" class="sfpro-icobtn" data-close aria-label="إغلاق">✕</button></div>' +
      '<div class="sfpro-sheet-b">' +
      '<div class="sfpro-note-add"><textarea id="sfpro-note-txt" maxlength="1200" placeholder="اكتب ملاحظة… (تتحفظ على جهازك)"></textarea>' +
      '<button type="button" id="sfpro-note-add">حفظ</button></div>' +
      '<input class="sfpro-note-search" id="sfpro-note-q" type="search" placeholder="ابحث في الملاحظات…">' +
      '<div id="sfpro-notes-list"></div>' +
      '</div>' +
      '<div class="sfpro-sheet-f"><span id="sfpro-notes-count"></span><span style="flex:1"></span><span>Ctrl + Shift + M</span></div>';
    document.body.appendChild(sh);

    var list = $('#sfpro-notes-list', sh), q = $('#sfpro-note-q', sh), ta = $('#sfpro-note-txt', sh);

    function render() {
      var notes = getNotes();
      var term = q.value.trim();
      var shown = notes.filter(function (n) { return !term || n.text.indexOf(term) >= 0; });
      $('#sfpro-notes-count', sh).textContent = notes.length + ' ملاحظة';
      if (!shown.length) {
        list.innerHTML = '<div class="sfpro-empty">' + (term ? 'لا توجد نتائج مطابقة' : 'لا ملاحظات بعد.<br>اكتب أول ملاحظة واضغط حفظ ✍️') + '</div>';
        return;
      }
      list.innerHTML = shown.map(function (n) {
        return '<div class="sfpro-note' + (n.pin ? ' pinned' : '') + '" data-id="' + n.id + '">' +
          '<p>' + esc(n.text) + '</p>' +
          '<div class="sfpro-note-bar"><small>' + fmtTime(n.ts) + (n.pin ? ' · مثبتة' : '') + '</small>' +
          '<button type="button" data-act="pin" class="' + (n.pin ? 'on' : '') + '">' + (n.pin ? 'إلغاء التثبيت' : 'تثبيت') + '</button>' +
          '<button type="button" data-act="copy">نسخ</button>' +
          '<button type="button" data-act="del">حذف</button>' +
          '</div></div>';
      }).join('');
    }

    function add() {
      var text = ta.value.trim();
      if (!text) { ta.focus(); return; }
      var notes = getNotes();
      notes.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: text, ts: Date.now(), pin: false });
      writeJson(NOTES_KEY, notes);
      ta.value = ''; render();
    }
    $('#sfpro-note-add', sh).addEventListener('click', add);
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) add(); });
    q.addEventListener('input', render);
    $('#sfpro-notes-export', sh).addEventListener('click', function () {
      var notes = getNotes();
      if (!notes.length) { toast('لا توجد ملاحظات للتصدير', false); return; }
      var out = notes.map(function (n) { return '[' + new Date(n.ts).toLocaleString('ar-EG') + ']' + (n.pin ? ' (مثبتة)' : '') + '\n' + n.text; }).join('\n\n---\n\n');
      download('studyflow-notes.txt', out, 'text/plain;charset=utf-8');
      toast('تم تصدير الملاحظات');
    });
    list.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!btn) return;
      var id = btn.closest('.sfpro-note').getAttribute('data-id');
      var act = btn.getAttribute('data-act');
      var notes = getNotes();
      var i = notes.findIndex(function (n) { return n.id === id; });
      if (i < 0) return;
      if (act === 'del') { notes.splice(i, 1); writeJson(NOTES_KEY, notes); render(); toast('تم حذف الملاحظة'); }
      else if (act === 'pin') { notes[i].pin = !notes[i].pin; writeJson(NOTES_KEY, notes); render(); }
      else if (act === 'copy') {
        var done = function () { toast('تم النسخ'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(notes[i].text).then(done, function () { toast('تعذر النسخ', false); });
        else { toast('تعذر النسخ', false); }
      }
    });
    $('[data-close]', sh).addEventListener('click', function () { toggleSheet(sh, false); });
    sh.__sync = render;
  }

  function buildNotesFab() {
    if ($('#sfpro-fab-notes')) return;
    var b = el('button', { id: 'sfpro-fab-notes', class: 'sfpro-fab', type: 'button', title: 'ملاحظات سريعة', 'aria-label': 'ملاحظات سريعة' });
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
    b.addEventListener('click', function () {
      var sh = $('#sfpro-notes-sheet');
      toggleSheet(sh, !(sh && sh.classList.contains('sfpro-open')));
    });
    document.body.appendChild(b);
  }

  /* =====================================================================
     3) هدف المذاكرة اليومي + الرسم الأسبوعي (يتحقن في لوحة التحكم)
     ===================================================================== */
  var GOAL_KEY = 'sf_pro_goal';

  function getFocus() { var f = readJson('sf_focus', []); return Array.isArray(f) ? f : []; }
  function getTasks() { var t = readJson('sf_tasks', []); return Array.isArray(t) ? t : []; }
  function minsOn(date) { return getFocus().reduce(function (a, s) { return a + (s && s.date === date ? (s.minutes || 0) : 0); }, 0); }
  function tasksDoneOn(date) { return getTasks().filter(function (t) { return t && t.done && (t.date === date || (t.doneAt && todayKey(0, t.doneAt) === date)); }).length; }
  function todayKey(offset, ts) {
    var d = ts ? new Date(ts) : new Date();
    if (offset) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function goalStreak(goal) {
    var streak = 0, off = 0;
    /* اليوم لسه ممكن يكون ناقص: لو النهارده لسه ماكتملش، نبدأ من امبارح */
    if (minsOn(todayKey(0)) < goal) off = 1;
    while (minsOn(todayKey(-(streak + off))) >= goal) streak++;
    return streak;
  }

  function renderGoalPanel() {
    var panel = $('#sfpro-goal-panel');
    if (!panel) return;
    var goal = +(readJson(GOAL_KEY, { mins: 45 }).mins) || 45;
    var today = minsOn(todayKey(0));
    var done = tasksDoneOn(todayKey(0));
    var pct = Math.min(1, goal > 0 ? today / goal : 1);
    var streak = goal > 0 ? goalStreak(goal) : 0;
    var C = 2 * Math.PI * 46;

    var ring = $('.sfpro-ring .fgc', panel);
    if (ring) ring.style.strokeDashoffset = String(C * (1 - pct));
    var ringTxt = $('#sfpro-ring-txt', panel);
    if (ringTxt) ringTxt.innerHTML = Math.round(pct * 100) + '%<small>' + today + ' من ' + goal + ' د</small>';

    var st = $('#sfpro-streak', panel);
    if (st) st.textContent = streak > 0 ? 'سلسلة ' + streak + (streak === 1 ? ' يوم' : ' أيام') + ' متتالية تحقيق الهدف' : 'ابدأ سلسلة أيامك اليوم 🎯';
    var td = $('#sfpro-tasks-today', panel);
    if (td) td.textContent = 'مهام مكتملة اليوم: ' + done;

    /* الرسم الأسبوعي */
    var week = $('#sfpro-week', panel);
    if (week) {
      var max = 1, days = [];
      for (var i = 6; i >= 0; i--) {
        var k = todayKey(-i);
        var m = minsOn(k);
        if (m > max) max = m;
        days.push({ k: k, m: m, label: new Intl.DateTimeFormat('ar-EG', { weekday: 'short' }).format(new Date(k + 'T12:00:00')) });
      }
      week.innerHTML = days.map(function (d) {
        var h = Math.max(3, Math.round((d.m / max) * 72));
        return '<div class="sfpro-wcol" title="' + d.k + ': ' + d.m + ' دقيقة">' +
          '<b>' + (d.m || '') + '</b>' +
          '<div class="sfpro-wbar' + (d.k === todayKey(0) ? ' hot' : '') + '" style="height:' + h + 'px"><i></i></div>' +
          '<small>' + d.label + '</small></div>';
      }).join('');
    }
  }

  function injectGoal() {
    var content = $('.content');
    if (!content) return;
    var b = $('.breadcrumb b');
    if (!b || b.textContent.trim() !== 'لوحة التحكم') return;
    if ($('#sfpro-goal-panel')) { renderGoalPanel(); return; }
    var panel = el('div', { id: 'sfpro-goal-panel', class: 'panel', style: 'margin:12px 0;padding:16px' });
    panel.innerHTML =
      '<div class="sfpro-goal">' +
      '<div class="sfpro-ring" aria-hidden="true">' +
      '<svg viewBox="0 0 100 100"><circle class="bgc" cx="50" cy="50" r="46"/><circle class="fgc" cx="50" cy="50" r="46" stroke-dasharray="289" stroke-dashoffset="289"/></svg>' +
      '<b id="sfpro-ring-txt">0%</b></div>' +
      '<div class="sfpro-goal-info"><h3>هدف مذاكرتك اليوم 🎯</h3>' +
      '<p>حدد عدد دقائق التركيز المستهدفة، والتطبيق هيحسب تلقائيًا من جلسات مؤقت التركيز ويسجل سلسلة أيامك.</p>' +
      '<span class="sfpro-chip" id="sfpro-streak"></span> <span class="sfpro-chip" id="sfpro-tasks-today"></span>' +
      '<div class="sfpro-goal-edit" style="margin-top:8px">' +
      '<input type="number" id="sfpro-goal-input" min="5" max="720" step="5" value="45" aria-label="هدف الدقائق اليومي">' +
      '<button type="button" class="sfpro-btn" id="sfpro-goal-save">حفظ الهدف</button>' +
      '</div></div>' +
      '<div style="flex-basis:100%"><div class="sfpro-week" id="sfpro-week"></div></div>' +
      '</div>';
    var firstPanel = content.querySelector('.panel');
    if (firstPanel && firstPanel.parentNode === content) content.insertBefore(panel, firstPanel);
    else content.insertBefore(panel, content.firstChild);
    var gi = $('#sfpro-goal-input', panel);
    gi.value = String(+(readJson(GOAL_KEY, { mins: 45 }).mins) || 45);
    $('#sfpro-goal-save', panel).addEventListener('click', function () {
      var v = Math.max(5, Math.min(720, +gi.value || 45));
      gi.value = String(v);
      writeJson(GOAL_KEY, { mins: v });
      renderGoalPanel();
      toast('تم حفظ الهدف اليومي');
    });
    renderGoalPanel();
  }

  /* تحديث لحظي: نراقب تغييرات التخزين (نفس أسلوب sf-extras.js) */
  try {
    var origSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      var r = origSet.apply(this, arguments);
      try {
        if (this === window.localStorage && (k === 'sf_focus' || k === 'sf_tasks')) renderGoalPanel();
      } catch (e) {}
      return r;
    };
    window.addEventListener('storage', function (e) {
      if (e.key === 'sf_focus' || e.key === 'sf_tasks') renderGoalPanel();
    });
  } catch (e) {}

  /* =====================================================================
     4) النسخ الاحتياطي والاستعادة (يتحقن في صفحة الإعدادات)
     ===================================================================== */
  var BK_META = 'sf_pro_backup';

  function idb() {
    return new Promise(function (res, rej) {
      var o = indexedDB.open('studyflow', 1);
      o.onupgradeneeded = function () { if (!o.result.objectStoreNames.contains('pdfs')) o.result.createObjectStore('pdfs'); };
      o.onsuccess = function () { res(o.result); };
      o.onerror = function () { rej(o.error); };
    });
  }
  function idbAll() {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var out = [];
        var t = db.transaction('pdfs', 'readonly');
        var c = t.objectStore('pdfs').openCursor();
        c.onsuccess = function () {
          if (c.result) { out.push({ id: c.result.key, buf: c.result.value }); c.result.continue(); }
          else res(out);
        };
        c.onerror = function () { rej(c.error); };
      });
    });
  }
  function bufToB64(buf) {
    var u = new Uint8Array(buf), s = '';
    for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function b64ToBuf(s) {
    var bin = atob(s), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }
  function idbClearPut(list) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction('pdfs', 'readwrite');
        var st = t.objectStore('pdfs');
        st.clear();
        list.forEach(function (p) { st.put(p.buf, p.id); });
        t.oncomplete = function () { res(); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }

  function collectBackup(withPdfs) {
    var local = {};
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf('sf_') === 0) { try { local[k] = JSON.parse(localStorage.getItem(k)); } catch (e) { local[k] = localStorage.getItem(k); } }
    });
    var chain = Promise.resolve(null);
    if (withPdfs) {
      chain = idbAll().then(function (rows) {
        return rows.map(function (r) { return { id: r.id, b64: bufToB64(r.buf) }; });
      }).catch(function () { return []; });
    }
    return chain.then(function (pdfs) {
      return {
        meta: { app: 'StudyFlow', backup: 1, exportedAt: Date.now(), withPdfs: !!withPdfs, device: 'local' },
        local: local,
        pdfs: pdfs
      };
    });
  }

  function doExport(withPdfs, btn) {
    btn.disabled = true;
    var old = btn.textContent;
    btn.textContent = 'جارٍ التجهيز…';
    collectBackup(withPdfs).then(function (data) {
      var name = 'studyflow-backup-' + todayKey(0) + '.json';
      download(name, JSON.stringify(data));
      writeJson(BK_META, { at: Date.now(), withPdfs: !!withPdfs });
      renderBackupMeta();
      toast('تم تنزيل النسخة الاحتياطية');
    }).catch(function () { toast('تعذر إنشاء النسخة، جرّب تاني', false); })
      .then(function () { btn.disabled = false; btn.textContent = old; });
  }

  function doImport(file, btn) {
    if (!file) return;
    btn.disabled = true;
    var old = btn.textContent;
    btn.textContent = 'جارٍ الاستعادة…';
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data || !data.meta || data.meta.app !== 'StudyFlow' || !data.local) throw new Error('bad');
        var local = data.local;
        Object.keys(local).forEach(function (k) {
          if (k.indexOf('sf_') !== 0) return;
          try { localStorage.setItem(k, typeof local[k] === 'string' ? local[k] : JSON.stringify(local[k])); }
          catch (e) {}
        });
        var pdfs = (data.pdfs || []).map(function (p) { return { id: p.id, buf: b64ToBuf(p.b64) }; });
        (pdfs.length ? idbClearPut(pdfs) : Promise.resolve()).then(function () {
          writeJson(BK_META, { at: Date.now(), restored: true });
          toast('تمت الاستعادة — جارٍ إعادة التحميل');
          setTimeout(function () { location.reload(); }, 1200);
        }).catch(function () { throw new Error('idb'); });
      } catch (e) {
        btn.disabled = false; btn.textContent = old;
        toast('الملف مش نسخة احتياطية صالحة من StudyFlow', false);
      }
    };
    reader.onerror = function () { btn.disabled = false; btn.textContent = old; toast('تعذر قراءة الملف', false); };
    reader.readAsText(file);
  }

  function renderBackupMeta() {
    var m = $('#sfpro-bk-meta');
    if (!m) return;
    var meta = readJson(BK_META, null);
    m.textContent = meta && meta.at
      ? 'آخر نسخة: ' + fmtTime(meta.at) + (meta.withPdfs ? ' (شاملة ملفات PDF)' : '') + (meta.restored ? ' · استُعيدت' : '')
      : 'لم تنشئ نسخة احتياطية بعد من هذا الجهاز.';
  }

  function injectBackup() {
    var content = $('.content');
    if (!content) return;
    var b = $('.breadcrumb b');
    if (!b || b.textContent.trim() !== 'الإعدادات') return;
    if ($('#sfpro-backup-panel')) { renderBackupMeta(); return; }
    var panel = el('div', { id: 'sfpro-backup-panel', class: 'panel', style: 'margin-top:14px;padding:16px' });
    panel.innerHTML =
      '<h3 style="margin:0 0 6px;font-size:16.5px">النسخ الاحتياطي والاستعادة 💾</h3>' +
      '<p class="muted" style="margin:0 0 12px;font-size:13px;line-height:1.8">حمّل كل بياناتك (مهام، بطاقات، ملخصات، نتائج، إعدادات) في ملف واحد، واستعدها في أي وقت أو على جهاز آخر. كل شيء يتم داخل جهازك.</p>' +
      '<div class="sfpro-bk-row">' +
      '<button type="button" class="sfpro-btn" id="sfpro-bk-exp">تنزيل نسخة احتياطية</button>' +
      '<button type="button" class="sfpro-btn sec" id="sfpro-bk-exp-pdf">شاملة ملفات PDF</button>' +
      '<button type="button" class="sfpro-btn sec" id="sfpro-bk-imp">استعادة من ملف</button>' +
      '<input type="file" id="sfpro-bk-file" accept="application/json,.json" style="display:none">' +
      '</div>' +
      '<p class="sfpro-bk-note" id="sfpro-bk-meta"></p>';
    content.appendChild(panel);
    $('#sfpro-bk-exp', panel).addEventListener('click', function (e) { doExport(false, e.currentTarget); });
    $('#sfpro-bk-exp-pdf', panel).addEventListener('click', function (e) { doExport(true, e.currentTarget); });
    $('#sfpro-bk-imp', panel).addEventListener('click', function () { $('#sfpro-bk-file', panel).click(); });
    $('#sfpro-bk-file', panel).addEventListener('change', function (e) {
      doImport(e.target.files[0], $('#sfpro-bk-imp', panel));
      e.target.value = '';
    });
    renderBackupMeta();
  }

  /* =====================================================================
     الإقلاع: حقن الواجهات، اختصارات، إغلاق بـ Esc
     ===================================================================== */
  function injectAll() {
    try { injectGoal(); } catch (e) {}
    try { injectBackup(); } catch (e) {}
  }

  var injectPending = false;
  var mo = new MutationObserver(function () {
    if (injectPending) return;
    injectPending = true;
    setTimeout(function () { injectPending = false; try { injectAll(); } catch (e) {} }, 160);
  });

  function onKey(e) {
    if (e.key === 'Escape') {
      document.querySelectorAll('.sfpro-sheet.sfpro-open').forEach(function (s) { s.classList.remove('sfpro-open'); });
      document.body.style.overflow = '';
      return;
    }
    if (e.ctrlKey && e.shiftKey && !e.altKey) {
      var k = (e.key || '').toLowerCase();
      if (k === 'a') {
        e.preventDefault();
        var sa = $('#sfpro-a11y-sheet');
        if (sa) toggleSheet(sa, !sa.classList.contains('sfpro-open'));
      } else if (k === 'm') {
        e.preventDefault();
        var sn = $('#sfpro-notes-sheet');
        if (sn) toggleSheet(sn, !sn.classList.contains('sfpro-open'));
      }
    }
  }

  function boot() {
    applyA11y();
    buildA11ySheet();
    buildNotesSheet();
    buildA11yFab();
    buildNotesFab();
    mo.observe(document.body, { childList: true, subtree: true });
    injectAll();
    document.addEventListener('keydown', onKey);
    /* احترام اختيار المستخدم في تقليل الحركة */
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches && !localStorage.getItem(A11Y_KEY)) {
        a11y.motion = true; applyA11y();
      }
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
