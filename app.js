(function () {
  "use strict";
  var state = { tab: "inspiration", q: "", cat: "all", sub: null, style: null, fullset: false, iconStyle: null, iconScene: null };
  var DATA = { insp: null, icons: null, docs: null };
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var CATL = { B: "B 端", C: "C 端", P: "平面" };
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
    $("#search").placeholder = { inspiration: "搜索灵感：标题、行业、风格、标签…", icons: "搜索图标库：名称、风格、场景…", docs: "搜索文档：PRD、走查、Agent…" }[tab];
    window.scrollTo(0, 0);
    render();
  }

  /* ---------- inspiration ---------- */
  function inspFiltered(ignore) {
    return DATA.insp.items.filter(function (it) {
      if (ignore !== "cat" && state.cat !== "all" && it.category !== state.cat) return false;
      if (ignore !== "sub" && state.sub && it.subcats.indexOf(state.sub) < 0) return false;
      if (ignore !== "style" && state.style && it.styles.indexOf(state.style) < 0) return false;
      if (state.fullset && !it.isFullSet) return false;
      return matchQ([it.title, it.subtitle, it.subcats.join(" "), it.styles.join(" "), (it.tags || []).join(" "), it.source, it.platform, catLabel(it.category)]);
    });
  }
  function renderInspFilters() {
    var tx = DATA.insp.taxonomy, all = DATA.insp.items;
    var catBase = inspFiltered("cat");
    var segs = [{ k: "all", l: "全部" }].concat(tx.categories.map(function (c) { return { k: c.key, l: c.label }; }));
    $("#cat-seg").innerHTML = segs.map(function (s) {
      var n = catBase.filter(function (it) { return s.k === "all" || it.category === s.k; }).length;
      return '<button data-cat="' + s.k + '" class="' + (state.cat === s.k ? "active" : "") + '">' + s.l + '<span class="n">' + n + "</span></button>";
    }).join("");
    var subBase = inspFiltered("sub");
    var groups = tx.categories.filter(function (c) { return state.cat === "all" || c.key === state.cat; });
    $("#sub-label").textContent = state.cat === "B" ? "行业" : state.cat === "C" ? "场景" : state.cat === "P" ? "平面分类" : "分类";
    $("#sub-chips").innerHTML = groups.map(function (g) {
      var head = groups.length > 1 ? '<span class="chip group">' + g.label + "</span>" : "";
      return head + g.subcats.map(function (s) {
        var n = subBase.filter(function (it) { return it.category === g.key && it.subcats.indexOf(s) > -1; }).length;
        return '<button class="chip ' + (state.sub === s ? "active" : "") + (n ? "" : " zero") + '" data-sub="' + esc(s) + '">' + esc(s) + '<span class="n">' + n + "</span></button>";
      }).join("");
    }).join("");
    var styleBase = inspFiltered("style");
    $("#style-chips").innerHTML = tx.styles.map(function (s) {
      var n = styleBase.filter(function (it) { return it.styles.indexOf(s) > -1; }).length;
      return '<button class="chip ' + (state.style === s ? "active" : "") + (n ? "" : " zero") + '" data-style="' + esc(s) + '">' + esc(s) + '<span class="n">' + n + "</span></button>";
    }).join("");
    $("#fullset").checked = state.fullset;
  }
  function inspCard(it) {
    var badges = '<span class="badge cat-' + it.category.toLowerCase() + '">' + esc(catLabel(it.category)) + "</span>" + (it.isFullSet ? '<span class="badge">整套 · ' + (it.screens || "多") + " 屏</span>" : "");
    var tags = it.subcats.slice(0, 2).concat(it.styles.slice(0, 1)).map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("");
    var dots = it.colors.slice(0, 4).map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("");
    return '<button class="card" data-id="' + esc(it.id) + '" aria-label="查看 ' + esc(it.title) + '">' +
      '<div class="thumb-wrap"><img loading="lazy" src="' + esc(it.image) + '" alt="' + esc(it.title) + '" width="960" height="720"><div class="badge-row">' + badges + "</div></div>" +
      '<div class="card-body"><h3 class="card-title">' + esc(it.title) + '</h3><p class="card-sub">' + esc(it.subtitle) + "</p>" +
      '<div class="tags">' + tags + '</div><div class="meta-row"><span class="source">' + esc(it.source) + " · " + esc(it.platform) + '</span><span class="dots">' + dots + "</span></div></div></button>";
  }
  function renderInsp() {
    renderInspFilters();
    var list = inspFiltered();
    $("#insp-grid").innerHTML = list.map(inspCard).join("");
    $("#insp-count").textContent = "共 " + list.length + " 条灵感" + (list.length !== DATA.insp.items.length ? "（全部 " + DATA.insp.items.length + " 条）" : "");
    $("#insp-empty").hidden = list.length > 0;
    $("#insp-reset").hidden = !(state.cat !== "all" || state.sub || state.style || state.fullset || state.q);
  }
  function openInsp(id) {
    var it = DATA.insp.items.filter(function (x) { return x.id === id; })[0]; if (!it) return;
    var sw = it.colors.map(function (c) { return '<button class="swatch" data-hex="' + c + '" title="点击复制 ' + c + '"><i style="background:' + c + '"></i><span>' + c + "</span></button>"; }).join("");
    var tags = [catLabel(it.category), it.platform].concat(it.subcats, it.styles, it.tags || []).filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("");
    var notes = it.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("");
    $("#modal-body").innerHTML = '<div class="detail"><div class="detail-img"><img src="' + esc(it.image) + '" alt="' + esc(it.title) + '"></div>' +
      '<div class="detail-info"><div><h2 id="modal-title">' + esc(it.title) + '</h2><p class="sub">' + esc(it.subtitle) + (it.isFullSet ? " · 整套案例" : "") + "</p></div>" +
      '<div><p class="block-title">配色 · 点击复制色值</p><div class="swatches">' + sw + "</div></div>" +
      '<div><p class="block-title">标签</p><div class="tags">' + tags + "</div></div>" +
      '<div><p class="block-title">为什么值得借鉴</p><ul class="notes">' + notes + "</ul></div>" +
      '<div class="detail-actions"><a class="btn primary" href="' + esc(it.sourceUrl) + '" target="_blank" rel="noopener">' + ICON.ext + "查看原文 · " + esc(it.source) + '</a><button class="btn" data-copy-ref="' + esc(it.id) + '">' + ICON.copy + "复制参考说明</button></div>" +
      '<p class="source">收录于 ' + esc(it.addedAt) + "</p></div></div>";
    openModal();
  }

  /* ---------- icons ---------- */
  function iconFiltered() {
    return DATA.icons.sets.filter(function (s) {
      if (state.iconStyle && s.styles.indexOf(state.iconStyle) < 0) return false;
      if (state.iconScene && s.scenes.indexOf(state.iconScene) < 0) return false;
      return matchQ([s.name, s.nameZh, s.styles.join(" "), s.scenes.join(" "), s.variants.join(" "), s.note, s.license]);
    });
  }
  function renderIcons() {
    var f = DATA.icons.filters;
    $("#icon-tip").textContent = DATA.icons.tip;
    var chip = function (key, val, cur) { return '<button class="chip ' + (cur === val ? "active" : "") + '" data-' + key + '="' + esc(val) + '">' + esc(val) + "</button>"; };
    $("#icon-style-chips").innerHTML = chip("istyle", "全部", state.iconStyle || "全部") + f.styles.map(function (s) { return chip("istyle", s, state.iconStyle); }).join("");
    $("#icon-scene-chips").innerHTML = chip("iscene", "全部", state.iconScene || "全部") + f.scenes.map(function (s) { return chip("iscene", s, state.iconScene); }).join("");
    var list = iconFiltered();
    $("#icon-grid").innerHTML = list.map(function (s) {
      var samples = s.samples.map(function (x) { return '<span class="sample" title="' + esc(x.name) + '">' + (x.svg ? x.svg : '<img src="' + esc(x.png) + '" alt="' + esc(x.name) + '" loading="lazy">') + "</span>"; }).join("");
      var tags = s.styles.concat(s.scenes).map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("");
      return '<article class="card icon-card"><div class="icon-head"><h3>' + esc(s.name) + "</h3><span>" + esc(s.nameZh) + " · " + esc(s.count) + "</span></div>" +
        '<div class="samples">' + samples + '</div><p class="icon-note">' + esc(s.note) + "</p>" +
        '<dl class="kv"><dt>风格</dt><dd>' + esc(s.stroke) + "</dd><dt>授权</dt><dd>" + esc(s.license) + "</dd><dt>Figma</dt><dd>" + esc(s.figma) + "</dd></dl>" +
        '<div class="tags">' + tags + '</div><div class="icon-actions"><button class="btn primary" data-copy-icon="' + esc(s.id) + '">' + ICON.copy + '复制调用说明</button><a class="btn" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + ICON.ext + "官网</a></div></article>";
    }).join("");
    $("#icon-count").textContent = "共 " + list.length + " 套图标";
    $("#icon-empty").hidden = list.length > 0;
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
  function closeModal() { $("#modal").hidden = true; document.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); }

  function render() { if (!DATA.insp) return; if (state.tab === "inspiration") renderInsp(); else if (state.tab === "icons") renderIcons(); else renderDocs(); }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-tab],[data-cat],[data-sub],[data-style],[data-istyle],[data-iscene],[data-id],[data-doc],[data-hex],[data-copy-icon],[data-copy-md],[data-copy-ref],[data-close],#insp-reset");
    if (!t) return;
    var ds = t.dataset;
    if (ds.tab) { location.hash = ds.tab; return; }
    if (ds.cat) { state.cat = ds.cat; state.sub = null; return renderInsp(); }
    if (ds.sub) { state.sub = state.sub === ds.sub ? null : ds.sub; return renderInsp(); }
    if (ds.style) { state.style = state.style === ds.style ? null : ds.style; return renderInsp(); }
    if (ds.istyle) { state.iconStyle = ds.istyle === "全部" ? null : ds.istyle; return renderIcons(); }
    if (ds.iscene) { state.iconScene = ds.iscene === "全部" ? null : ds.iscene; return renderIcons(); }
    if (ds.id) return openInsp(ds.id);
    if (ds.doc) return openDoc(ds.doc);
    if (ds.hex) return copy(ds.hex, "已复制色值 " + ds.hex);
    if (ds.copyIcon) { var s = DATA.icons.sets.filter(function (x) { return x.id === ds.copyIcon; })[0]; return copy(iconUsage(s), "已复制 " + s.name + " 调用说明"); }
    if (t.hasAttribute("data-copy-code")) { var pre = t.parentNode.querySelector("pre"); return copy(pre.textContent, "\u5df2\u590d\u5236\u8fd9\u6bb5\u8bdd\u672f"); }
    if (ds.copyMd) { var d = DATA.docs.docs.filter(function (x) { return x.id === ds.copyMd; })[0]; return copy(d.content, "已复制 Markdown"); }
    if (ds.copyRef) { var it = DATA.insp.items.filter(function (x) { return x.id === ds.copyRef; })[0]; return copy("参考图：" + it.title + "（" + it.subtitle + "）\n来源：" + it.sourceUrl + "\n配色：" + it.colors.join(" / ") + "\n借鉴点：\n- " + it.notes.join("\n- "), "已复制参考说明"); }
    if (t.hasAttribute("data-close")) return closeModal();
    if (t.id === "insp-reset") { state.cat = "all"; state.sub = null; state.style = null; state.fullset = false; state.q = ""; $("#search").value = ""; return renderInsp(); }
  });
  $("#fullset").addEventListener("change", function (e) { state.fullset = e.target.checked; renderInsp(); });
  $("#search").addEventListener("input", function (e) { state.q = e.target.value.trim(); render(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("#modal").hidden) closeModal();
    if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); $("#search").focus(); }
  });
  window.addEventListener("hashchange", function () { setTab(location.hash.slice(1)); });

  Promise.all(["data/inspiration.json", "data/icons.json", "data/docs.json"].map(function (u) { return fetch(u, { cache: "no-cache" }).then(function (r) { return r.json(); }); }))
    .then(function (r) {
      DATA.insp = r[0]; DATA.icons = r[1]; DATA.docs = r[2];
      $("#updated").textContent = "最近更新：" + DATA.insp.updatedAt;
      setTab(location.hash.slice(1) || "inspiration");
    })
    .catch(function () { document.querySelector("main").innerHTML = '<div class="empty">数据加载失败，请刷新重试。</div>'; });
})();
