/* Craftmark & handmade-mark certification kit: pure logic. No DOM, no network.
   Loaded as a browser global (window.Kit) and as a CommonJS module for node --test.

   It reads a dossier against the criteria in marks.js and reports, criterion by criterion, what is met,
   not met, contradicted by the user's own process record, or not answered. It never says "eligible":
   the certifying body decides. A dossier is stamped DRAFT until the operator has confirmed every criterion
   against the body's current document, and INCOMPLETE while any gap or missing evidence remains. */
(function (root) {
  "use strict";
  var D = (typeof module === "object" && module.exports) ? require("./marks.js") : root.MarkData;
  var MARKS = D.MARKS;

  var POWER = { powerloom: 1, powermachine: 1 };
  var METHOD_IDS = D.METHODS.map(function (m) { return m[0]; });

  /* ---- dates (ISO yyyy-mm-dd, calendar-checked, no time zones) ---- */
  function isDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3];
    return mo >= 1 && mo <= 12 && d >= 1 && d <= daysIn(y, mo);
  }
  function daysIn(y, mo) { return new Date(Date.UTC(y, mo, 0)).getUTCDate(); }
  function dayNum(s) { var p = s.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  /* Adds whole months; a day past the end of the target month clamps to its last day (31 Jan + 1 → 28/29 Feb). */
  function addMonths(s, n) {
    var p = s.split("-"), y = +p[0], mo = +p[1] - 1 + n, d = +p[2];
    y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12;
    return y + "-" + pad(mo + 1) + "-" + pad(Math.min(d, daysIn(y, mo + 1)));
  }
  function todayISO(now) { now = now || new Date(); return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()); }
  function parseWhole(s, min, max) {
    var t = String(s == null ? "" : s).trim();
    if (!/^\d+$/.test(t)) return null;
    var n = +t; return n >= min && n <= max ? n : null;
  }

  function blank(s) { return !String(s || "").trim(); }
  function key(s) { return String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  function newDossier(markId, kind) {
    if (!MARKS[markId]) throw new Error("unknown mark: " + markId);
    return {
      id: uid(), mark: markId, kind: kind === "renewal" ? "renewal" : "application", created: todayISO(),
      applicant: { name: "", type: "", address: "", contact: "", phone: "", email: "" },
      process: { name: "", products: "", materials: "", fibre: "" },
      stages: [], productPhotos: [], answers: {}, confirm: {}, checkedAgainst: "",
      custom: [], docs: {}, customDocs: [],
      renewal: { licenceNo: "", issued: "", validUntil: "", termMonths: "", windowDays: "60", changes: "" }
    };
  }
  function newStage() {
    return { id: uid(), name: "", inScope: true, outWhy: "", method: "", description: "", tools: "", materials: "", who: "", where: "", photos: [] };
  }

  function inScope(d) { return d.stages.filter(function (s) { return s.inScope !== false; }); }
  function label(s, i) { return "stage " + (i + 1) + (blank(s.name) ? "" : " (" + s.name.trim() + ")"); }
  function named(d, list) { return list.map(function (s) { return label(s, d.stages.indexOf(s)); }).join(", "); }

  /* ---- derived criteria: worked out from the process record, never from a self-answer ---- */
  var RULES = {
    "process-named": function (d) {
      return blank(d.process.name) ? { status: "unanswered", detail: "No craft process named yet (Applicant & process tab)." }
        : { status: "met", detail: "Process to certify: " + d.process.name.trim() + "." };
    },
    "no-power": function (d) {
      var st = inScope(d);
      if (!st.length) return { status: "unanswered", detail: "No stages recorded yet, so nothing shows how the work is done." };
      var pw = st.filter(function (s) { return POWER[s.method]; });
      if (pw.length) return { status: "conflict", detail: "Your own record says " + named(d, pw) + " " + (pw.length > 1 ? "are" : "is") + " done on a power-driven machine or power loom. Change the record if it is wrong, or ask the body whether that stage may sit outside the certified process." };
      var un = st.filter(function (s) { return blank(s.method); });
      if (un.length) return { status: "unanswered", detail: "How the work is done is not recorded for " + named(d, un) + "." };
      return { status: "met", detail: (st.length === 1 ? "The one stage" : st.length === 2 ? "Both stages" : "All " + st.length + " stages") + " inside the certified process " + (st.length > 1 ? "are" : "is") + " recorded as by hand, with hand tools or on a hand- or foot-operated loom or device." };
    },
    "materials-tools": function (d) {
      var st = inScope(d);
      if (!st.length) return { status: "unanswered", detail: "No stages recorded yet." };
      var miss = st.filter(function (s) { return blank(s.materials) || blank(s.tools); });
      return miss.length ? { status: "notmet", detail: "Materials or tools are missing for " + named(d, miss) + "." }
        : { status: "met", detail: "Materials and tools recorded for " + (st.length === 1 ? "the one stage" : st.length === 2 ? "both stages" : "all " + st.length + " stages") + " inside the certified process." };
    },
    "handloom-weaving": function (d) {
      // The Handloom Mark is about the fabric, not a certified process: a power loom stage counts even when marked outside it.
      var pl = d.stages.filter(function (s) { return s.method === "powerloom"; });
      if (pl.length) return { status: "conflict", detail: "Your own record says " + named(d, pl) + " " + (pl.length > 1 ? "are" : "is") + " woven on a power loom: that fabric is not handloom, even if the stage is marked outside the process. Ask the Regional Office before applying." };
      var st = inScope(d);
      if (!st.length) return { status: "unanswered", detail: "No stages recorded yet, so no weaving stage is on record." };
      var un = st.filter(function (s) { return blank(s.method); });
      if (un.length) return { status: "unanswered", detail: "How the work is done is not recorded for " + named(d, un) + "; any of them could be the weaving." };
      var hl = st.filter(function (s) { return s.method === "manualloom"; });
      return hl.length ? { status: "met", detail: "Woven on a manually operated loom at " + named(d, hl) + "." }
        : { status: "notmet", detail: "No recorded stage is woven on a manually operated loom." };
    },
    "silk-pure": function (d) {
      var f = d.process.fibre;
      if (f === "pure-silk") return { status: "met", detail: "You declare the fibre as pure natural silk. Only a test proves it." };
      if (f === "blend") return { status: "conflict", detail: "You declare a silk blend: the Silk Mark is for pure silk only." };
      if (f === "other") return { status: "conflict", detail: "You declare the product is not silk." };
      return { status: "unanswered", detail: "Fibre not declared (Applicant & process tab)." };
    }
  };

  function selfStatus(a) {
    if (!a || !a.v) return { status: "unanswered", detail: "Not answered." };
    if (a.v === "met") return { status: "met", detail: "You answered: yes." };
    if (a.v === "notmet") return { status: "notmet", detail: "You answered: not yet." };
    if (a.v === "na") return blank(a.why) ? { status: "unanswered", detail: "Marked not applicable, but with no reason: give one." }
      : { status: "na", detail: "Not applicable: " + a.why.trim() };
    return { status: "unanswered", detail: "Unknown answer." };
  }

  function criteriaFor(d) {
    var m = MARKS[d.mark];
    return m.criteria.concat((d.custom || []).map(function (c) {
      return { id: c.id, kind: "self", custom: true, text: c.text, sourceText: c.source };
    }));
  }

  /* A confirmation holds a copy of the text it confirmed: if the criterion's wording changes, it lapses. */
  function confirmed(d, c) { var k = d.confirm[c.id]; return !!(k && k.text === c.text); }

  function assess(d) {
    var rows = criteriaFor(d).map(function (c) {
      var r = c.kind === "derived" ? RULES[c.rule](d) : selfStatus(d.answers[c.id]);
      return { id: c.id, text: c.text, kind: c.kind, custom: !!c.custom, sources: c.sources || [], sourceText: c.sourceText || "",
        status: r.status, detail: r.detail, confirmed: confirmed(d, c) };
    });
    var counts = { met: 0, notmet: 0, conflict: 0, unanswered: 0, na: 0 };
    rows.forEach(function (r) { counts[r.status]++; });
    var unconfirmed = rows.filter(function (r) { return !r.confirmed; }).length;
    return { rows: rows, counts: counts, total: rows.length, unconfirmed: unconfirmed,
      gaps: rows.filter(function (r) { return r.status === "notmet" || r.status === "conflict" || r.status === "unanswered"; }) };
  }

  /* ---- evidence: process documentation and stage photos ---- */
  function evidence(d, have) {
    var ok = function (id) { return !have || have.has(id); };
    var problems = [], stages = d.stages.map(function (s, i) {
      var p = [], ph = (s.photos || []);
      if (blank(s.name)) p.push("no name");
      if (blank(s.description)) p.push("no description of what is done");
      if (s.inScope === false) { if (blank(s.outWhy)) p.push("marked outside the certified process with no reason"); }
      else {
        if (blank(s.method)) p.push("how it is done is not recorded");
        if (blank(s.who)) p.push("who does it is not recorded");
        if (blank(s.where)) p.push("where it is done is not recorded");
      }
      var lost = ph.filter(function (x) { return !ok(x.id); }).length;
      var good = ph.filter(function (x) { return ok(x.id); });
      if (lost) p.push(lost + " photo" + (lost > 1 ? "s are" : " is") + " missing from this browser's storage");
      if (!good.length) p.push("no photo");
      var nocap = good.filter(function (x) { return blank(x.caption); }).length;
      if (nocap) p.push(nocap + " photo" + (nocap > 1 ? "s have" : " has") + " no caption");
      p.forEach(function (t) { problems.push(label(s, i) + ": " + t); });
      return { id: s.id, problems: p, photos: good.length };
    });
    if (!inScope(d).length) problems.unshift("No process stages are recorded: a dossier needs the stages of the craft process, each with a photo.");
    var pp = (d.productPhotos || []).filter(function (x) { return ok(x.id); });
    var pLost = (d.productPhotos || []).length - pp.length;
    if (pLost) problems.push(pLost + " finished-product photo" + (pLost > 1 ? "s are" : " is") + " missing from this browser's storage");
    if (!pp.length) problems.push("No photo of the finished product.");
    return { stages: stages, problems: problems, complete: problems.length === 0,
      photoCount: stages.reduce(function (n, s) { return n + s.photos; }, 0) + pp.length };
  }

  function documents(d) {
    var m = MARKS[d.mark];
    var list = m.documents.concat((d.customDocs || []).map(function (c) { return { id: c.id, text: c.text, custom: true }; }));
    var rows = list.map(function (x) { return { id: x.id, text: x.text, custom: !!x.custom, sources: x.sources || [], ready: !!d.docs[x.id] }; });
    var missing = rows.filter(function (r) { return !r.ready; });
    return { rows: rows, missing: missing, empty: rows.length === 0, note: m.documentsNote };
  }

  /* Refuses a document already on the list under a different spelling ("GST Certificate" = "gst certificate."). */
  function docClash(d, text) {
    var k = key(text);
    if (!k) return "Type the document's name.";
    var hit = documents(d).rows.filter(function (r) { return key(r.text) === k; })[0];
    return hit ? "Already on the list as “" + hit.text + "”." : "";
  }

  /* ---- renewal: the date on the certificate wins; a computed date is labelled as such ---- */
  function renewalStatus(r, today) {
    r = r || {};
    var win = parseWhole(r.windowDays, 0, 3650), until = "", basis = "";
    if (!isDate(today)) return { state: "unknown", reason: "Today's date could not be read." };
    if (!blank(r.validUntil)) {
      if (!isDate(r.validUntil)) return { state: "unknown", reason: "“Valid until” is not a real date." };
      until = r.validUntil; basis = "the date you copied from your certificate";
    } else if (!blank(r.issued) || !blank(r.termMonths)) {
      if (!isDate(r.issued)) return { state: "unknown", reason: "Enter the issue date and the validity in months from your certificate, or its “valid until” date." };
      var t = parseWhole(r.termMonths, 1, 240);
      if (t === null) return { state: "unknown", reason: blank(r.termMonths) ? "No validity entered: this tool will not assume one. Enter the term printed on your certificate." : "Validity must be a whole number of months, 1 to 240 (you typed “" + String(r.termMonths).trim() + "”)." };
      until = addMonths(r.issued, t); basis = "computed: issue date " + r.issued + " + " + t + " months. The date on your certificate wins";
    } else return { state: "unknown", reason: "No validity on record: enter “valid until” from your certificate." };
    if (isDate(r.issued) && dayNum(until) <= dayNum(r.issued)) return { state: "unknown", reason: "“Valid until” is not after the issue date." };
    var left = dayNum(until) - dayNum(today);
    if (win === null && left >= 0) return { state: "unknown", until: until, basis: basis, daysLeft: left, reason: "Reminder window must be a whole number of days (0 to 3650)." };
    var state = left < 0 ? "expired" : left <= win ? "due" : "ok";
    return { state: state, until: until, basis: basis, daysLeft: left, windowDays: win };
  }

  /* ---- the whole picture, and the stamps the dossier carries ---- */
  function review(d, have, today) {
    var a = assess(d), e = evidence(d, have), docs = documents(d), m = MARKS[d.mark];
    var draft = [], incomplete = [];
    if (a.unconfirmed) draft.push(a.unconfirmed + " of " + a.total + " criteria not yet confirmed against " + m.body + "'s current document.");
    if (blank(d.checkedAgainst)) draft.push("You have not said which " + m.body + " document or contact you checked the criteria against.");
    a.gaps.forEach(function (g) { incomplete.push((g.status === "conflict" ? "Contradiction: " : g.status === "notmet" ? "Not met: " : "Unanswered: ") + short(g.text) + " " + g.detail); });
    e.problems.forEach(function (p) { incomplete.push("Evidence: " + p); });
    if (docs.empty) incomplete.push("Documents: the list is empty. " + docs.note);
    docs.missing.forEach(function (x) { incomplete.push("Document not ready: " + x.text); });
    if (blank(d.applicant.name)) incomplete.push("Applicant name is blank.");
    var ren = null;
    if (d.kind === "renewal") {
      ren = renewalStatus(d.renewal, today);
      if (blank(d.renewal.licenceNo)) incomplete.push("Renewal: licence or registration number is blank.");
      if (ren.state === "unknown") incomplete.push("Renewal: " + ren.reason);
      if (blank(d.renewal.changes)) incomplete.push("Renewal: say what changed since the last certification (or write “no change”).");
    }
    var stamps = [];
    if (draft.length) stamps.push("DRAFT");
    if (incomplete.length) stamps.push("INCOMPLETE");
    return { assessment: a, evidence: e, documents: docs, renewal: ren, draft: draft, incomplete: incomplete, stamps: stamps };
  }
  function short(t) { var s = t.split(/(?<=[.:;])\s/)[0]; return s.length > 90 ? s.slice(0, 88) + "…" : s; }

  /* ---- the dossier's layout lives here and only here. It is THIS TOOL'S OWN working layout,
     not the application form of AIACA, the Textiles Committee or SMOI. ---- */
  function dossierModel(d, have, today) {
    var m = MARKS[d.mark], rv = review(d, have, today), st = statusText;
    var types = {}; m.applicantTypes.forEach(function (t) { types[t[0]] = t[1]; });
    var methods = {}; D.METHODS.forEach(function (x) { methods[x[0]] = x[1]; });
    var fib = {}; D.FIBRES.forEach(function (x) { fib[x[0]] = x[1]; });
    var v = function (s) { return blank(s) ? "—" : String(s).trim(); };
    var secs = [];
    secs.push({ h: "Applicant", kind: "kv", rows: [["Name", v(d.applicant.name)], ["Applicant type", v(types[d.applicant.type])], ["Address", v(d.applicant.address)], ["Contact person", v(d.applicant.contact)], ["Phone", v(d.applicant.phone)], ["Email", v(d.applicant.email)]] });
    var pr = [["Craft process", v(d.process.name)], ["Products", v(d.process.products)], ["Main raw materials", v(d.process.materials)]];
    if (m.fibre) pr.push(["Fibre (as declared)", fib[d.process.fibre] || "Not stated"]);
    secs.push({ h: "Craft process", kind: "kv", rows: pr });
    secs.push({ h: "Self-assessment against the " + rv.assessment.total + " criteria this tool holds for " + m.name, kind: "criteria",
      rows: rv.assessment.rows.map(function (r) {
        return { text: r.text, status: st(r.status), cls: r.status, detail: r.detail, confirmed: r.confirmed ? "Yes" : "No",
          source: r.custom ? (blank(r.sourceText) ? "added by you, no source given" : "added by you: " + r.sourceText.trim())
            : r.sources.map(function (s) { var x = D.SOURCES[s]; return x.title + " (read " + x.read + (x.old ? ", 2013 description" : "") + ")"; }).join("; ") };
      }), note: "Criteria checked against: " + v(d.checkedAgainst) });
    secs.push({ h: "Process stages", kind: "stages", rows: d.stages.map(function (s, i) {
      return { n: i + 1, name: v(s.name), inScope: s.inScope !== false, outWhy: v(s.outWhy), kv: [["How", methods[s.method] || "—"], ["What is done", v(s.description)], ["Tools", v(s.tools)], ["Materials", v(s.materials)], ["Who does it", v(s.who)], ["Where", v(s.where)]],
        photos: (s.photos || []).filter(function (p) { return !have || have.has(p.id); }).map(function (p) { return { id: p.id, caption: v(p.caption), taken: blank(p.taken) ? "date taken not given" : "taken " + p.taken + " (as stated)", added: "added " + p.added }; }) };
    }) });
    secs.push({ h: "Finished product", kind: "photos", photos: (d.productPhotos || []).filter(function (p) { return !have || have.has(p.id); }).map(function (p) { return { id: p.id, caption: v(p.caption), taken: blank(p.taken) ? "date taken not given" : "taken " + p.taken + " (as stated)", added: "added " + p.added }; }) });
    secs.push({ h: "Documents", kind: "list", rows: rv.documents.rows.map(function (r) { return [r.text, r.ready ? "Ready" : "Not ready"]; }), empty: rv.documents.note });
    if (d.kind === "renewal") {
      var r = rv.renewal;
      secs.push({ h: "Renewal", kind: "kv", rows: [["Licence / registration no.", v(d.renewal.licenceNo)], ["Issued", v(d.renewal.issued)], ["Valid until", r.until ? r.until + " (" + r.basis + ")" : "unknown: " + r.reason], ["Status on " + today, renewalText(r)], ["Changes since last certification", v(d.renewal.changes)]] });
    }
    secs.push({ h: "Open items", kind: "open", draft: rv.draft, incomplete: rv.incomplete });
    return {
      title: m.name + " — " + (d.kind === "renewal" ? "renewal" : "application") + " dossier",
      layoutNote: "Prepared on " + today + " with the Open MSME Craftmark & Handmade-Mark Certification Kit. This is the kit's own working layout, not " + m.bodyLong + "'s application form: copy what " + m.body + " asks for into its own form, in its own order.",
      stamps: rv.stamps, sections: secs, review: rv
    };
  }
  function statusText(s) { return { met: "Met", notmet: "Not met", conflict: "Contradicted by your record", unanswered: "Not answered", na: "Not applicable" }[s] || s; }
  function renewalText(r) {
    if (r.state === "expired") return "EXPIRED " + (-r.daysLeft) + " day" + (r.daysLeft === -1 ? "" : "s") + " ago";
    if (r.state === "due") return "Due: " + r.daysLeft + " day" + (r.daysLeft === 1 ? "" : "s") + " left (inside your " + r.windowDays + "-day window)";
    if (r.state === "ok") return r.daysLeft + " days left";
    return "Unknown: " + r.reason;
  }

  /* ---- backup file: refuse anything empty, cut off or not ours, and say what to do ---- */
  var FORMAT = "openmsme-craftmark-kit-backup";
  function makeBackup(state, photos, now) {
    return JSON.stringify({ format: FORMAT, version: 1, savedAt: (now || new Date()).toISOString(), state: state, photos: photos });
  }
  function photoRefs(d) {
    var out = (d.productPhotos || []).map(function (p) { return p.id; });
    (d.stages || []).forEach(function (s) { (s.photos || []).forEach(function (p) { out.push(p.id); }); });
    return out;
  }
  /* Every field the page reads is checked for its type here: a file that parses but has the wrong shape must be
     refused before it replaces anything, not crash the page after it has. */
  function strs(o, ks) { return !!o && typeof o === "object" && ks.every(function (k) { return typeof o[k] === "string"; }); }
  function listOf(a, ks) { return Array.isArray(a) && a.every(function (x) { return strs(x, ks); }); }
  function mapOf(o, ok) { return !!o && typeof o === "object" && !Array.isArray(o) && Object.keys(o).every(function (k) { return ok(o[k]); }); }
  var PHOTO = ["id", "caption", "taken", "added"];
  function checkState(s) {
    if (!s || typeof s !== "object" || !Array.isArray(s.dossiers)) return "it has no list of dossiers";
    var ids = {};
    for (var i = 0; i < s.dossiers.length; i++) {
      var d = s.dossiers[i], n = "dossier " + (i + 1);
      if (!d || typeof d !== "object" || typeof d.id !== "string") return n + " has no id";
      if (ids[d.id]) return n + " has the same id as another dossier"; ids[d.id] = 1;
      if (!MARKS[d.mark]) return n + " names an unknown mark (“" + d.mark + "”)";
      if (d.kind !== "application" && d.kind !== "renewal") return n + " is neither an application nor a renewal";
      if (!Array.isArray(d.stages) || !d.applicant || !d.process || !d.answers || !d.confirm || !d.renewal || !d.docs) return n + " is missing parts";
      if (!strs(d, ["created", "checkedAgainst"]) || !strs(d.applicant, ["name", "type", "address", "contact", "phone", "email"]) ||
        !strs(d.process, ["name", "products", "materials", "fibre"]) || !strs(d.renewal, ["licenceNo", "issued", "validUntil", "termMonths", "windowDays", "changes"]) ||
        !listOf(d.productPhotos, PHOTO) || !listOf(d.custom, ["id", "text", "source"]) || !listOf(d.customDocs, ["id", "text"]) ||
        !mapOf(d.answers, function (a) { return strs(a, ["v"]) && (a.why === undefined || typeof a.why === "string"); }) ||
        !mapOf(d.confirm, function (c) { return strs(c, ["text", "on"]); }) || !mapOf(d.docs, function (x) { return typeof x === "boolean"; })) return n + " has a part that is missing or of the wrong kind";
      for (var j = 0; j < d.stages.length; j++) {
        var g = d.stages[j];
        if (!strs(g, ["id", "name", "outWhy", "method", "description", "tools", "materials", "who", "where"]) || typeof g.inScope !== "boolean" || !listOf(g.photos, PHOTO)) return n + ", stage " + (j + 1) + " is damaged";
        if (METHOD_IDS.indexOf(g.method) < 0) return n + ", stage " + (j + 1) + " has an unknown method";
      }
    }
    return "";
  }
  function parseBackup(text) {
    var bad = function (why) { return { ok: false, error: "This file was not loaded: " + why + ". Nothing in this browser was changed. Pick the .json file the kit saved, unedited." }; };
    if (blank(text)) return bad("it is empty");
    var o; try { o = JSON.parse(text); } catch (e) { return bad("it is not complete JSON (cut off or damaged)"); }
    if (!o || o.format !== FORMAT) return bad("it is not a backup from this kit");
    if (o.version !== 1) return bad("it is from a different version of the kit (version " + o.version + ")");
    var why = checkState(o.state); if (why) return bad(why);
    if (!o.photos || typeof o.photos !== "object") return bad("it has no photo section");
    var miss = 0;
    o.state.dossiers.forEach(function (d) { photoRefs(d).forEach(function (id) { if (typeof o.photos[id] !== "string") miss++; }); });
    if (miss) return bad(miss + " photo" + (miss > 1 ? "s it refers to are" : " it refers to is") + " not in it");
    for (var id in o.photos) if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(o.photos[id])) return bad("a photo in it is not a readable image");
    return { ok: true, state: o.state, photos: o.photos };
  }

  var api = {
    isDate: isDate, addMonths: addMonths, todayISO: todayISO, parseWhole: parseWhole, key: key,
    newDossier: newDossier, newStage: newStage, criteriaFor: criteriaFor, assess: assess, evidence: evidence,
    documents: documents, docClash: docClash, renewalStatus: renewalStatus, renewalText: renewalText, review: review,
    dossierModel: dossierModel, statusText: statusText, makeBackup: makeBackup, parseBackup: parseBackup,
    checkState: checkState, photoRefs: photoRefs, FORMAT: FORMAT
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Kit = api;
})(typeof self !== "undefined" ? self : this);
