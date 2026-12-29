/* Craftmark & handmade-mark kit: DOM wiring and storage. Criteria and sources are in marks.js, every judgement
   and the dossier layout in kit.js. Dossiers live in localStorage, photos in IndexedDB, both in this browser only.
   No network calls. No inline style= (the CSP would drop it): sizes come from classes in tool.css. */
(function () {
  "use strict";
  var K = window.Kit, D = window.MarkData, MARKS = D.MARKS;
  var KEY = "openmsme-craftmark-kit/v1", FORMAT = "openmsme-craftmark-kit-state";
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function today() { return K.todayISO(new Date()); } // taken at the moment of use, never cached

  /* ---- alerts: a failure never looks like a success ---- */
  function alarm(msg) { var a = $("alert"); a.textContent = msg; a.hidden = false; }
  function clearAlarm() { $("alert").hidden = true; }

  /* ---- dossiers in localStorage; an unreadable store is left untouched and never saved over ---- */
  var st = { dossiers: [], current: "" }, frozen = false;
  (function load() {
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { frozen = true; alarm("This browser blocks local storage: nothing you enter can be kept. Use a normal (not private) window."); return; }
    if (raw == null) return;
    try {
      var o = JSON.parse(raw), why = o && o.format === FORMAT ? K.checkState(o.state) : "not this kit's data";
      if (why) throw new Error(why);
      st = o.state;
    } catch (e) {
      frozen = true;
      alarm("The dossiers saved in this browser could not be read (" + e.message + "). They have been left as they are and nothing will be saved over them. Load a backup file on the Start tab to carry on.");
    }
  })();
  function save() {
    if (frozen) { alarm("Not saved: the stored dossiers could not be read, so the kit will not overwrite them. Load a backup file first."); return false; }
    try { localStorage.setItem(KEY, JSON.stringify({ format: FORMAT, saved: new Date().toISOString(), state: st })); return true; }
    catch (e) { alarm("NOT SAVED: this browser refused to store the change (" + e.message + "). Your last change was undone. Save a backup file now."); return false; }
  }
  /* Every change goes through here: memory changes only if the save succeeds. */
  function commit(fn) {
    var before = JSON.stringify(st);
    fn();
    if (save()) return true;
    st = JSON.parse(before);
    return false;
  }
  function cur() { return st.dossiers.filter(function (d) { return d.id === st.current; })[0] || null; }

  /* ---- photos in IndexedDB ---- */
  var db = null, photos = new Map(), dbError = "";
  function openDB() {
    return new Promise(function (res) {
      if (!window.indexedDB) { dbError = "This browser has no IndexedDB, so photos cannot be stored."; return res(); }
      var rq = indexedDB.open("openmsme-craftmark-kit", 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore("photos"); };
      rq.onerror = function () { dbError = "Photo storage could not be opened (" + (rq.error && rq.error.message) + "). Photos cannot be added."; res(); };
      rq.onsuccess = function () {
        db = rq.result;
        var tx = db.transaction("photos", "readonly"), os = tx.objectStore("photos"), c = os.openCursor();
        c.onsuccess = function () { var k = c.result; if (k) { photos.set(k.key, k.value); k.continue(); } else res(); };
        c.onerror = function () { dbError = "Stored photos could not be read."; res(); };
      };
    });
  }
  function idb(mode, fn) {
    return new Promise(function (res, rej) {
      if (!db) return rej(new Error(dbError || "no photo storage"));
      var tx = db.transaction("photos", mode); fn(tx.objectStore("photos"));
      tx.oncomplete = function () { res(); }; tx.onerror = tx.onabort = function () { rej(tx.error || new Error("photo storage failed")); };
    });
  }
  function referenced() { var s = new Set(); st.dossiers.forEach(function (d) { K.photoRefs(d).forEach(function (id) { s.add(id); }); }); return s; }
  function gcPhotos() { // a photo is shared by a dossier and the renewal copied from it: delete only when nothing refers to it
    var used = referenced(), drop = [];
    photos.forEach(function (_, id) { if (!used.has(id)) drop.push(id); });
    if (!drop.length) return;
    idb("readwrite", function (os) { drop.forEach(function (id) { os.delete(id); }); }).then(function () { drop.forEach(function (id) { photos.delete(id); }); }, function () { /* unused photos left behind: harmless */ });
  }
  function have() { return new Set(photos.keys()); }

  /* Downscale to at most 1600 px on the long side, JPEG: enough to print, small enough to store. */
  function readImage(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onerror = function () { rej(new Error("“" + file.name + "” could not be read")); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { rej(new Error("“" + file.name + "” is not an image this browser can open (" + (file.type || "unknown type") + "). Save it as JPEG and try again")); };
        img.onload = function () {
          var s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL("image/jpeg", 0.85));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function addPhotos(files, list) { // list: a function returning the array to push into (re-read after commit rollback)
    if (!db) { alarm(dbError || "Photo storage is not available."); return; }
    var arr = Array.prototype.slice.call(files);
    var next = function () {
      var f = arr.shift(); if (!f) { renderAll(); return; }
      var id = "ph-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      readImage(f).then(function (url) {
        return idb("readwrite", function (os) { os.put(url, id); }).then(function () {
          photos.set(id, url);
          if (!commit(function () { list().push({ id: id, caption: "", taken: "", added: today() }); })) {
            idb("readwrite", function (os) { os.delete(id); }); photos.delete(id); throw new Error("the dossier could not be saved");
          }
        });
      }).then(next, function (e) { alarm("Photo not added: " + e.message + "."); renderAll(); });
    };
    next();
  }

  /* ---- tabs ---- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll("[role=tab]"));
  function openTab(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false"); t.tabIndex = on ? 0 : -1;
      $(t.getAttribute("aria-controls")).hidden = !on;
    });
    renderAll();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { openTab(t); });
    t.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { var n = tabs[(i + d + tabs.length) % tabs.length]; n.focus(); openTab(n); }
    });
  });

  /* ---- simple bound fields (data-bind="applicant.name") ---- */
  function getPath(o, p) { return p.split(".").reduce(function (x, k) { return x == null ? undefined : x[k]; }, o); }
  function setPath(o, p, v) { var ks = p.split("."), last = ks.pop(); ks.reduce(function (x, k) { return x[k]; }, o)[last] = v; }
  Array.prototype.forEach.call(document.querySelectorAll("[data-bind]"), function (inp) {
    var ev = inp.tagName === "SELECT" || inp.type === "date" ? "change" : "input";
    inp.addEventListener(ev, function () {
      var d = cur(); if (!d) return;
      var p = inp.getAttribute("data-bind"), v = inp.value;
      if (inp.tagName === "SELECT" && !inp.querySelector('option[value="' + CSS.escape(v) + '"]')) return; // unknown selection: ignore
      if (!commit(function () { setPath(d, p, v); })) inp.value = getPath(cur(), p) || "";
      renderComputed();
    });
  });

  /* ---- helpers for lists ---- */
  function opt(sel, value, text) { var o = el("option", null, text); o.value = value; sel.appendChild(o); return o; }
  function stamps(list) {
    var w = el("span", "stamps");
    if (!list.length) w.appendChild(el("span", "stamp ok", "Prepared"));
    list.forEach(function (s) { w.appendChild(el("span", "stamp " + (s === "DRAFT" ? "draft" : "inc"), s)); });
    return w;
  }
  function sourceLinks(ids) {
    var p = el("p", "src");
    ids.forEach(function (id, i) {
      var s = D.SOURCES[id]; if (i) p.appendChild(document.createTextNode(" · "));
      var a = el("a", null, s.title); a.href = s.url; a.rel = "noopener"; p.appendChild(a);
      p.appendChild(document.createTextNode(" (read " + s.read + (s.old ? "; a 2013 description, may be out of date" : "") + (s.secondary ? "; secondary source" : "") + ")"));
    });
    return p;
  }
  function seg(name, value, choices, onPick) {
    var g = el("div", "seg"); g.setAttribute("role", "group"); g.setAttribute("aria-label", name);
    choices.forEach(function (c) {
      var b = el("button", null, c[1]); b.type = "button"; b.setAttribute("aria-pressed", value === c[0] ? "true" : "false");
      b.addEventListener("click", function () { onPick(c[0]); }); g.appendChild(b);
    });
    return g;
  }
  function dossierName(d) {
    return MARKS[d.mark].name + " · " + (d.kind === "renewal" ? "renewal" : "application") + " · " + (d.process.name.trim() || "process not named yet");
  }

  /* ---- Start tab ---- */
  function renderMarkInfo() {
    var m = MARKS[$("new-mark").value], box = $("mark-info"); box.textContent = "";
    box.appendChild(el("h3", null, m.name + ": " + m.bodyLong));
    box.appendChild(el("p", null, m.says));
    box.appendChild(el("p", "warnline", m.saysNot));
    box.appendChild(el("p", "note", m.status));
    box.appendChild(el("p", "fine", "Steps as described:"));
    var ol = el("ol", "plain"); m.steps.forEach(function (s) { ol.appendChild(el("li", null, s)); }); box.appendChild(ol);
    box.appendChild(sourceLinks([m.stepsSource]));
    box.appendChild(el("p", "fine", "Fees: " + m.fees));
  }
  function renderList() {
    var box = $("list"); box.textContent = "";
    if (!st.dossiers.length) { box.appendChild(el("p", "small", "None yet.")); return; }
    var now = today(), h = have();
    st.dossiers.forEach(function (d) {
      var r = K.review(d, h, now), item = el("div", "ditem" + (d.id === st.current ? " on" : ""));
      var t = el("div", "dtitle", dossierName(d)); item.appendChild(t);
      item.appendChild(el("div", "fine", (d.applicant.name.trim() || "applicant not named") + " · started " + d.created));
      item.appendChild(stamps(r.stamps));
      var row = el("div", "btnrow tight");
      var open = el("button", "btn ghost sm", d.id === st.current ? "Working on this" : "Work on this"); open.type = "button"; open.disabled = d.id === st.current;
      open.addEventListener("click", function () { if (commit(function () { st.current = d.id; })) renderAll(); });
      var ren = el("button", "btn ghost sm", "Start renewal from this"); ren.type = "button";
      ren.addEventListener("click", function () {
        var c = JSON.parse(JSON.stringify(d)), fresh = K.newDossier(d.mark, "renewal");
        c.id = fresh.id; c.kind = "renewal"; c.created = today(); c.renewal = fresh.renewal;
        c.confirm = {}; c.checkedAgainst = ""; // a check made for the last application is not a check for this one
        if (commit(function () { st.dossiers.push(c); st.current = c.id; })) { renderAll(); $("io-note").textContent = "Renewal started from “" + dossierName(d) + "”. Confirm each criterion again: the body may have changed them."; }
      });
      var del = el("button", "btn ghost sm danger", "Delete"); del.type = "button";
      del.addEventListener("click", function () {
        if (!window.confirm("Delete “" + dossierName(d) + "” and its photos from this browser? Save a backup file first if you may need it.")) return;
        if (commit(function () { st.dossiers = st.dossiers.filter(function (x) { return x.id !== d.id; }); if (st.current === d.id) st.current = st.dossiers.length ? st.dossiers[0].id : ""; })) { gcPhotos(); renderAll(); }
      });
      [open, ren, del].forEach(function (b) { row.appendChild(b); });
      item.appendChild(row); box.appendChild(item);
    });
  }

  /* ---- Applicant tab ---- */
  function renderApplicant(d) {
    var m = MARKS[d.mark], sel = $("a-type"); sel.textContent = "";
    opt(sel, "", "Choose");
    m.applicantTypes.forEach(function (t) { opt(sel, t[0], t[1]); });
    $("a-type-src").textContent = "as " + D.SOURCES[m.applicantTypesSource].title.split(",")[0] + " describes them";
    $("fibre-field").hidden = !m.fibre;
    Array.prototype.forEach.call(document.querySelectorAll("[data-bind]"), function (inp) { inp.value = getPath(d, inp.getAttribute("data-bind")) || ""; });
  }

  /* ---- Self-assessment tab ---- */
  var KIND = { derived: "from your record", self: "you answer" };
  function renderCriteria(d) {
    var box = $("criteria"); box.textContent = "";
    var rows = K.assess(d).rows, crit = K.criteriaFor(d);
    rows.forEach(function (r, i) {
      var c = crit[i], card = el("fieldset", "crit");
      var lg = el("legend", null, r.text); card.appendChild(lg);
      var meta = el("p", "fine"); meta.appendChild(el("span", "kind", KIND[r.kind] + (r.custom ? ", added by you" : ""))); card.appendChild(meta);
      var status = el("p", "cstat"); status.id = "cs-" + r.id; card.appendChild(status);
      if (r.kind === "self") {
        var a = d.answers[r.id] || {};
        card.appendChild(seg("Your answer", a.v || "", [["met", "Yes"], ["notmet", "Not yet"], ["na", "Not applicable"]], function (v) {
          if (commit(function () { var x = cur().answers[r.id] || {}; x.v = x.v === v ? "" : v; cur().answers[r.id] = x; })) renderAll();
        }));
        if (a.v === "na") {
          var f = el("div", "field"), lb = el("label", null, "Why it does not apply"), inp = el("input");
          inp.type = "text"; inp.id = "why-" + r.id; lb.htmlFor = inp.id; inp.value = a.why || "";
          inp.addEventListener("input", function () { commit(function () { cur().answers[r.id].why = inp.value; }); renderComputed(); });
          f.appendChild(lb); f.appendChild(inp); card.appendChild(f);
        }
      }
      if (r.custom) card.appendChild(el("p", "src", "Source you gave: " + (r.sourceText.trim() || "none")));
      else card.appendChild(sourceLinks(r.sources));
      var ck = el("label", "chk"), cb = el("input"); cb.type = "checkbox"; cb.checked = r.confirmed;
      cb.addEventListener("change", function () {
        commit(function () { if (cb.checked) cur().confirm[r.id] = { text: c.text, on: today() }; else delete cur().confirm[r.id]; });
        renderComputed();
      });
      ck.appendChild(cb); ck.appendChild(el("span", null, "Confirmed: I checked this criterion against the body's current criteria")); card.appendChild(ck);
      var k = d.confirm[r.id]; if (k && k.text !== c.text) card.appendChild(el("p", "fine warn", "Your earlier confirmation was for different wording, so it no longer counts."));
      if (r.custom) {
        var rm = el("button", "btn ghost sm danger", "Remove this criterion"); rm.type = "button";
        rm.addEventListener("click", function () { if (commit(function () { var x = cur(); x.custom = x.custom.filter(function (y) { return y.id !== r.id; }); delete x.answers[r.id]; delete x.confirm[r.id]; })) renderAll(); });
        card.appendChild(rm);
      }
      box.appendChild(card);
    });
  }
  function renderCriteriaStatus(d) {
    var a = K.assess(d);
    a.rows.forEach(function (r) {
      var s = $("cs-" + r.id); if (!s) return;
      s.textContent = ""; s.className = "cstat " + r.status;
      s.appendChild(el("b", null, K.statusText(r.status) + ". ")); s.appendChild(document.createTextNode(r.detail));
    });
    var sum = $("self-sum"); sum.textContent = "";
    var c = a.counts;
    sum.appendChild(el("p", "sumline", c.met + " met · " + c.na + " not applicable · " + c.notmet + " not met · " + c.conflict + " contradicted by your record · " + c.unanswered + " not answered · " + (a.total - a.unconfirmed) + " of " + a.total + " confirmed"));
    sum.appendChild(el("p", "fine", a.gaps.length ? a.gaps.length + " gap" + (a.gaps.length > 1 ? "s" : "") + " to close before you apply." : "No gaps among the " + a.total + " criteria this kit holds. That is not a decision by " + MARKS[d.mark].body + ", whose own standard may ask for more."));
  }

  /* ---- Process & photos tab ---- */
  function stageOf(id) { return cur().stages.filter(function (s) { return s.id === id; })[0]; }
  function textField(labelText, id, value, onInput, area) {
    var f = el("div", "field"), lb = el("label", null, labelText), inp = el(area ? "textarea" : "input");
    if (!area) inp.type = "text"; else inp.rows = 2;
    inp.id = id; lb.htmlFor = id; inp.value = value || "";
    inp.addEventListener("input", function () { onInput(inp.value); renderComputed(); });
    f.appendChild(lb); f.appendChild(inp); return f;
  }
  function photoGrid(list, getList, prefix) {
    var g = el("div", "pgrid");
    list.forEach(function (p) {
      var c = el("figure", "pcard"), url = photos.get(p.id);
      if (url) { var img = el("img", "pthumb"); img.src = url; img.alt = p.caption || "Photo with no caption yet"; c.appendChild(img); }
      else c.appendChild(el("div", "pmissing", "Photo missing from this browser's storage. Load a backup that has it, or remove it."));
      c.appendChild(textField("Caption: what this photo shows", prefix + "cap-" + p.id, p.caption, function (v) { commit(function () { find(getList(), p.id).caption = v; }); }));
      var f = el("div", "field"), lb = el("label", null, "Date taken, as you know it"), inp = el("input");
      inp.type = "date"; inp.id = prefix + "tk-" + p.id; lb.htmlFor = inp.id; inp.value = p.taken || "";
      inp.addEventListener("change", function () { commit(function () { find(getList(), p.id).taken = K.isDate(inp.value) ? inp.value : ""; }); renderComputed(); });
      f.appendChild(lb); f.appendChild(inp); c.appendChild(f);
      c.appendChild(el("p", "fine", "Added to the kit " + p.added));
      var rm = el("button", "btn ghost sm danger", "Remove photo"); rm.type = "button";
      rm.addEventListener("click", function () { if (commit(function () { var l = getList(); l.splice(l.indexOf(find(l, p.id)), 1); })) { gcPhotos(); renderAll(); } });
      c.appendChild(rm); g.appendChild(c);
    });
    return g;
  }
  function find(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function addButton(labelText, getList) {
    var lb = el("label", "btn ghost filebtn", labelText), inp = el("input"); inp.type = "file"; inp.accept = "image/*"; inp.multiple = true; inp.className = "sr";
    inp.addEventListener("change", function () { addPhotos(inp.files, getList); inp.value = ""; });
    lb.appendChild(inp); return lb;
  }
  function renderStages(d) {
    var box = $("stages"); box.textContent = "";
    d.stages.forEach(function (s, i) {
      var sid = s.id, card = el("fieldset", "stage");
      card.appendChild(el("legend", null, "Stage " + (i + 1) + (s.name.trim() ? ": " + s.name.trim() : "")));
      var probs = el("p", "fine warn"); probs.id = "sp-" + sid; card.appendChild(probs);
      card.appendChild(textField("Stage name", "sn-" + sid, s.name, function (v) { commit(function () { stageOf(sid).name = v; }); }));
      var f = el("div", "field"), lb = el("label", null, "How it is done"), sel = el("select");
      sel.id = "sm-" + sid; lb.htmlFor = sel.id; D.METHODS.forEach(function (m) { opt(sel, m[0], m[1]); }); sel.value = s.method || "";
      sel.addEventListener("change", function () { if (D.METHODS.some(function (m) { return m[0] === sel.value; })) commit(function () { stageOf(sid).method = sel.value; }); renderComputed(); });
      f.appendChild(lb); f.appendChild(sel); card.appendChild(f);
      card.appendChild(textField("What is done", "sd-" + sid, s.description, function (v) { commit(function () { stageOf(sid).description = v; }); }, true));
      var r2 = el("div", "row2");
      r2.appendChild(textField("Tools", "st-" + sid, s.tools, function (v) { commit(function () { stageOf(sid).tools = v; }); }));
      r2.appendChild(textField("Materials", "sx-" + sid, s.materials, function (v) { commit(function () { stageOf(sid).materials = v; }); }));
      card.appendChild(r2);
      var r3 = el("div", "row2");
      r3.appendChild(textField("Who does it", "sw-" + sid, s.who, function (v) { commit(function () { stageOf(sid).who = v; }); }));
      r3.appendChild(textField("Where (home, workshop, village)", "sl-" + sid, s.where, function (v) { commit(function () { stageOf(sid).where = v; }); }));
      card.appendChild(r3);
      var ck = el("label", "chk"), cb = el("input"); cb.type = "checkbox"; cb.checked = s.inScope === false;
      cb.addEventListener("change", function () { if (commit(function () { stageOf(sid).inScope = !cb.checked; })) renderAll(); });
      ck.appendChild(cb); ck.appendChild(el("span", null, "Outside the process to be certified (done elsewhere or by machine)")); card.appendChild(ck);
      if (s.inScope === false) card.appendChild(textField("Why it is outside the certified process", "so-" + sid, s.outWhy, function (v) { commit(function () { stageOf(sid).outWhy = v; }); }));
      card.appendChild(el("h3", null, "Photos of this stage"));
      card.appendChild(photoGrid(s.photos, function () { return stageOf(sid).photos; }, "s"));
      var row = el("div", "btnrow tight");
      row.appendChild(addButton("Add photos", function () { return stageOf(sid).photos; }));
      [["Move up", -1], ["Move down", 1]].forEach(function (m) {
        var b = el("button", "btn ghost sm", m[0]); b.type = "button"; b.disabled = i + m[1] < 0 || i + m[1] >= d.stages.length;
        b.addEventListener("click", function () { if (commit(function () { var l = cur().stages, j = l.indexOf(stageOf(sid)); l.splice(j + m[1], 0, l.splice(j, 1)[0]); })) renderAll(); });
        row.appendChild(b);
      });
      var del = el("button", "btn ghost sm danger", "Delete stage"); del.type = "button";
      del.addEventListener("click", function () {
        if (!window.confirm("Delete stage " + (i + 1) + " and its photos?")) return;
        if (commit(function () { cur().stages = cur().stages.filter(function (x) { return x.id !== sid; }); })) { gcPhotos(); renderAll(); }
      });
      row.appendChild(del); card.appendChild(row); box.appendChild(card);
    });
    if (!d.stages.length) box.appendChild(el("p", "small", "No stages yet. Start with the first thing done to the raw material."));
    var pp = $("product-photos"); pp.textContent = "";
    pp.appendChild(photoGrid(d.productPhotos, function () { return cur().productPhotos; }, "p"));
    var r = el("div", "btnrow tight"); r.appendChild(addButton("Add product photos", function () { return cur().productPhotos; })); pp.appendChild(r);
    if (dbError) pp.appendChild(el("p", "fine warn", dbError));
  }
  function renderEvidence(d) {
    var e = K.evidence(d, have()), box = $("ev-sum"); box.textContent = "";
    var p = el("p", "sumline " + (e.complete ? "okline" : "badline"), e.complete ? "Every stage has its description and a captioned photo (" + e.photoCount + " photos)." : e.problems.length + " thing" + (e.problems.length > 1 ? "s" : "") + " missing from the process record:");
    box.appendChild(p);
    if (!e.complete) { var ul = el("ul", "plain"); e.problems.forEach(function (t) { ul.appendChild(el("li", null, t)); }); box.appendChild(ul); }
    e.stages.forEach(function (s) { var x = $("sp-" + s.id); if (x) x.textContent = s.problems.length ? "Missing: " + s.problems.join("; ") + "." : ""; });
  }

  /* ---- Documents & renewal tab ---- */
  function renderDocs(d) {
    var r = K.documents(d), box = $("docs"); box.textContent = "";
    if (r.note) box.appendChild(el("p", "note", r.note));
    r.rows.forEach(function (x) {
      var row = el("div", "docrow"), ck = el("label", "chk"), cb = el("input"); cb.type = "checkbox"; cb.checked = x.ready;
      cb.addEventListener("change", function () { commit(function () { cur().docs[x.id] = cb.checked; }); renderComputed(); });
      ck.appendChild(cb); ck.appendChild(el("span", null, x.text + " — ready")); row.appendChild(ck);
      if (x.custom) {
        var rm = el("button", "btn ghost sm danger", "Remove"); rm.type = "button";
        rm.addEventListener("click", function () { if (commit(function () { var c = cur(); c.customDocs = c.customDocs.filter(function (y) { return y.id !== x.id; }); delete c.docs[x.id]; })) renderAll(); });
        row.appendChild(rm);
      } else row.appendChild(sourceLinks(x.sources));
      box.appendChild(row);
    });
  }
  function renderRenewal(d) {
    var m = MARKS[d.mark];
    $("ren-kind").textContent = d.kind === "renewal" ? "This is a renewal dossier: these fields go into it." : "This is a first application: these fields stay out of the dossier. Use “Start renewal from this” on the Start tab when renewal comes.";
    var s = $("ren-src"); s.textContent = m.renewal.text + " "; s.appendChild(sourceLinks(m.renewal.sources));
  }
  function renderRenewalStatus(d) {
    var r = K.renewalStatus(d.renewal, today()), box = $("ren-status"); box.textContent = "";
    box.className = "renstatus " + r.state;
    box.appendChild(el("b", null, K.renewalText(r)));
    if (r.until) box.appendChild(el("span", null, " · valid until " + r.until + " (" + r.basis + ")"));
  }

  /* ---- Dossier tab: renders kit.dossierModel; the layout itself lives in kit.js ---- */
  function renderDossier(d) {
    var m = K.dossierModel(d, have(), today()), box = $("dossier"); box.textContent = "";
    box.appendChild(el("h2", "dtitle-big", m.title));
    box.appendChild(stamps(m.stamps));
    if (!m.stamps.length) box.appendChild(el("p", "fine", "Prepared: this kit finds nothing missing. Only " + MARKS[d.mark].body + " decides."));
    box.appendChild(el("p", "note", m.layoutNote));
    m.sections.forEach(function (s) {
      var sec = el("section", "dsec"); sec.appendChild(el("h3", null, s.h));
      if (s.kind === "kv") sec.appendChild(kv(s.rows));
      if (s.kind === "criteria") {
        var t = el("table", "mtable stack"), th = el("tr");
        [["Criterion", "w-c"], ["Status", "w-s"], ["Why", "w-w"], ["Source", "w-r"], ["Confirmed", "w-k"]].forEach(function (h) { th.appendChild(el("th", h[1], h[0])); });
        var thead = el("thead"); thead.appendChild(th); t.appendChild(thead); var tb = el("tbody");
        s.rows.forEach(function (r) {
          var tr = el("tr");
          [["Criterion", r.text], ["Status", r.status], ["Why", r.detail], ["Source", r.source], ["Confirmed", r.confirmed]].forEach(function (c, i) {
            var td = el("td", i === 1 ? "st " + r.cls : null, c[1]); td.setAttribute("data-label", c[0]); tr.appendChild(td);
          });
          tb.appendChild(tr);
        });
        t.appendChild(tb); var w = el("div", "hscroll"); w.tabIndex = 0; w.setAttribute("role", "region"); w.setAttribute("aria-label", "Self-assessment table"); w.appendChild(t); sec.appendChild(w);
        sec.appendChild(el("p", "fine", s.note));
      }
      if (s.kind === "stages") {
        if (!s.rows.length) sec.appendChild(el("p", "badline", "No stages recorded."));
        s.rows.forEach(function (r) {
          var b = el("div", "dstage" + (r.inScope ? "" : " out"));
          b.appendChild(el("h4", null, "Stage " + r.n + ": " + r.name + (r.inScope ? "" : " — outside the certified process: " + r.outWhy)));
          b.appendChild(kv(r.kv)); b.appendChild(dphotos(r.photos)); sec.appendChild(b);
        });
      }
      if (s.kind === "photos") sec.appendChild(dphotos(s.photos));
      if (s.kind === "list") {
        if (!s.rows.length) sec.appendChild(el("p", "badline", "No documents listed. " + s.empty));
        else sec.appendChild(kv(s.rows));
      }
      if (s.kind === "open") {
        if (!s.draft.length && !s.incomplete.length) sec.appendChild(el("p", null, "None."));
        [["Why it is a DRAFT", s.draft], ["Why it is INCOMPLETE", s.incomplete]].forEach(function (g) {
          if (!g[1].length) return; sec.appendChild(el("p", "fine", g[0]));
          var ul = el("ul", "plain"); g[1].forEach(function (t) { ul.appendChild(el("li", null, t)); }); sec.appendChild(ul);
        });
      }
      box.appendChild(sec);
    });
    var sig = el("section", "dsec sign"); sig.appendChild(el("h3", null, "Declaration by the applicant"));
    sig.appendChild(el("p", null, "I have checked that the process record and photos above are true for the craft process named."));
    ["Signature", "Name", "Date"].forEach(function (x) { sig.appendChild(el("p", "sigline", x)); });
    box.appendChild(sig);
  }
  function kv(rows) { var dl = el("dl", "kv"); rows.forEach(function (r) { dl.appendChild(el("dt", null, r[0])); dl.appendChild(el("dd", null, r[1])); }); return dl; }
  function dphotos(list) {
    var g = el("div", "dphotos");
    if (!list.length) g.appendChild(el("p", "badline", "No photo."));
    list.forEach(function (p) {
      var f = el("figure", "dph"), img = el("img"); img.src = photos.get(p.id); img.alt = p.caption; f.appendChild(img);
      f.appendChild(el("figcaption", null, p.caption + " · " + p.taken + " · " + p.added)); g.appendChild(f);
    });
    return g;
  }

  /* ---- render ---- */
  function renderComputed() {
    var d = cur();
    $("current-sum").textContent = d ? (function () { var r = K.review(d, have(), today()); return (r.stamps.length ? r.stamps.join(" · ") : "Prepared") + " — " + r.assessment.gaps.length + " criteria gaps, " + r.evidence.problems.length + " evidence gaps, " + (r.documents.empty ? "no documents listed yet." : r.documents.missing.length + " documents not ready."); })() : "No dossier yet: start one on the Start tab.";
    if (!d) return;
    renderCriteriaStatus(d); renderEvidence(d); renderRenewalStatus(d);
    if (!$("p-dossier").hidden) renderDossier(d);
  }
  function renderAll() {
    var pick = $("pick"), d = cur(); pick.textContent = "";
    if (!st.dossiers.length) opt(pick, "", "No dossiers yet");
    st.dossiers.forEach(function (x) { opt(pick, x.id, dossierName(x)); });
    pick.value = d ? d.id : "";
    renderMarkInfo(); renderList();
    Array.prototype.forEach.call(document.querySelectorAll("[data-needs]"), function (n) { n.hidden = !!d; });
    Array.prototype.forEach.call(document.querySelectorAll("[data-has]"), function (n) { n.hidden = !d; });
    if (d) { renderApplicant(d); renderCriteria(d); renderStages(d); renderDocs(d); renderRenewal(d); renderDossier(d); }
    renderComputed();
  }

  /* ---- events ---- */
  $("pick").addEventListener("change", function () { var v = $("pick").value; if (find(st.dossiers, v) && commit(function () { st.current = v; })) renderAll(); });
  $("new-mark").addEventListener("change", renderMarkInfo);
  $("new").addEventListener("click", function () {
    var mk = $("new-mark").value, kind = $("new-kind").value;
    if (!MARKS[mk] || (kind !== "application" && kind !== "renewal")) { alarm("Unknown mark or kind selected."); return; }
    var d = K.newDossier(mk, kind);
    if (commit(function () { st.dossiers.push(d); st.current = d.id; })) { renderAll(); $("io-note").textContent = "Started a " + MARKS[mk].name + " " + kind + " dossier. Fill in the Applicant & process tab next."; }
  });
  $("add-stage").addEventListener("click", function () { if (commit(function () { cur().stages.push(K.newStage()); })) renderAll(); });
  $("cc-add").addEventListener("click", function () {
    var t = $("cc-text").value.trim(), s = $("cc-src").value.trim(), d = cur();
    if (!t) { $("cc-err").textContent = "Type the criterion first."; return; }
    if (K.criteriaFor(d).some(function (c) { return K.key(c.text) === K.key(t); })) { $("cc-err").textContent = "That criterion is already on the list."; return; }
    if (commit(function () { cur().custom.push({ id: "cc-" + Date.now().toString(36), text: t, source: s }); })) { $("cc-text").value = ""; $("cc-src").value = ""; $("cc-err").textContent = ""; renderAll(); }
  });
  $("cd-add").addEventListener("click", function () {
    var t = $("cd-text").value.trim(), why = K.docClash(cur(), t);
    if (why) { $("cd-err").textContent = why; return; }
    if (commit(function () { cur().customDocs.push({ id: "cd-" + Date.now().toString(36), text: t }); })) { $("cd-text").value = ""; $("cd-err").textContent = ""; renderAll(); }
  });
  $("print").addEventListener("click", function () { renderDossier(cur()); window.print(); });
  window.addEventListener("beforeprint", function () { if (cur()) renderDossier(cur()); });

  $("export").addEventListener("click", function () {
    var out = {}, miss = 0;
    referenced().forEach(function (id) { if (photos.has(id)) out[id] = photos.get(id); else miss++; });
    if (miss) { alarm("Backup not saved: " + miss + " photo(s) the dossiers refer to are missing from this browser. Remove them on the Process tab (they show as missing), then save the backup."); return; }
    var blob = new Blob([K.makeBackup(st, out)], { type: "application/json" });
    var name = "craftmark-kit-backup-" + today() + ".json"; // no applicant names or numbers in the file name
    var a = el("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
    $("io-note").textContent = "Saved " + name + " (" + st.dossiers.length + " dossiers, " + Object.keys(out).length + " photos). Check it is in your downloads.";
  });
  $("import").addEventListener("change", function (e) {
    var f = e.target.files[0]; e.target.value = ""; if (!f) return;
    var r = new FileReader();
    r.onerror = function () { $("io-note").textContent = "This file could not be read. Nothing was changed."; };
    r.onload = function () {
      var b = K.parseBackup(r.result);
      if (!b.ok) { $("io-note").textContent = b.error; alarm(b.error); return; }
      if (st.dossiers.length && !window.confirm("Replace the " + st.dossiers.length + " dossier(s) in this browser with the " + b.state.dossiers.length + " in the backup?")) return;
      idb("readwrite", function (os) { Object.keys(b.photos).forEach(function (id) { os.put(b.photos[id], id); }); }).then(function () {
        Object.keys(b.photos).forEach(function (id) { photos.set(id, b.photos[id]); });
        var keep = st, wasFrozen = frozen; frozen = false; st = b.state;
        if (!find(st.dossiers, st.current)) st.current = st.dossiers.length ? st.dossiers[0].id : "";
        if (!save()) { st = keep; frozen = wasFrozen; return; }
        clearAlarm(); gcPhotos(); renderAll();
        $("io-note").textContent = "Loaded " + st.dossiers.length + " dossier(s) and " + Object.keys(b.photos).length + " photo(s) from “" + f.name + "”.";
      }, function (err) { alarm("Backup not loaded: its photos could not be stored (" + err.message + "). Nothing was changed."); });
    };
    r.readAsText(f);
  });

  openDB().then(function () {
    if (dbError) alarm(dbError);
    var lost = 0, h = have(); referenced().forEach(function (id) { if (!h.has(id)) lost++; });
    if (lost) alarm(lost + " photo(s) the dossiers refer to are missing from this browser's storage. Load a backup file that has them; until then each shows as missing.");
    renderAll();
  });
  renderAll();
})();
