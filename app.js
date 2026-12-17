(function () {
  "use strict";
  var state = { tab: "inspiration", q: "", cat: "all", group: null, child: null, page: null, style: null, treeQ: "", iconStyle: null, iconScene: null };
  var collapsed = {};
  var gal = null;
  var DATA = { insp: null, icons: null, docs: null, comps: null };
  var resTab = "icons";
  var DEL_KEY = "brainfog_deleted_ids";
  var deleted = (function () { try { return JSON.parse(localStorage.getItem(DEL_KEY) || "[]") || []; } catch (e) { return []; } })();
  function saveDeleted() { try { localStorage.setItem(DEL_KEY, JSON.stringify(deleted)); } catch (e) {} }
  function liveItems() { return DATA.insp.items.filter(function (it) { return deleted.indexOf(it.id) < 0; }); }
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var CATL = { B: "B 端", C: "移动端", P: "平面" };
  function catLabel(k) { return CATL[k] || k; }
  var ICON = {
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    ext: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    bot: '<svg viewBox="0 0 24 24"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 14h.01M15 14h.01"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
  };

  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("show"); }, 1600); }
  function copy(text, msg) {
    var done = function () { toast(msg || "已复制"); };
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(done, fallback); } else { fallback(); }
    function fallback() { var ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) { toast("复制失败，请手动选择"); } ta.remove(); }
  }
  function matchQ(fields) { if (!state.q) return true; var q = state.q.toLowerCase(); return fields.join(" ").toLowerCase().indexOf(q) > -1; }

  /* ---------- tabs ---------- */
  function setTab(tab) {
    if (["inspiration", "icons", "docs"].indexOf(tab) < 0) tab = "inspiration";
    state.tab = tab;
    document.querySelectorAll(".tab").forEach(function (b) { var on = b.dataset.tab === tab; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); });
    document.querySelectorAll(".view").forEach(function (v) { v.hidden = v.id !== "view-" + tab; });
    $("#search").placeholder = { inspiration: "搜索灵感：标题、行业、风格、标签…", icons: "搜索资源库：图标、组件库、风格…", docs: "搜索文档：PRD、走查、Agent…" }[tab];
    window.scrollTo(0, 0);
    render();
  }

  /* ---------- inspiration ---------- */
  function pages(it) { var a = [{ no: "00", label: "整套展示", pageType: "整套", image: it.image, full: true }]; (it.screens || []).forEach(function (s) { if (s.image) a.push(s); }); return a; }
  function screenCount(it) { return (it.screens || []).length || 1; }
  function pageTypesOf(it) { var a = []; (it.screens || []).forEach(function (s) { if (s.pageType && a.indexOf(s.pageType) < 0) a.push(s.pageType); }); return a; }
  function inChild(it, child) { return (it.subgroups || []).indexOf(child) > -1 || pageTypesOf(it).indexOf(child) > -1; }
  function inspFiltered(ignore) {
    return liveItems().filter(function (it) {
      if (ignore !== "tree" && state.cat !== "all" && it.category !== state.cat) return false;
      if (ignore !== "tree" && state.group && it.group !== state.group) return false;
      if (ignore !== "tree" && state.child && !inChild(it, state.child)) return false;
      if (ignore !== "page" && state.page && pageTypesOf(it).indexOf(state.page) < 0) return false;
      if (ignore !== "style" && state.style && it.styles.indexOf(state.style) < 0) return false;
      var sc = (it.screens || []).map(function (s) { return s.label + " " + s.pageType; }).join(" ");
      return matchQ([it.title, it.subtitle, it.group || "", (it.subgroups || []).join(" "), sc, it.styles.join(" "), (it.tags || []).join(" "), it.source, it.platform, catLabel(it.category)]);
    });
  }
  var TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
  var FOLDER = '<svg class="fi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  var CARET = '<svg class="caret" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  function renderTree() {
    var tx = DATA.insp.taxonomy, items = liveItems(), q = state.treeQ.toLowerCase();
    var segs = [{ k: "all", l: "全部" }].concat(tx.categories.map(function (c) { return { k: c.key, l: c.label }; }));
    $("#side-seg").innerHTML = segs.map(function (s) { return '<button role="tab" data-cat="' + s.k + '" class="' + (state.cat === s.k ? "active" : "") + '">' + s.l + "</button>"; }).join("");
    var html = '<button class="tn all ' + (state.cat === "all" && !state.group ? "active" : "") + '" data-node="all">' + FOLDER + '<span class="tl">全部灵感</span><span class="tc">' + items.length + "</span></button>";
    tx.categories.forEach(function (c) {
      if (state.cat !== "all" && c.key !== state.cat) return;
      var catItems = items.filter(function (it) { return it.category === c.key; });
      var catHit = !q || c.label.toLowerCase().indexOf(q) > -1;
      var groups = c.groups.map(function (g) {
        var kids = (g.children || []).filter(function (k) { return !q || catHit || g.name.toLowerCase().indexOf(q) > -1 || k.toLowerCase().indexOf(q) > -1; });
        var hit = catHit || g.name.toLowerCase().indexOf(q) > -1 || kids.length > 0;
        return { g: g, kids: q ? kids : (g.children || []), hit: hit };
      }).filter(function (x) { return x.hit; });
      if (q && !groups.length) return;
      var ckey = "c:" + c.key, cOpen = q ? true : !collapsed[ckey];
      if (state.cat === "all") {
        html += '<button class="tn cat ' + (cOpen ? "open" : "") + '" data-fold="' + ckey + '">' + CARET + FOLDER + '<span class="tl">' + esc(c.label) + '</span><span class="tc">' + catItems.length + "</span></button>";
      }
      if (!cOpen && state.cat === "all") return;
      html += '<div class="tg' + (state.cat === "all" ? " nested" : "") + '">';
      groups.forEach(function (x) {
        var g = x.g, gItems = catItems.filter(function (it) { return it.group === g.name; });
        var gkey = "g:" + c.key + ":" + g.name, hasKids = (g.children || []).length > 0;
        var gOpen = q ? true : !collapsed[gkey];
        var gActive = state.group === g.name && state.cat === c.key && !state.child;
        html += '<div class="tn-row"><button class="tn grp ' + (gActive ? "active" : "") + (gOpen ? " open" : "") + '" data-group="' + esc(g.name) + '" data-gcat="' + c.key + '">' +
          (hasKids ? '<span class="caret-btn" data-fold="' + gkey + '">' + CARET + "</span>" : '<span class="caret-sp"></span>') + FOLDER + '<span class="tl">' + esc(g.name) + '</span><span class="tc">' + gItems.length + "</span></button></div>";
        if (hasKids && gOpen) {
          html += '<div class="tk">';
          x.kids.forEach(function (k) {
            var n = gItems.filter(function (it) { return inChild(it, k); }).length;
            var on = state.child === k && state.group === g.name;
            html += '<button class="tn kid ' + (on ? "active" : "") + (n ? "" : " zero") + '" data-child="' + esc(k) + '" data-group="' + esc(g.name) + '" data-gcat="' + c.key + '"><span class="dot"></span><span class="tl">' + esc(k) + '</span><span class="tc">' + n + "</span></button>";
          });
          html += "</div>";
        }
      });
      html += "</div>";
    });
    if (q && html.indexOf("tn grp") < 0) html += '<p class="tree-empty">没有匹配的分类</p>';
    $("#tree").innerHTML = html;
  }
  function renderToolbar() {
    var tx = DATA.insp.taxonomy;
    var title = "全部灵感";
    if (state.child) title = state.group + " · " + state.child;
    else if (state.group) title = state.group;
    else if (state.cat !== "all") title = catLabel(state.cat);
    $("#insp-title").textContent = title;
    var pb = inspFiltered("page"), sb = inspFiltered("style");
    $("#page-select").innerHTML = '<option value="">全部页面</option>' + tx.pageTypes.map(function (p) {
      var n = pb.filter(function (it) { return pageTypesOf(it).indexOf(p) > -1; }).length;
      return '<option value="' + esc(p) + '"' + (state.page === p ? " selected" : "") + (n ? "" : " disabled") + ">" + esc(p) + (n ? " · " + n : "") + "</option>";
    }).join("");
    $("#style-select").innerHTML = '<option value="">全部风格</option>' + tx.styles.map(function (s) {
      var n = sb.filter(function (it) { return it.styles.indexOf(s) > -1; }).length;
      return '<option value="' + esc(s) + '"' + (state.style === s ? " selected" : "") + (n ? "" : " disabled") + ">" + esc(s) + (n ? " · " + n : "") + "</option>";
    }).join("");
  }
  function inspCard(it) {
    var n = screenCount(it);
    var pts = pageTypesOf(it).slice(0, 3).join(" / ");
    return '<div class="card icard" role="button" tabindex="0" data-id="' + esc(it.id) + '" aria-label="查看 ' + esc(it.title) + '">' +
      '<button class="del-btn" data-del="' + esc(it.id) + '" title="删除这条灵感" aria-label="删除 ' + esc(it.title) + '">' + TRASH + "</button>" +
      '<div class="thumb-wrap"><img loading="lazy" src="' + esc(it.image) + '" alt="' + esc(it.title) + '">' +
      '<span class="cat-pill cat-' + it.category.toLowerCase() + '">' + esc(catLabel(it.category)) + "</span>" +
      '<div class="hover-card"><div class="hc-in"><strong>' + esc(it.title) + "</strong><span>" + esc(it.source) + " · " + esc(it.group || "") + "</span>" +
      '<div class="hc-tags">' + (it.screens || []).map(function (s) { return "<i>" + esc(s.no) + " " + esc(s.label) + "</i>"; }).join("") + "</div></div></div></div>" +
      '<div class="icard-foot"><h3>' + esc(it.title) + '</h3><span class="icard-meta" title="' + esc(pts) + '">' + n + " 屏</span></div></div>";
  }
  function renderInsp() {
    renderTree(); renderToolbar();
    var list = inspFiltered();
    $("#insp-grid").innerHTML = list.map(inspCard).join("");
    $("#insp-count").textContent = list.length + " 套" + (list.length !== liveItems().length ? " / 共 " + liveItems().length + " 套" : "");
    $("#insp-empty").hidden = list.length > 0;
    $("#insp-reset").hidden = !(state.cat !== "all" || state.group || state.page || state.style || state.q);
    renderDeletedBtn();
  }

  /* ---------- gallery modal ---------- */
  function openInsp(id) {
    var it = DATA.insp.items.filter(function (x) { return x.id === id; })[0]; if (!it) return;
    gal = { it: it, pages: pages(it), idx: 0, zoom: false };
    if (state.page) { var k = gal.pages.map(function (p) { return p.pageType; }).indexOf(state.page); if (k > -1) gal.idx = k; }
    renderGallery(); openModal(); $("#modal").classList.add("gallery-mode");
  }
  function renderGallery() {
    var it = gal.it, p = gal.pages[gal.idx], multi = gal.pages.length > 1;
    var sw = it.colors.map(function (c) { return '<button class="swatch" data-hex="' + c + '" title="点击复制 ' + c + '"><i style="background:' + c + '"></i><span>' + c + "</span></button>"; }).join("");
    var crumb = [catLabel(it.category), it.group].concat(it.subgroups || []).filter(Boolean).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join('<i>›</i>');
    var pts = pageTypesOf(it).map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("");
    var thumbs = gal.pages.map(function (s, i) {
      return '<button class="gthumb ' + (i === gal.idx ? "active" : "") + '" data-gidx="' + i + '"><span class="gthumb-img"><img src="' + esc(s.image) + '" alt="' + esc(s.label) + '"></span><span class="gthumb-lb"><b>' + esc(s.no) + "</b>" + esc(s.label) + "</span></button>";
    }).join("");
    var screenList = !it.split ? '<div class="gscreens"><p class="block-title">本套包含</p><ol>' + (it.screens || []).map(function (s) { return "<li><b>" + esc(s.no) + "</b> " + esc(s.label) + ' <span>' + esc(s.pageType) + "</span></li>"; }).join("") + '</ol><p class="ghint">原稿为倾斜构图的样机展示，未拆分单屏，保留完整高清图。</p></div>' : "";
    $("#modal-body").innerHTML = '<div class="gallery">' +
      '<div class="gstage">' +
        '<div class="gcanvas' + (gal.zoom ? " zoom" : "") + (p.full ? " full" : "") + '" id="gcanvas"><img id="gimg" src="' + esc(p.image) + '" alt="' + esc(it.title + " · " + p.label) + '"></div>' +
        (multi ? '<button class="gnav prev" data-gstep="-1" aria-label="上一页"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button><button class="gnav next" data-gstep="1" aria-label="下一页"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>' : "") +
        '<div class="gcaption"><span>' + esc(p.no) + " · " + esc(p.label) + (p.full ? "" : " · " + esc(p.pageType)) + "</span><span>" + (gal.idx + 1) + " / " + gal.pages.length + (multi ? " · 点击图片放大，← → 切换" : " · 点击图片放大") + "</span></div>" +
        (multi ? '<div class="gthumbs">' + thumbs + "</div>" : "") +
      "</div>" +
      '<aside class="ginfo">' +
        '<button class="gdel" data-del="' + esc(it.id) + '" title="删除这套灵感">' + TRASH + "删除</button>" +
        '<div class="gcrumb">' + crumb + "</div>" +
        '<h2 id="modal-title">' + esc(it.title) + '</h2><p class="sub">' + esc(it.subtitle) + "</p>" +
        '<div class="gblock"><p class="block-title">页面类型 · ' + screenCount(it) + ' 屏</p><div class="tags">' + pts + "</div></div>" +
        screenList +
        '<div class="gblock"><p class="block-title">配色 · 点击复制</p><div class="swatches">' + sw + "</div></div>" +
        '<div class="gblock"><p class="block-title">设计拆解</p><ul class="notes">' + it.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul></div>" +
        (it.styles.length ? '<div class="gblock"><p class="block-title">风格</p><div class="tags">' + it.styles.map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("") + "</div></div>" : "") +
        '<div class="gfoot"><a class="src-link" href="' + esc(it.sourceUrl) + '" target="_blank" rel="noopener">' + ICON.ext + "来源 · " + esc(it.source) + '</a><button class="src-link as-btn" data-copy-ref="' + esc(it.id) + '">' + ICON.copy + "复制参考说明</button></div>" +
      "</aside></div>";
  }
  function gstep(d) { if (!gal) return; gal.idx = (gal.idx + d + gal.pages.length) % gal.pages.length; gal.zoom = false; renderGallery(); }
  function closeDrawer() { var sd = $("#side"); if (!sd) return; sd.classList.remove("open"); $("#side-backdrop").hidden = true; $("#drawer-btn").setAttribute("aria-expanded", "false"); }

  /* ---------- icons ---------- */
  /* ---------- icons ---------- */
  function renderIcons() {
    var f = DATA.icons.filters;
    $("#icon-tip").textContent = DATA.icons.tip;
    $("#icon-scene-chips").innerHTML = ["全部"].concat(f.cats).map(function (v) {
      var n = v === "全部" ? DATA.icons.sets.length : DATA.icons.sets.filter(function (s) { return s.cats.indexOf(v) > -1; }).length;
      var cur = state.iconScene || "全部";
      return '<button class="chip ' + (cur === v ? "active" : "") + '" data-iscene="' + esc(v) + '">' + esc(v) + '<span class="n">' + n + "</span></button>";
    }).join("");
    var list = iconFiltered();
    $("#icon-grid").innerHTML = list.map(function (s) {
      var samples = s.samples.map(function (x, i) { return '<button class="sample" data-svg="' + esc(s.id) + ':' + i + '" title="' + esc(x.name) + (x.svg ? " · 点击复制 SVG" : "") + '">' + (x.svg ? x.svg : '<img src="' + esc(x.png) + '" alt="' + esc(x.name) + '" loading="lazy">') + "</button>"; }).join("");
      var tags = s.cats.concat(s.styles).filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("");
      return '<article class="card icon-card"><div class="icon-head"><h3>' + esc(s.name) + "</h3><span>" + esc(s.nameZh) + " · " + esc(s.count) + "</span></div>" +
        '<div class="samples">' + samples + '</div><p class="icon-note">' + esc(s.note) + "</p>" +
        '<dl class="kv res-kv"><dt>商用协议</dt><dd><span class="lic">' + esc(s.license) + "</span></dd><dt>Figma 用法</dt><dd>" + esc(s.figma) + "</dd><dt>风格</dt><dd>" + esc(s.stroke) + "</dd></dl>" +
        '<div class="tags">' + tags + '</div><div class="icon-actions"><button class="btn primary" data-copy-icon="' + esc(s.id) + '">' + ICON.copy + '复制调用说明</button><a class="btn" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + ICON.ext + "官网</a></div></article>";
    }).join("");
    $("#icon-count").textContent = "共 " + list.length + " 套图标 · 点击样例图标可复制 SVG";
    $("#icon-empty").hidden = list.length > 0;
  }
  function iconFiltered() {
    return DATA.icons.sets.filter(function (s) {
      if (state.iconScene && s.cats.indexOf(state.iconScene) < 0) return false;
      return matchQ([s.name, s.nameZh, s.cats.join(" "), s.styles.join(" "), s.variants.join(" "), s.note, s.license]);
    });
  }
  function renderComponents() {
    var c = DATA.comps; if (!c) return;
    $("#comp-tip").textContent = c.tip;
    var total = 0;
    $("#comp-groups").innerHTML = c.groups.map(function (g) {
      var list = c.items.filter(function (x) { return x.group === g && matchQ([x.name, x.ends.join(" "), x.style, x.license, x.highlights.join(" "), x.group]); });
      total += list.length;
      if (!list.length) return "";
      return '<section class="doc-section comp-section"><h2>' + esc(g) + '</h2><div class="grid comp-grid">' + list.map(function (x) {
        return '<article class="card comp-card"><div class="comp-head"><h3>' + esc(x.name) + '</h3><span class="lic">' + esc(x.license) + "</span></div>" +
          '<div class="tags">' + x.ends.map(function (e) { return '<span class="tag end">' + esc(e) + "</span>"; }).join("") + "</div>" +
          '<p class="comp-style">' + esc(x.style) + "</p>" +
          '<ul class="notes comp-hl">' + x.highlights.map(function (h) { return "<li>" + esc(h) + "</li>"; }).join("") + "</ul>" +
          '<div class="icon-actions"><a class="btn primary" href="' + esc(x.docs) + '" target="_blank" rel="noopener">' + ICON.ext + "官方文档</a><a class=\"btn\" href=\"" + esc(x.figma) + '" target="_blank" rel="noopener" title="' + esc(x.figmaLabel) + '">' + ICON.ext + "Figma 资源</a></div>" +
          '<p class="comp-fig">' + esc(x.figmaLabel) + "</p></article>";
      }).join("") + "</div></section>";
    }).join("");
    $("#comp-empty").hidden = total > 0;
  }
  function renderResources() {
    document.querySelectorAll("[data-res]").forEach(function (b) { b.classList.toggle("active", b.dataset.res === resTab); b.setAttribute("aria-selected", b.dataset.res === resTab); });
    $("#res-icons").hidden = resTab !== "icons";
    $("#res-components").hidden = resTab !== "components";
    if (resTab === "icons") renderIcons(); else renderComponents();
  }

  /* ---------- delete ---------- */
  function toastAction(msg, label, fn) {
    var t = $("#toast");
    t.innerHTML = "<span>" + esc(msg) + '</span><button class="toast-act" id="toast-act">' + esc(label) + "</button>";
    t.classList.add("show", "action");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("show", "action"); t.textContent = ""; }, 5000);
    $("#toast-act").onclick = function () { clearTimeout(toast._t); t.classList.remove("show", "action"); t.textContent = ""; fn(); };
  }
  function deleteItem(id) {
    if (deleted.indexOf(id) < 0) deleted.push(id);
    saveDeleted();
    if (!$("#modal").hidden) closeModal();
    renderInsp();
    var it = DATA.insp.items.filter(function (x) { return x.id === id; })[0];
    toastAction("已删除「" + (it ? it.title : id) + "」", "撤销", function () { restoreItem(id); });
  }
  function restoreItem(id) {
    deleted = id ? deleted.filter(function (x) { return x !== id; }) : [];
    saveDeleted(); renderInsp(); renderDeletedPanel();
    toast(id ? "已恢复" : "已全部恢复");
  }
  function renderDeletedBtn() {
    var w = $("#deleted-wrap"); if (!w) return;
    var ids = deleted.filter(function (id) { return DATA.insp.items.some(function (x) { return x.id === id; }); });
    w.hidden = ids.length === 0;
    $("#deleted-n").textContent = ids.length;
    if (!ids.length) $("#deleted-panel").hidden = true;
  }
  function renderDeletedPanel() {
    var list = deleted.map(function (id) { return DATA.insp.items.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean);
    $("#deleted-panel").innerHTML = '<div class="dp-head"><strong>已删除的灵感</strong><span>' + list.length + ' 条 · 仅在本设备隐藏</span></div>' +
      (list.length ? '<ul>' + list.map(function (it) { return '<li><img src="' + esc(it.image) + '" alt=""><span>' + esc(it.title) + '</span><button class="link-btn" data-restore="' + esc(it.id) + '">恢复</button></li>'; }).join("") + "</ul>" : '<p class="dp-empty">没有已删除的灵感</p>') +
      '<div class="dp-foot"><button class="btn" data-restore-all' + (list.length ? "" : " disabled") + '>全部恢复</button><button class="btn primary" data-copy-del' + (list.length ? "" : " disabled") + ">" + ICON.copy + "复制删除指令发给 Penny</button></div>";
  }
  function iconUsage(s) {
    return ["【" + s.name + "】" + s.nameZh, "风格：" + s.stroke, "授权：" + s.license, "官网：" + s.url, "Figma：" + s.figma, "安装：" + s.npm, "调用示例：", s.usage, "Iconify 前缀：" + s.iconify + "（可用 https://api.iconify.design/" + s.iconify + "/图标名.svg 直接取 SVG）", "规范：整套设计只用这一套，描边粗细全站统一。"].join("\n");
  }

  /* ---------- docs ---------- */
  function renderDocs() {
    var d = DATA.docs, p = d.privateRepo;
    $("#private-card").href = p.url;
    $("#private-card").innerHTML = '<span class="lock">' + ICON.lock + '</span><div><h3>' + esc(p.title) + "</h3><p>" + esc(p.desc) + '</p><div class="proj">' + p.projects.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + '</div></div><span class="go">打开私密仓库 →</span>';
    var total = 0;
    $("#doc-sections").innerHTML = d.sections.map(function (sec) {
      var list = d.docs.filter(function (x) { return x.section === sec.key && matchQ([x.title, x.desc, x.tags.join(" "), x.content]); });
      total += list.length;
      if (!list.length) return "";
      return '<section class="doc-section"><h2>' + esc(sec.title) + "</h2><p>" + esc(sec.desc) + '</p><div class="grid doc-grid">' + list.map(function (x) {
        return '<button class="card doc-card" data-doc="' + esc(x.id) + '"><span class="doc-icon">' + (sec.key === "ai" ? ICON.bot : ICON.doc) + "</span><h3>" + esc(x.title) + "</h3><p>" + esc(x.desc) + '</p><div class="tags">' + x.tags.map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("") + "</div></button>";
      }).join("") + "</div></section>";
    }).join("");
    $("#doc-empty").hidden = total > 0;
  }
  function inline(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>").replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }
  function md(src) {
    var lines = src.split("\n"), out = [], i = 0;
    while (i < lines.length) {
      var l = lines[i];
      if (/^\s*$/.test(l)) { i++; continue; }
      var h = l.match(/^(#{1,3})\s+(.*)/);
      if (h) { out.push("<h" + h[1].length + ">" + inline(h[2]) + "</h" + h[1].length + ">"); i++; continue; }
      if (/^---+\s*$/.test(l)) { out.push("<hr>"); i++; continue; }
      if (/^\s*```/.test(l)) { var code = []; i++; while (i < lines.length && !/^\s*```/.test(lines[i])) { code.push(lines[i]); i++; } i++; out.push('<div class="codeblock"><button class="code-copy" data-copy-code>\u590d\u5236</button><pre>' + esc(code.join("\n")) + "</pre></div>"); continue; }
      if (/^>/.test(l)) { var q = []; while (i < lines.length && /^>/.test(lines[i])) { q.push("<p>" + inline(lines[i].replace(/^>\s?/, "")) + "</p>"); i++; } out.push("<blockquote>" + q.join("") + "</blockquote>"); continue; }
      if (/^\|/.test(l)) {
        var rows = []; while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
        var cells = function (r) { return r.replace(/^\||\|\s*$/g, "").split("|").map(function (c) { return c.trim(); }); };
        var head = cells(rows[0]), body = rows.slice(/^\|[\s:|-]+\|?\s*$/.test(rows[1] || "") ? 2 : 1);
        out.push('<div class="table-wrap"><table><thead><tr>' + head.map(function (c) { return "<th>" + inline(c) + "</th>"; }).join("") + "</tr></thead><tbody>" + body.map(function (r) { return "<tr>" + cells(r).map(function (c) { return "<td>" + inline(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>");
        continue;
      }
      if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
        var ordered = /^\s*\d+\./.test(l), items = [];
        while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
          var t = lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ""), sub = /^\s{2,}/.test(lines[i]);
          var task = t.match(/^\[( |x)\]\s*(.*)/);
          var li = task ? '<li class="task"><input type="checkbox" disabled' + (task[1] === "x" ? " checked" : "") + ">" + inline(task[2]) + "</li>" : "<li" + (sub ? ' style="margin-left:18px"' : "") + ">" + inline(t) + "</li>";
          items.push(li); i++;
        }
        out.push((ordered ? "<ol>" : "<ul>") + items.join("") + (ordered ? "</ol>" : "</ul>")); continue;
      }
      var para = []; while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|>|\||\s*([-*]|\d+\.)\s|---)/.test(lines[i])) { para.push(inline(lines[i])); i++; }
      out.push("<p>" + para.join("<br>") + "</p>");
    }
    return out.join("\n");
  }
  function openDoc(id) {
    var x = DATA.docs.docs.filter(function (d) { return d.id === id; })[0]; if (!x) return;
    $("#modal-body").innerHTML = '<div class="reader"><div class="reader-head"><div class="tags">' + x.tags.map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("") + '</div><button class="btn primary" data-copy-md="' + esc(x.id) + '">' + ICON.copy + '复制 Markdown</button></div><div class="md" id="modal-title">' + md(x.content) + "</div></div>";
    openModal();
  }

  /* ---------- modal ---------- */
  var lastFocus = null;
  function openModal() { lastFocus = document.activeElement; $("#modal").hidden = false; document.body.style.overflow = "hidden"; $("#modal-body").scrollTop = 0; $(".modal-close").focus(); }
  function closeModal() { $("#modal").hidden = true; $("#modal").classList.remove("gallery-mode"); gal = null; document.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); }

  function render() { if (!DATA.insp) return; if (state.tab === "inspiration") renderInsp(); else if (state.tab === "icons") renderResources(); else renderDocs(); }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-tab],[data-res],[data-del],[data-restore],[data-restore-all],[data-copy-del],[data-svg],#deleted-btn,[data-cat],[data-fold],[data-node],[data-group],[data-child],[data-istyle],[data-iscene],[data-id],[data-doc],[data-hex],[data-copy-icon],[data-copy-md],[data-copy-ref],[data-close],[data-gidx],[data-gstep],#gcanvas,#drawer-btn,#side-close,#side-backdrop,#insp-reset");
    if (!t) return;
    var ds = t.dataset;
    if (ds.del) { e.stopPropagation(); return deleteItem(ds.del); }
    if (t.id === "deleted-btn" || t.closest("#deleted-btn")) { var pn = $("#deleted-panel"); pn.hidden = !pn.hidden; if (!pn.hidden) renderDeletedPanel(); return; }
    if (ds.restore) return restoreItem(ds.restore);
    if (t.hasAttribute("data-restore-all")) return restoreItem(null);
    if (t.hasAttribute("data-copy-del")) { var ids = deleted.filter(function (id) { return DATA.insp.items.some(function (x) { return x.id === id; }); }); return copy("请帮我从脑雾灵感库永久删除这几条：" + ids.join(", "), "已复制删除指令，发给 Penny 即可"); }
    if (ds.res) { resTab = ds.res; return renderResources(); }
    if (ds.svg) { var pr = ds.svg.split(":"); var st = DATA.icons.sets.filter(function (x) { return x.id === pr[0]; })[0]; var sm = st.samples[+pr[1]]; if (sm.svg) return copy(sm.svg, "已复制 " + st.name + " · " + sm.name + " 的 SVG，可直接粘贴进 Figma"); return; }
    if (ds.tab) { location.hash = ds.tab; return; }
    if (t.classList.contains("caret-btn")) { collapsed[ds.fold] = !collapsed[ds.fold]; return renderTree(); }
    if (ds.fold) { collapsed[ds.fold] = !collapsed[ds.fold]; return renderTree(); }
    if (ds.node === "all") { state.cat = "all"; state.group = null; state.child = null; closeDrawer(); return renderInsp(); }
    if (ds.cat) { state.cat = ds.cat; state.group = null; state.child = null; return renderInsp(); }
    if (ds.child) { var same = state.child === ds.child && state.group === ds.group; state.cat = ds.gcat; state.group = ds.group; state.child = same ? null : ds.child; closeDrawer(); return renderInsp(); }
    if (ds.group) { var same2 = state.group === ds.group && state.cat === ds.gcat && !state.child; state.cat = ds.gcat; state.group = same2 ? null : ds.group; state.child = null; if (same2) state.cat = "all"; closeDrawer(); return renderInsp(); }
    if (ds.istyle) { state.iconStyle = ds.istyle === "全部" ? null : ds.istyle; return renderIcons(); }
    if (ds.iscene) { state.iconScene = ds.iscene === "全部" ? null : ds.iscene; return renderIcons(); }
    if (ds.id) return openInsp(ds.id);
    if (ds.doc) return openDoc(ds.doc);
    if (ds.gidx != null && gal) { gal.idx = +ds.gidx; gal.zoom = false; return renderGallery(); }
    if (ds.gstep && gal) return gstep(+ds.gstep);
    if (t.id === "gcanvas") { gal.zoom = !gal.zoom; t.classList.toggle("zoom", gal.zoom); return; }
    if (ds.hex) return copy(ds.hex, "已复制色值 " + ds.hex);
    if (t.id === "drawer-btn") { $("#side").classList.add("open"); $("#side-backdrop").hidden = false; t.setAttribute("aria-expanded", "true"); return; }
    if (t.id === "side-close" || t.id === "side-backdrop") return closeDrawer();
    if (ds.copyIcon) { var s = DATA.icons.sets.filter(function (x) { return x.id === ds.copyIcon; })[0]; return copy(iconUsage(s), "已复制 " + s.name + " 调用说明"); }
    if (t.hasAttribute("data-copy-code")) { var pre = t.parentNode.querySelector("pre"); return copy(pre.textContent, "\u5df2\u590d\u5236\u8fd9\u6bb5\u8bdd\u672f"); }
    if (ds.copyMd) { var d = DATA.docs.docs.filter(function (x) { return x.id === ds.copyMd; })[0]; return copy(d.content, "已复制 Markdown"); }
    if (ds.copyRef) { var it = DATA.insp.items.filter(function (x) { return x.id === ds.copyRef; })[0]; return copy("参考图：" + it.title + "（" + it.subtitle + "）\n来源：" + it.sourceUrl + "\n配色：" + it.colors.join(" / ") + "\n借鉴点：\n- " + it.notes.join("\n- "), "已复制参考说明"); }
    if (t.hasAttribute("data-close")) return closeModal();
    if (t.id === "insp-reset") { state.cat = "all"; state.group = null; state.child = null; state.page = null; state.style = null; state.q = ""; $("#search").value = ""; return renderInsp(); }
  });
  document.addEventListener("click", function (e) { var pn = $("#deleted-panel"); if (pn && !pn.hidden && !e.target.closest("#deleted-wrap") && !(e.composedPath && e.composedPath().some(function (n) { return n.id === "deleted-wrap"; }))) pn.hidden = true; });
  document.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("icard")) { e.preventDefault(); openInsp(e.target.dataset.id); } });
  $("#page-select").addEventListener("change", function (e) { state.page = e.target.value || null; renderInsp(); });
  $("#style-select").addEventListener("change", function (e) { state.style = e.target.value || null; renderInsp(); });
  $("#tree-q").addEventListener("input", function (e) { state.treeQ = e.target.value.trim(); renderTree(); });
  $("#search").addEventListener("input", function (e) { state.q = e.target.value.trim(); render(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("#modal").hidden) closeModal();
    else if (e.key === "Escape") closeDrawer();
    if (gal && !$("#modal").hidden && (e.key === "ArrowLeft" || e.key === "ArrowRight") && gal.pages.length > 1) { e.preventDefault(); gstep(e.key === "ArrowLeft" ? -1 : 1); }
    if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); $("#search").focus(); }
  });
  window.addEventListener("hashchange", function () { setTab(location.hash.slice(1)); });

  Promise.all(["data/inspiration.json", "data/icons.json", "data/docs.json", "data/components.json"].map(function (u) { return fetch(u, { cache: "no-cache" }).then(function (r) { return r.json(); }); }))
    .then(function (r) {
      DATA.insp = r[0]; DATA.icons = r[1]; DATA.docs = r[2]; DATA.comps = r[3];
      $("#updated").textContent = "最近更新：" + DATA.insp.updatedAt;
      setTab(location.hash.slice(1) || "inspiration");
    })
    .catch(function () { document.querySelector("main").innerHTML = '<div class="empty">数据加载失败，请刷新重试。</div>'; });
})();
