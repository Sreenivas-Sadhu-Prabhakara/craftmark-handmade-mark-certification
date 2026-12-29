"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const K = require("../assets/kit.js");
const { MARKS, SOURCES } = require("../assets/marks.js");

const TODAY = "2026-12-29";
const row = (d, id) => K.assess(d).rows.find((r) => r.id === id);
function stage(over) {
  return Object.assign(K.newStage(), { name: "Printing", method: "handtool", description: "Blocks pressed by hand", tools: "Teak blocks", materials: "Cotton, natural dyes", who: "Printers of the unit", where: "Workshop", photos: [{ id: "p1", caption: "Printing table", taken: "", added: TODAY }] }, over || {});
}
function full(mark) {
  const d = K.newDossier(mark, "application");
  d.applicant.name = "Example Craft Collective";
  d.process.name = "Hand block print";
  d.process.fibre = "pure-silk";
  d.stages.push(stage(mark === "handloom" ? { name: "Weaving", method: "manualloom" } : {}));
  d.productPhotos.push({ id: "p2", caption: "Finished stole", taken: "", added: TODAY });
  K.criteriaFor(d).forEach((c) => { if (c.kind === "self") d.answers[c.id] = { v: "met" }; d.confirm[c.id] = { text: c.text, on: TODAY }; });
  K.documents(d).rows.forEach((r) => { d.docs[r.id] = true; });
  if (!K.documents(d).rows.length) { d.customDocs.push({ id: "c1", text: "Copy of registration" }); d.docs.c1 = true; }
  d.checkedAgainst = "Phone call with the body, 29 Dec 2026";
  return d;
}
const have = new Set(["p1", "p2"]);

/* Risk 1: a self-assessment that reads as "eligible". */
test("an untouched dossier is DRAFT and INCOMPLETE, never clean", () => {
  for (const id of Object.keys(MARKS)) {
    const r = K.review(K.newDossier(id), new Set(), TODAY);
    assert.deepEqual(r.stamps, ["DRAFT", "INCOMPLETE"], id);
    assert.equal(r.assessment.counts.met, 0, id);
  }
});
test("unanswered self criteria are gaps, not passes", () => {
  const d = full("craftmark"); delete d.answers["cm-visit"];
  assert.equal(row(d, "cm-visit").status, "unanswered");
  assert.ok(K.review(d, have, TODAY).stamps.includes("INCOMPLETE"));
});
test("'not applicable' without a reason counts as unanswered", () => {
  const d = full("craftmark"); d.answers["cm-social"] = { v: "na", why: "  " };
  assert.equal(row(d, "cm-social").status, "unanswered");
  d.answers["cm-social"].why = "AIACA said it does not apply to us";
  assert.equal(row(d, "cm-social").status, "na");
});
test("every criterion met but one not confirmed: still DRAFT", () => {
  const d = full("silk");
  assert.deepEqual(K.review(d, have, TODAY).stamps, []);
  delete d.confirm["sm-pure"];
  const r = K.review(d, have, TODAY);
  assert.deepEqual(r.stamps, ["DRAFT"]);
  assert.match(r.draft[0], /1 of 2 criteria not yet confirmed/);
});
test("naming no document checked against keeps DRAFT", () => {
  const d = full("handloom"); d.checkedAgainst = "";
  assert.deepEqual(K.review(d, have, TODAY).stamps, ["DRAFT"]);
});
test("a confirmation lapses when the criterion's wording changes", () => {
  const d = full("craftmark");
  d.confirm["cm-hand"].text = "older wording of the criterion";
  assert.equal(row(d, "cm-hand").confirmed, false);
});
test("custom criteria are answered and confirmed like built-in ones", () => {
  const d = full("craftmark");
  d.custom.push({ id: "x1", text: "Natural dyes only (AIACA process standard)", source: "AIACA letter" });
  assert.equal(row(d, "x1").status, "unanswered");
  assert.equal(row(d, "x1").confirmed, false);
  assert.deepEqual(K.review(d, have, TODAY).stamps, ["DRAFT", "INCOMPLETE"]);
});
test("the dossier never uses the word eligible or certified as a verdict", () => {
  const m = K.dossierModel(full("craftmark"), have, TODAY);
  assert.doesNotMatch(JSON.stringify(m), /\beligible\b|you are certified|you qualify/i);
  assert.match(m.layoutNote, /own working layout, not .*application form/);
});

/* Risk 2: invented or stale criteria presented as official. */
test("every criterion, document and renewal term cites a known, dated source", () => {
  for (const m of Object.values(MARKS)) {
    for (const x of [...m.criteria, ...m.documents, m.renewal]) {
      assert.ok(x.sources.length, m.id + " " + (x.id || "renewal"));
      for (const s of x.sources) { assert.ok(SOURCES[s], s); assert.ok(K.isDate(SOURCES[s].read), s); assert.match(SOURCES[s].url, /^https:\/\//); }
    }
    assert.ok(SOURCES[m.stepsSource] && SOURCES[m.applicantTypesSource], m.id);
  }
});
test("no renewal term is assumed for any mark", () => {
  for (const m of Object.values(MARKS)) assert.equal(m.renewal.termMonths, null, m.id);
  const r = K.renewalStatus({ issued: "2025-01-10", termMonths: "" }, TODAY);
  assert.equal(r.state, "unknown");
  assert.match(r.reason, /will not assume/);
});
test("criterion ids are unique within each mark", () => {
  for (const m of Object.values(MARKS)) assert.equal(new Set(m.criteria.map((c) => c.id)).size, m.criteria.length);
});

/* Risk 3: the user's own process record contradicts the claim. */
test("Craftmark: a power-driven stage is a contradiction the user cannot answer away", () => {
  const d = full("craftmark");
  d.stages.push(stage({ name: "Cutting", method: "powermachine" }));
  d.answers["cm-hand"] = { v: "met" }; // a self-answer on a derived criterion is ignored
  const r = row(d, "cm-hand");
  assert.equal(r.status, "conflict");
  assert.match(r.detail, /stage 2 \(Cutting\)/);
  d.stages[1].inScope = false; d.stages[1].outWhy = "";
  assert.equal(row(d, "cm-hand").status, "met");
  assert.match(K.evidence(d, have).problems.join(" "), /outside the certified process with no reason/);
});
test("Craftmark: a stage with no method is unanswered, not met", () => {
  const d = full("craftmark"); d.stages[0].method = "";
  assert.equal(row(d, "cm-hand").status, "unanswered");
});
test("Handloom Mark: power loom conflicts; no manual-loom stage is not met", () => {
  const d = full("handloom");
  assert.equal(row(d, "hm-loom").status, "met");
  d.stages[0].method = "powerloom";
  assert.equal(row(d, "hm-loom").status, "conflict");
  d.stages[0].method = "hand";
  assert.equal(row(d, "hm-loom").status, "notmet");
  d.stages.push(stage({ method: "" })); d.stages[0].method = "manualloom";
  assert.equal(row(d, "hm-loom").status, "unanswered");
});
test("Silk Mark: a blend or no declaration is never met", () => {
  const d = full("silk");
  d.process.fibre = "blend"; assert.equal(row(d, "sm-pure").status, "conflict");
  d.process.fibre = ""; assert.equal(row(d, "sm-pure").status, "unanswered");
});
test("materials and tools must be recorded for every in-scope stage", () => {
  const d = full("craftmark"); d.stages[0].tools = " ";
  assert.equal(row(d, "cm-template").status, "notmet");
});

/* Risk 4: a dossier that looks complete with evidence missing. */
test("no stages at all is incomplete, not vacuously complete", () => {
  const d = full("craftmark"); d.stages = [];
  const e = K.evidence(d, have);
  assert.equal(e.complete, false);
  assert.match(e.problems[0], /No process stages are recorded/);
  assert.equal(row(d, "cm-hand").status, "unanswered");
  assert.equal(row(d, "cm-template").status, "unanswered");
});
test("a stage with no photo, or a photo lost from storage, is named", () => {
  const d = full("craftmark");
  assert.equal(K.evidence(d, have).complete, true);
  assert.match(K.evidence(d, new Set(["p2"])).problems.join(" "), /stage 1 \(Printing\): 1 photo is missing from this browser's storage/);
  d.stages[0].photos = [];
  assert.match(K.evidence(d, have).problems.join(" "), /stage 1 \(Printing\): no photo/);
});
test("uncaptioned photos and a missing product photo are problems", () => {
  const d = full("craftmark"); d.stages[0].photos[0].caption = ""; d.productPhotos = [];
  const p = K.evidence(d, have).problems.join(" ");
  assert.match(p, /1 photo has no caption/);
  assert.match(p, /No photo of the finished product/);
});
test("an empty document list reads as a gap, not 'all ready'", () => {
  const d = K.newDossier("craftmark");
  const docs = K.documents(d);
  assert.equal(docs.empty, true);
  assert.ok(K.review(d, have, TODAY).incomplete.some((t) => /Documents: the list is empty/.test(t)));
});
test("a document typed two ways is refused", () => {
  const d = K.newDossier("silk");
  assert.match(K.docClash(d, "gst  CERTIFICATE."), /Already on the list as “GST certificate”/);
  assert.equal(K.docClash(d, "Bank letter"), "");
  assert.equal(K.docClash(d, " - "), "Type the document's name.");
});

/* Risk 5: wrong renewal dates. */
test("month arithmetic clamps to the end of the month", () => {
  assert.equal(K.addMonths("2024-02-29", 24), "2026-02-28");
  assert.equal(K.addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(K.addMonths("2027-01-31", 13), "2028-02-29");
  assert.equal(K.addMonths("2025-11-15", 2), "2026-01-15");
});
test("calendar-checked dates", () => {
  assert.equal(K.isDate("2026-02-29"), false);
  assert.equal(K.isDate("2028-02-29"), true);
  assert.equal(K.isDate("2026-13-01"), false);
  assert.equal(K.isDate("29/12/2026"), false);
});
test("certificate date wins; expired, due and ok are told apart", () => {
  assert.equal(K.renewalStatus({ validUntil: "2026-12-28", windowDays: "60" }, TODAY).state, "expired");
  const due = K.renewalStatus({ validUntil: "2027-02-27", issued: "2025-01-01", termMonths: "12", windowDays: "60" }, TODAY);
  assert.equal(due.state, "due"); assert.equal(due.daysLeft, 60); assert.match(due.basis, /certificate/);
  assert.equal(K.renewalStatus({ validUntil: "2027-02-28", windowDays: "60" }, TODAY).state, "ok");
  assert.equal(K.renewalStatus({ validUntil: TODAY, windowDays: "0" }, TODAY).state, "due");
  assert.equal(K.renewalText(K.renewalStatus({ validUntil: "2026-12-28", windowDays: "60" }, TODAY)), "EXPIRED 1 day ago");
});
test("a computed date says it is computed; bad input is refused with what was typed", () => {
  const c = K.renewalStatus({ issued: "2025-01-31", termMonths: "24", windowDays: "60" }, TODAY);
  assert.equal(c.until, "2027-01-31"); assert.match(c.basis, /^computed/); assert.equal(c.state, "due");
  assert.match(K.renewalStatus({ issued: "2025-01-31", termMonths: "2 years", windowDays: "60" }, TODAY).reason, /you typed “2 years”/);
  assert.equal(K.renewalStatus({ validUntil: "2024-01-01", issued: "2025-01-01", windowDays: "60" }, TODAY).state, "unknown");
  assert.equal(K.renewalStatus({ validUntil: "2027-06-01", windowDays: "-5" }, TODAY).state, "unknown");
});
test("a renewal dossier needs a licence number, a validity and a change note", () => {
  const d = full("craftmark"); d.kind = "renewal";
  const r = K.review(d, have, TODAY).incomplete.join(" | ");
  assert.match(r, /licence or registration number is blank/);
  assert.match(r, /No validity on record/);
  assert.match(r, /what changed/);
  Object.assign(d.renewal, { licenceNo: "CM-0000", validUntil: "2027-03-01", changes: "no change" });
  assert.deepEqual(K.review(d, have, TODAY).stamps, []);
  const m = K.dossierModel(d, have, TODAY);
  assert.ok(m.sections.some((s) => s.h === "Renewal"));
});

/* Risk 6: data lost or a damaged file opening as empty. */
test("a backup round-trips, and damaged files are refused loudly", () => {
  const d = full("craftmark");
  const photos = { p1: "data:image/jpeg;base64,AAAA", p2: "data:image/jpeg;base64,BBBB" };
  const text = K.makeBackup({ dossiers: [d] }, photos);
  const back = K.parseBackup(text);
  assert.equal(back.ok, true); assert.equal(back.state.dossiers[0].process.name, "Hand block print");
  for (const [bad, why] of [["", /empty/], [text.slice(0, text.length / 2), /not complete JSON/], ['{"a":1}', /not a backup from this kit/],
    [text.replace('"version":1', '"version":2'), /different version/],
    [K.makeBackup({ dossiers: [d] }, { p1: photos.p1 }), /1 photo it refers to is not in it/],
    [K.makeBackup({ dossiers: [Object.assign({}, d, { mark: "fairtrade" })] }, photos), /unknown mark/],
    [K.makeBackup({ dossiers: [d] }, { p1: photos.p1, p2: "javascript:alert(1)" }), /not a readable image/]]) {
    const r = K.parseBackup(bad);
    assert.equal(r.ok, false); assert.match(r.error, why); assert.match(r.error, /Nothing in this browser was changed/);
  }
});
test("today's date is taken from the clock passed in, in local time", () => {
  assert.equal(K.todayISO(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

/* Review fixes (MSME-688 review, 29 Dec 2026). */
test("Handloom Mark: a power loom stage marked outside the process is still a contradiction", () => {
  const d = full("handloom");
  d.stages.push(stage({ name: "Weaving body", method: "powerloom", inScope: false, outWhy: "done by a contractor" }));
  const r = row(d, "hm-loom");
  assert.equal(r.status, "conflict");
  assert.match(r.detail, /stage 2 \(Weaving body\)/);
  assert.ok(K.review(d, have, TODAY).stamps.includes("INCOMPLETE"));
});
test("an expired licence reads as expired even when the reminder window is blank or not a number", () => {
  for (const w of ["", "abc"]) {
    const r = K.renewalStatus({ validUntil: "2026-12-01", windowDays: w }, TODAY);
    assert.equal(r.state, "expired", w); assert.equal(r.daysLeft, -28);
    assert.equal(K.renewalText(r), "EXPIRED 28 days ago");
  }
  assert.equal(K.renewalStatus({ validUntil: "2027-06-01", windowDays: "" }, TODAY).state, "unknown");
});
test("a backup that parses but has the wrong shape is refused, never thrown or accepted", () => {
  const d = full("craftmark");
  const photos = { p1: "data:image/jpeg;base64,AAAA", p2: "data:image/jpeg;base64,BBBB" };
  const breakers = [
    (x) => { x.stages[0] = null; }, (x) => { x.stages[0].photos = "x"; }, (x) => { x.productPhotos = "x"; },
    (x) => { x.applicant.name = null; }, (x) => { x.stages[0].name = 5; }, (x) => { x.custom = {}; },
    (x) => { delete x.process.name; }, (x) => { x.answers["cm-visit"] = { v: "na", why: 5 }; }, (x) => { x.docs.c1 = "yes"; },
    (x) => { x.stages[0].inScope = "no"; }, (x) => { x.renewal.windowDays = 60; }
  ];
  for (const brk of breakers) {
    const x = JSON.parse(JSON.stringify(d)); brk(x);
    const r = K.parseBackup(K.makeBackup({ dossiers: [x] }, photos));
    assert.equal(r.ok, false, brk.toString()); assert.match(r.error, /Nothing in this browser was changed/);
  }
  const twice = K.parseBackup(K.makeBackup({ dossiers: [d, JSON.parse(JSON.stringify(d))] }, photos));
  assert.match(twice.error, /same id as another dossier/);
  assert.equal(K.parseBackup(K.makeBackup({ dossiers: [d, K.newDossier("silk", "renewal")] }, photos)).ok, true);
});
