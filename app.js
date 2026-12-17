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
    var catItemsAll = state.cat === "all" ? items : items.filter(function (it) { return it.category === state.cat; });
    var allLabel = state.cat === "all" ? "全部灵感" : "全部" + (state.cat === "B" ? " " : "") + catLabel(state.cat);
    var html = '<button class="tn all ' + (!state.group ? "active" : "") + '" data-node="all">' + FOLDER + '<span class="tl">' + esc(allLabel) + '</span><span class="tc">' + catItemsAll.length + "</span></button>";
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
    var folderTotal = liveItems().filter(function (it) {
      if (state.cat !== "all" && it.category !== state.cat) return false;
      if (state.group && it.group !== state.group) return false;
      if (state.child && !inChild(it, state.child)) return false;
      return true;
    }).length;
    $("#insp-count").textContent = list.length !== folderTotal ? list.length + " 套 / 共 " + folderTotal + " 套" : folderTotal + " 套";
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
  /* ---------- v6 组件库：场景筛选 + 卡片目录 + 点击展开实景组件规范 ---------- */
  var cgLib = null, cgPage = 1, cgSeg = "全部", cgTab = 0, cgChip = 0;
  var compScene = null, compQ = "";
  var CG_SPEC = {
    btn: ["按钮高度：大 40px / 中 32px（移动端 44px）/ 小 24px", "左右内边距：大 16px / 中 12–16px / 小 8px", "按钮间距 8px；图标与文字间距 6px；图标 14–16px", "主按钮一个页面区域只放一个，次要操作用次按钮或文字按钮", "禁用态透明度约 40%，不可点击"],
    tag: ["Tag 高度 22px（小 20px），左右内边距 8px，字号 12px", "状态色：进行中=主色，已完成=绿 #16A34A，待审核=橙 #D97706，异常=红 #DC2626，草稿=灰", "数量徽章最小宽 18px、高 18px，超过 99 显示 99+", "同一列表里状态色含义保持一致，不要只靠颜色，配文字"],
    filter: ["筛选控件高度与按钮一致（32px，移动端 44px）", "控件间距 8–12px，筛选区与表格间距 16px", "搜索框宽 200–280px，下拉 140–180px，日期范围 240–280px", "「查询」为主按钮放右侧，「重置」为次按钮", "标签文字 14px，占位文字用浅灰"],
    form: ["单选 / 复选框 16px，与文字间距 8px，选项间距 16–24px", "Switch 宽 40–44px、高 22–24px，移动端可放大到 52×32px", "滑块轨道高 4px，滑块直径 14–16px", "分段控制器高度 32px，内边距 2px，选中项白底 + 轻阴影"],
    kpi: ["卡片内边距 20–24px，卡片间距 16px", "指标名称 14px 灰色，主数字 28–32px 半粗", "环比标签 12px，上升绿 / 下降红，配箭头", "迷你趋势条高 32–40px，柱间距 4px"],
    table: ["表头高 44–48px，背景浅灰，字号 14px 中粗", "数据行高 48px（紧凑 40px），单元格左右内边距 16px", "状态用胶囊 Tag；操作列文字按钮间距 12–16px", "分页器高 32px，与表格间距 16px，右对齐", "数字列右对齐，文本列左对齐"],
    feedback: ["Toast 距顶部 24px 或底部居中，停留 2–3 秒", "确认弹窗宽 400–520px，内边距 24px，按钮右对齐间距 8px", "危险操作确认按钮用危险色", "空状态插画 80–120px，说明文字 14px 灰色，可附一个主操作按钮"],
    mobile: ["手机画板 375×812，左右安全边距 16px", "顶部导航栏高 44px，标题 17px 中粗", "分类胶囊高 28–32px，间距 8px", "底部 TabBar 高 50px + 底部安全区，图标 22–24px，文字 10–11px", "可点击区域不小于 44×44px"]
  };
  function cgSpec(k) { return '<button class="cg-spec-btn" data-cg-spec="' + k + '">查看规范</button><div class="cg-spec" data-cg-specbox="' + k + '" hidden><ul>' + CG_SPEC[k].map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>"; }
  function cgBlock(k, no, title, desc, body, wide) { var sp = cgSpec(k); return '<section class="cg-block' + (wide ? " wide" : "") + '"><header class="cg-head"><div><h3><span>' + no + "</span>" + title + "</h3><p>" + desc + "</p></div>" + sp.split("<div")[0] + "</header>" + "<div" + sp.split("<div")[1] + '<div class="cg-body">' + body + "</div></section>"; }
  var CGI = {
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    empty: '<svg viewBox="0 0 120 80"><rect x="24" y="14" width="72" height="54" rx="8"/><path d="M24 30h72M36 42h30M36 52h44"/><circle cx="88" cy="58" r="12"/><path d="m97 67 8 8"/></svg>'
  };
  var CG_ROWS = [
    ["KC-101", "UI 设计基础", "教师端", "林老师", "进行中"], ["KC-102", "交互设计方法", "学生端", "周老师", "已完成"], ["KC-103", "品牌视觉实训", "教师端", "陈老师", "待审核"],
    ["KC-104", "三维建模入门", "管理端", "王老师", "草稿"], ["KC-105", "AIGC 图像创作", "学生端", "赵老师", "进行中"], ["KC-106", "版式设计", "教师端", "孙老师", "异常告警"],
    ["KC-107", "动态图形设计", "学生端", "李老师", "已完成"], ["KC-108", "用户研究方法", "管理端", "郑老师", "待审核"], ["KC-109", "信息可视化", "教师端", "钱老师", "进行中"]
  ];
  var CG_TONE = { "进行中": "info", "已完成": "ok", "待审核": "warn", "异常告警": "bad", "草稿": "gray" };
  function cgTable() {
    var rows = CG_ROWS.slice((cgPage - 1) * 3, cgPage * 3);
    return '<div class="ui-table-wrap"><table class="ui-table"><thead><tr><th>课程编号</th><th>课程名称</th><th>所属端</th><th>负责人</th><th>状态</th><th class="r">操作</th></tr></thead><tbody>' +
      rows.map(function (r) { return "<tr><td class=\"mono\">" + r[0] + "</td><td>" + r[1] + "</td><td>" + r[2] + "</td><td>" + r[3] + '</td><td><span class="ui-tag ' + CG_TONE[r[4]] + '">' + r[4] + '</span></td><td class="r"><button class="ui-link" data-cg-toast="已打开「' + r[1] + "」详情\">查看</button><button class=\"ui-link\" data-cg-toast=\"进入「" + r[1] + "」编辑\">编辑</button></td></tr>"; }).join("") +
      '</tbody></table></div><div class="ui-pager"><span>共 ' + CG_ROWS.length + ' 条</span>' + [1, 2, 3].map(function (n) { return '<button class="pg' + (n === cgPage ? " active" : "") + '" data-cg-page="' + n + '">' + n + "</button>"; }).join("") + "</div>";
  }
  function cgBars(vals) { return '<div class="kpi-bars">' + vals.map(function (v, i) { return '<i style="height:' + v + '%" class="' + (i === vals.length - 1 ? "last" : "") + '"></i>'; }).join("") + "</div>"; }
  function cgGallery() {
    var b = [];
    b.push(cgBlock("btn", "①", "按钮与操作层级", "主次分明，点一下有按压反馈",
      '<div class="cg-row"><button class="ui-btn primary">主按钮</button><button class="ui-btn secondary">次按钮</button><button class="ui-btn outline">线框按钮</button><button class="ui-btn text">文字按钮</button><button class="ui-btn danger">危险按钮</button><button class="ui-btn secondary icon" aria-label="新增">' + CGI.plus + '</button><button class="ui-btn primary" disabled>禁用态</button></div>' +
      '<div class="cg-row cg-sub"><span class="cg-lbl">尺寸</span><button class="ui-btn primary lg">大 40</button><button class="ui-btn primary">中 32</button><button class="ui-btn primary sm">小 24</button></div>'));
    b.push(cgBlock("tag", "②", "状态标签与徽章", "B 端高频状态、数量徽章、角色标签",
      '<div class="cg-row">' + ["进行中", "已完成", "待审核", "异常告警", "草稿"].map(function (t) { return '<span class="ui-tag ' + CG_TONE[t] + '"><i></i>' + t + "</span>"; }).join("") + "</div>" +
      '<div class="cg-row cg-sub"><span class="cg-lbl">徽章</span><span class="ui-badge-wrap">消息<span class="ui-badge">8</span></span><span class="ui-badge-wrap">待办<span class="ui-badge">99+</span></span><span class="ui-dot"></span></div>' +
      '<div class="cg-row cg-sub"><span class="cg-lbl">角色</span><span class="ui-role">教师端</span><span class="ui-role">学生端</span><span class="ui-role">管理端</span></div>'));
    b.push(cgBlock("filter", "③", "输入框与筛选栏", "列表页顶部标准筛选组合，可直接输入和点选",
      '<div class="ui-filter"><label class="ui-input">' + CGI.search + '<input type="search" placeholder="搜索课程名称 / 编号"></label>' +
      '<label class="ui-select"><select><option>全部所属端</option><option>教师端</option><option>学生端</option><option>管理端</option></select>' + CGI.down + "</label>" +
      '<label class="ui-select"><select><option>全部状态</option><option>进行中</option><option>已完成</option><option>待审核</option></select>' + CGI.down + "</label>" +
      '<span class="ui-date"><input type="date" aria-label="开始日期"><em>至</em><input type="date" aria-label="结束日期"></span>' +
      '<button class="ui-btn secondary" data-cg-reset>重置</button><button class="ui-btn primary" data-cg-toast="已按条件查询">查询</button></div>', true));
    b.push(cgBlock("form", "④", "表单控件与开关", "单选、复选、开关、滑块、分段控制器，都可点按",
      '<div class="cg-row"><label class="ui-radio"><input type="radio" name="cg-r" checked><i></i>按课程</label><label class="ui-radio"><input type="radio" name="cg-r"><i></i>按教师</label></div>' +
      '<div class="cg-row cg-sub"><label class="ui-check"><input type="checkbox" checked><i></i>站内通知</label><label class="ui-check"><input type="checkbox"><i></i>邮件通知</label><label class="ui-check"><input type="checkbox" disabled><i></i>禁用</label></div>' +
      '<div class="cg-row cg-sub"><span class="cg-lbl">开关</span><label class="ui-switch"><input type="checkbox" checked><i></i></label><span class="cg-lbl">滑块</span><input class="ui-range" type="range" min="0" max="100" value="60" aria-label="滑块"></div>' +
      '<div class="cg-row cg-sub"><div class="ui-seg" id="cg-seg">' + ["全部", "本周", "本月"].map(function (s) { return '<button data-cg-seg="' + s + '" class="' + (cgSeg === s ? "active" : "") + '">' + s + "</button>"; }).join("") + "</div></div>"));
    b.push(cgBlock("kpi", "⑤", "指标卡片（KPI Card）", "仪表盘 / 教务后台常用数据卡",
      '<div class="kpi-grid">' + [
        ["在学学生", "12,480", "+8.2%", "up", [40, 55, 48, 62, 70, 66, 82]],
        ["本学期开课", "326", "+3.1%", "up", [60, 52, 58, 50, 64, 70, 74]],
        ["作业逾期率", "4.6%", "-1.4%", "down", [80, 72, 75, 64, 58, 52, 46]]
      ].map(function (k) { return '<div class="kpi"><span class="kpi-name">' + k[0] + '</span><div class="kpi-main"><strong>' + k[1] + '</strong>' + cgBars(k[4]) + '</div><span class="kpi-trend ' + k[3] + '">' + (k[3] === "up" ? "↑" : "↓") + " " + k[2] + " 较上月</span></div>"; }).join("") + "</div>", true));
    b.push(cgBlock("table", "⑥", "B 端数据表格与分页", "教务 / 课程管理示例表，点分页可切页", '<div id="cg-table">' + cgTable() + "</div>", true));
    b.push(cgBlock("feedback", "⑦", "反馈与弹窗", "轻提示、确认弹窗、空状态",
      '<div class="fb-grid"><div class="fb-left"><div class="cg-row"><button class="ui-btn primary" data-cg-toast="保存成功">弹出 Toast</button><button class="ui-btn danger" data-cg-modal>打开确认弹窗</button></div>' +
      '<div class="ui-toast-demo"><i>✓</i><span>保存成功，课程已发布</span></div><p class="cg-hint">Toast 轻提示样式示例</p></div>' +
      '<div class="ui-empty">' + CGI.empty + "<strong>暂无数据</strong><span>还没有符合条件的课程，试试调整筛选条件</span><button class=\"ui-btn primary\" data-cg-toast=\"已打开新建课程\">新建课程</button></div></div>"));
    b.push(cgBlock("mobile", "⑧", "移动端常用组件", "手机框内预览，分类胶囊和底部 TabBar 可切换",
      '<div class="phone"><div class="ph-status"><span>9:41</span><span>●●●</span></div><div class="ph-nav"><span>‹</span><strong>课程中心</strong><span>⌕</span></div>' +
      '<div class="ph-chips" id="cg-chips">' + ["全部", "设计基础", "交互", "AIGC", "品牌"].map(function (c, i) { return '<button data-cg-chip="' + i + '" class="' + (cgChip === i ? "active" : "") + '">' + c + "</button>"; }).join("") + "</div>" +
      '<div class="ph-cards"><div class="ph-card"><div class="ph-thumb a"></div><div><strong>UI 设计基础</strong><span>林老师 · 32 课时</span><em>进行中</em></div></div><div class="ph-card"><div class="ph-thumb b"></div><div><strong>AIGC 图像创作</strong><span>赵老师 · 24 课时</span><em>待开始</em></div></div></div>' +
      '<div class="ph-tabbar" id="cg-tabbar">' + [["⌂", "首页"], ["▤", "课程"], ["✦", "AI 助手"], ["☺", "我的"]].map(function (t, i) { return '<button data-cg-tab="' + i + '" class="' + (cgTab === i ? "active" : "") + '"><b>' + t[0] + "</b>" + t[1] + "</button>"; }).join("") + "</div></div>"));
    return b.join("");
  }

  function compLibs() { return (DATA.comps && DATA.comps.items) || []; }
  function compById(id) { return compLibs().filter(function (x) { return x.id === id; })[0]; }
  function cgVars(x) {
    return "--p:" + x.primary + ";--p-soft:" + x.primarySoft + ";--r:" + x.radius + ";--rb:" + x.cardRadius + ";--btn-r:" + x.btnRadius +
      ";--bd:" + x.border + ";--fill:" + x.fill + ";--tx:" + x.text + ";--mut:" + x.muted + ";--softbtn:" + x.secondaryBg + ";--shadow:" + x.shadow +
      ";--ctl:" + (x.scene === "移动端" ? "36px" : x.controlHeight) + ";--fs:14px";
  }
  function compFiltered() {
    var q1 = compQ.toLowerCase(), q2 = state.q.toLowerCase();
    return compLibs().filter(function (x) {
      if (compScene && x.scene !== compScene) return false;
      var hay = [x.name, x.scene, x.style, x.license, x.summary, x.group, (x.ends || []).join(" "), (x.tags || []).join(" "), (x.highlights || []).join(" ")].join(" ").toLowerCase();
      if (q1 && hay.indexOf(q1) < 0) return false;
      if (q2 && hay.indexOf(q2) < 0) return false;
      return true;
    });
  }
  function compCard(x) {
    var figLabel = /figma\.com/i.test(x.figma || "") ? "Figma" : "设计资源";
    return '<article class="comp-dir-card" data-comp-open="' + esc(x.id) + '" tabindex="0" role="button" aria-label="查看 ' + esc(x.name) + ' 组件规范" style="' + cgVars(x) + '">' +
      '<header class="cdc-head"><div class="cdc-title"><h3>' + esc(x.name) + '</h3><span class="cdc-scene">' + esc(x.scene) + '</span></div><span class="lic">' + esc(x.license) + "</span></header>" +
      '<div class="cdc-preview" aria-hidden="false">' +
        '<div class="cdc-ui"><span class="ui-btn primary">主按钮</span><span class="ui-btn secondary">次按钮</span><span class="ui-tag info"><i></i>进行中</span><span class="cdc-input">' + CGI.search + "搜索</span></div>" +
        '<div class="cdc-tokens">' +
          '<button class="cdc-tok" data-cg-copy="' + esc(x.primary) + '" title="点击复制主色"><i style="background:' + esc(x.primary) + '"></i>主色 ' + esc(x.primary) + "</button>" +
          '<button class="cdc-tok" data-cg-copy="' + esc(x.radius) + '" title="点击复制圆角"><i class="rad" style="border-radius:' + esc(x.radius) + '"></i>圆角 ' + esc(x.radius) + "</button>" +
          '<button class="cdc-tok" data-cg-copy="' + esc(x.controlHeight) + '" title="点击复制控件高度">控件 ' + esc(x.controlHeight) + "</button>" +
        "</div></div>" +
      '<p class="cdc-note">' + esc(x.summary) + "</p>" +
      '<div class="cdc-tags">' + (x.tags || []).map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("") + "</div>" +
      '<footer class="cdc-actions"><button class="btn primary" data-comp-open="' + esc(x.id) + '">查看组件规范</button>' +
        '<a class="btn" href="' + esc(x.docs) + '" target="_blank" rel="noopener">' + ICON.ext + "官网</a>" +
        (x.figma ? '<a class="btn" href="' + esc(x.figma) + '" target="_blank" rel="noopener" title="' + esc(x.figmaLabel || "") + '">' + ICON.ext + figLabel + "</a>" : "") +
      "</footer></article>";
  }
  function renderComponents() {
    var c = DATA.comps; if (!c) return;
    var scenes = c.scenes || ["全部"];
    $("#comp-scene-chips").innerHTML = scenes.map(function (v) {
      var n = v === "全部" ? c.items.length : c.items.filter(function (x) { return x.scene === v; }).length;
      var cur = compScene || "全部";
      return '<button class="chip ' + (cur === v ? "active" : "") + '" data-cscene="' + esc(v) + '">' + esc(v) + '<span class="n">' + n + "</span></button>";
    }).join("");
    $("#comp-tip").textContent = c.tip;
    var list = compFiltered();
    $("#comp-dir-grid").innerHTML = list.map(compCard).join("");
    $("#comp-count").textContent = "共 " + list.length + " 套组件库" + (list.length !== c.items.length ? "（全部 " + c.items.length + " 套）" : "") + " · 点卡片查看该组件库的实景组件规范";
    $("#comp-empty").hidden = list.length > 0;
  }
  function cgTokensFor(x) {
    return [["主色", x.primary, x.primary], ["圆角", x.radiusLabel || x.radius, ""], ["控件高度", x.controlHeight, ""], ["边框", x.border, ""], ["阴影", x.shadowLabel, ""], ["基础字号", x.font, ""]].map(function (t) {
      return '<button class="cg-token" data-cg-copy="' + esc(t[1]) + '" title="点击复制"><i' + (t[2] ? ' style="background:' + esc(t[2]) + '"' : ' class="plain"') + "></i><span>" + t[0] + "</span><b>" + esc(t[1]) + "</b></button>";
    }).join("");
  }
  var cmLastFocus = null;
  function openCompModal(id) {
    var x = compById(id); if (!x) return;
    cgLib = x; cgPage = 1; cgSeg = "全部"; cgTab = 0; cgChip = 0;
    var figLabel = /figma\.com/i.test(x.figma || "") ? "Figma" : "设计资源";
    $("#cm-head").innerHTML = '<div class="cm-top"><div class="cm-titles"><div class="cm-title-row"><h2 id="cm-title">' + esc(x.name) + '</h2><span class="cdc-scene">' + esc(x.scene) + '</span><span class="lic">' + esc(x.license) + "</span></div>" +
      '<p class="cm-summary">' + esc(x.summary) + "</p></div>" +
      '<div class="cm-links"><a class="btn" href="' + esc(x.docs) + '" target="_blank" rel="noopener">' + ICON.ext + '官网</a>' +
      (x.figma ? '<a class="btn" href="' + esc(x.figma) + '" target="_blank" rel="noopener" title="' + esc(x.figmaLabel || "") + '">' + ICON.ext + figLabel + "</a>" : "") +
      '<button class="cm-close" data-cm-close aria-label="关闭"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div></div>' +
      '<div class="cm-tokens"><span class="cm-tok-label">Design Token · 点击复制</span>' + cgTokensFor(x) + "</div>";
    $("#cm-body").innerHTML = '<p class="cg-note">以下 8 组组件按 ' + esc(x.name) + " 的主色、圆角、边框与控件尺寸渲染；组件为站内演示，尺寸参照该体系常见规范，可直接点按交互，点「查看规范」可看尺寸标注。</p>" +
      '<div class="cg-stage" id="cg-stage" data-lib="' + esc(x.id) + '" style="' + cgVars(x) + '">' + cgGallery() + "</div>" +
      '<div class="cg-modal" id="cg-modal" hidden style="' + cgVars(x) + '"><div class="cg-modal-mask" data-cg-close></div><div class="cg-dialog" role="dialog"><h4>确认删除这门课程？</h4><p>删除后课程内容与学生学习记录将无法恢复，请确认操作。</p><div class="cg-dialog-act"><button class="ui-btn secondary" data-cg-close>取消</button><button class="ui-btn danger solid" data-cg-confirm>确认删除</button></div></div></div>';
    cmLastFocus = document.activeElement;
    $("#comp-modal").hidden = false;
    document.body.style.overflow = "hidden";
    $("#cm-body").scrollTop = 0;
    $(".cm-close").focus();
  }
  function closeCompModal() {
    var m = $("#comp-modal"); if (!m || m.hidden) return;
    m.hidden = true; cgLib = null;
    document.body.style.overflow = "";
    if (cmLastFocus && cmLastFocus.focus) cmLastFocus.focus();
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
    if (e.target.closest && e.target.closest(".comp-dir-card a")) return;
    var t = e.target.closest("[data-cg-style],[data-cg-spec],[data-cg-page],[data-cg-seg],[data-cg-tab],[data-cg-chip],[data-cg-toast],[data-cg-modal],[data-cg-close],[data-cg-confirm],[data-cg-reset],[data-cg-copy],[data-cscene],[data-comp-open],[data-cm-close],[data-tab],[data-res],[data-del],[data-restore],[data-restore-all],[data-copy-del],[data-svg],#deleted-btn,[data-cat],[data-fold],[data-node],[data-group],[data-child],[data-istyle],[data-iscene],[data-id],[data-doc],[data-hex],[data-copy-icon],[data-copy-md],[data-copy-ref],[data-close],[data-gidx],[data-gstep],#gcanvas,#drawer-btn,#side-close,#side-backdrop,#insp-reset");
    if (!t) return;
    var ds = t.dataset;
    if (ds.del) { e.stopPropagation(); return deleteItem(ds.del); }
    if (t.id === "deleted-btn" || t.closest("#deleted-btn")) { var pn = $("#deleted-panel"); pn.hidden = !pn.hidden; if (!pn.hidden) renderDeletedPanel(); return; }
    if (ds.restore) return restoreItem(ds.restore);
    if (t.hasAttribute("data-restore-all")) return restoreItem(null);
    if (t.hasAttribute("data-copy-del")) { var ids = deleted.filter(function (id) { return DATA.insp.items.some(function (x) { return x.id === id; }); }); return copy("请帮我从脑雾灵感库永久删除这几条：" + ids.join(", "), "已复制删除指令，发给 Penny 即可"); }
    if (ds.res) { resTab = ds.res; return renderResources(); }
    if (ds.svg) { var pr = ds.svg.split(":"); var st = DATA.icons.sets.filter(function (x) { return x.id === pr[0]; })[0]; var sm = st.samples[+pr[1]]; if (sm.svg) return copy(sm.svg, "已复制 " + st.name + " · " + sm.name + " 的 SVG，可直接粘贴进 Figma"); return; }
    if (ds.cscene) { compScene = ds.cscene === "全部" ? null : ds.cscene; return renderComponents(); }
    if (t.hasAttribute("data-cm-close")) return closeCompModal();
    if (ds.compOpen) return openCompModal(ds.compOpen);
    if (ds.cgSpec) { var sb = document.querySelector('[data-cg-specbox="' + ds.cgSpec + '"]'); sb.hidden = !sb.hidden; t.classList.toggle("open", !sb.hidden); t.textContent = sb.hidden ? "查看规范" : "收起规范"; return; }
    if (ds.cgPage) { cgPage = +ds.cgPage; $("#cg-table").innerHTML = cgTable(); return; }
    if (ds.cgSeg) { cgSeg = ds.cgSeg; document.querySelectorAll("[data-cg-seg]").forEach(function (x) { x.classList.toggle("active", x.dataset.cgSeg === cgSeg); }); return; }
    if (ds.cgTab != null) { cgTab = +ds.cgTab; document.querySelectorAll("[data-cg-tab]").forEach(function (x) { x.classList.toggle("active", +x.dataset.cgTab === cgTab); }); return; }
    if (ds.cgChip != null) { cgChip = +ds.cgChip; document.querySelectorAll("[data-cg-chip]").forEach(function (x) { x.classList.toggle("active", +x.dataset.cgChip === cgChip); }); return; }
    if (ds.cgToast) return toast(ds.cgToast);
    if (t.hasAttribute("data-cg-modal")) { $("#cg-modal").hidden = false; return; }
    if (t.hasAttribute("data-cg-confirm")) { $("#cg-modal").hidden = true; return toast("已删除课程（演示）"); }
    if (t.hasAttribute("data-cg-close")) { $("#cg-modal").hidden = true; return; }
    if (t.hasAttribute("data-cg-reset")) { document.querySelectorAll(".ui-filter input").forEach(function (i) { i.value = ""; }); document.querySelectorAll(".ui-filter select").forEach(function (i) { i.selectedIndex = 0; }); return toast("已重置筛选条件"); }
    if (ds.cgCopy) return copy(ds.cgCopy, "已复制 " + ds.cgCopy);
    if (ds.tab) { location.hash = ds.tab; return; }
    if (t.classList.contains("caret-btn")) { collapsed[ds.fold] = !collapsed[ds.fold]; return renderTree(); }
    if (ds.fold) { collapsed[ds.fold] = !collapsed[ds.fold]; return renderTree(); }
    if (ds.node === "all") { state.group = null; state.child = null; closeDrawer(); return renderInsp(); }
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
  document.addEventListener("input", function (e) { if (e.target && e.target.id === "comp-q") { compQ = e.target.value.trim(); if (DATA.comps) renderComponents(); } });
  document.addEventListener("keydown", function (e) { var c = e.target.closest && e.target.closest(".comp-dir-card"); if (c && e.target === c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openCompModal(c.dataset.compOpen); } });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && $("#cg-modal") && !$("#cg-modal").hidden) { $("#cg-modal").hidden = true; return; }
    if (e.key === "Escape" && $("#comp-modal") && !$("#comp-modal").hidden) { closeCompModal(); return; }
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

  /* ---------- v7 合作与赞助 + 隐私友好访问统计（data/site-config.json） ---------- */
  var SITE = { wechat: "", email: "", qrImage: "", githubUrl: "https://github.com/liliyang0801YY/brainfog-inspiration", analyticsProvider: "", cloudflareToken: "", goatcounterCode: "" };
  var coopLastFocus = null;
  function cfgStr(k) { var v = SITE[k]; return typeof v === "string" ? v.trim() : ""; }
  function safeUrl(u) { return /^https?:\/\//i.test(u) ? u : ""; }
  function safeImg(u) { return u && !/^(javascript|data:text):/i.test(u) && !/^\/\//.test(u) ? u : ""; }
  function renderCoopContact() {
    var box = $("#coop-contact"); if (!box) return;
    var wx = cfgStr("wechat"), em = cfgStr("email"), qr = safeImg(cfgStr("qrImage")), gh = safeUrl(cfgStr("githubUrl"));
    var ghLink = gh ? '<a class="coop-gh" href="' + esc(gh) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>GitHub</a>' : "";
    function copyBtn(label, val) { return '<button type="button" class="coop-copy" data-coop-copy="' + esc(val) + '" data-coop-label="' + esc(label) + '"><span class="k">' + esc(label) + '</span><span class="v">' + esc(val) + '</span><span class="c">' + ICON.copy + '复制</span></button>'; }
    if (!wx && !em && !qr) {
      box.innerHTML = '<p class="coop-contact-note">如需对接设计合作或工具赞助，请联系站长获取最新档期与报价。</p>' +
        '<p class="coop-contact-sub">公开联系方式待补充' + (gh ? ' · 欢迎通过 GitHub 留言联系' : '') + '</p>' + ghLink;
      return;
    }
    var main = '<p class="coop-contact-note">如需对接设计合作或工具赞助，欢迎通过以下方式联系，点击即可复制。</p>';
    if (wx) main += copyBtn("微信", wx);
    if (em) main += copyBtn("邮箱", em);
    if (!wx && !em && gh) main += ghLink;
    var qrHtml = qr ? '<figure class="coop-qr"><img src="' + esc(qr) + '" alt="联系二维码" loading="lazy"><figcaption>扫码联系</figcaption></figure>' : "";
    box.innerHTML = '<div class="coop-contact-row"><div class="coop-contact-main">' + main + '</div>' + qrHtml + '</div>';
  }
  function openCoop() {
    var m = $("#coop-modal"); if (!m) return;
    coopLastFocus = document.activeElement;
    renderCoopContact();
    m.hidden = false; document.body.style.overflow = "hidden";
    $(".coop-body", m).scrollTop = 0;
    $(".coop-close", m).focus();
  }
  function closeCoop() {
    var m = $("#coop-modal"); if (!m || m.hidden) return;
    m.hidden = true; document.body.style.overflow = "";
    if (coopLastFocus && coopLastFocus.focus) coopLastFocus.focus();
  }
  function loadAnalytics() {
    var prov = cfgStr("analyticsProvider").toLowerCase();
    var cf = cfgStr("cloudflareToken"), gc = cfgStr("goatcounterCode");
    var useCf = cf && (!prov || prov === "cloudflare");
    var useGc = gc && (prov === "goatcounter" || (!prov && !cf));
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return; // 本地自检不计入访问量
    if (useCf && !document.querySelector("script[data-cf-beacon]")) {
      var s = document.createElement("script"); s.defer = true;
      s.src = "https://static.cloudflareinsights.com/beacon.min.js";
      s.setAttribute("data-cf-beacon", JSON.stringify({ token: cf }));
      document.head.appendChild(s);
    }
    if (useGc && !document.querySelector("script[data-goatcounter]")) {
      var code = gc.replace(/^https?:\/\//, "").replace(/\.goatcounter\.com.*$/, "").replace(/\/.*$/, "");
      if (!/^[a-z0-9-]+$/i.test(code)) return;
      var g = document.createElement("script"); g.async = true;
      g.src = "https://gc.zgo.at/count.js";
      g.setAttribute("data-goatcounter", "https://" + code + ".goatcounter.com/count");
      document.head.appendChild(g);
    }
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-coop-open],[data-coop-close],[data-coop-copy]");
    if (!t) return;
    if (t.hasAttribute("data-coop-open")) { openCoop(); return; }
    if (t.hasAttribute("data-coop-close")) { closeCoop(); return; }
    if (t.hasAttribute("data-coop-copy")) { copy(t.getAttribute("data-coop-copy"), (t.getAttribute("data-coop-label") || "") + "已复制"); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && $("#coop-modal") && !$("#coop-modal").hidden) { e.stopImmediatePropagation(); closeCoop(); }
  }, true);
  fetch("data/site-config.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
    if (c && typeof c === "object") Object.keys(SITE).forEach(function (k) { if (typeof c[k] === "string") SITE[k] = c[k]; });
    renderCoopContact(); loadAnalytics();
  }).catch(function () { renderCoopContact(); });
  renderCoopContact();
})();
