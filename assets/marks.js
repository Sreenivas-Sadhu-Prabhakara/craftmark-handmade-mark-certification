/* The ONE data file: what this tool knows about each mark, and where it read it.
   Every criterion, document and renewal term carries a source id; every source a URL and the date it was read.
   None of this is the certifying body's own checklist or form: AIACA, the Textiles Committee and SMOI publish
   their full, current criteria only to applicants. That is why the kit makes the operator confirm each
   criterion against the body's current document before a dossier loses its DRAFT stamp.
   To update: change the text here. A changed criterion text un-confirms itself in every saved dossier. */
(function (root) {
  "use strict";

  var SOURCES = {
    "aiaca-page": { title: "AIACA, Craftmark page", url: "https://www.aiacaonline.org/craftmark/", read: "2026-12-29" },
    "aiaca-nl-2025": { title: "AIACA, Craftmark newsletter (June 2025 PDF): members listed by 'Certified Process'", url: "https://www.aiacaonline.org/wp-content/uploads/2025/06/Craftmark.pdf", read: "2026-12-29" },
    "aiaca-nl-2026": { title: "AIACA Newsletter, January to March 2026", url: "https://www.aiacaonline.org/wp-content/uploads/2026/05/AIACA-Newsletter-Jan-Mar-2026.pdf", read: "2026-12-29" },
    "aspen-2013-deck": { title: "Alliance for Artisan Enterprise / west elm, 'The Craftmark model' presentation (2013): seven certification steps", url: "https://www.aspeninstitute.org/wp-content/uploads/2013/07/Final20west20elm20presentation.pdf", read: "2026-12-29", old: true },
    "aspen-2013-notes": { title: "Alliance for Artisan Enterprise, round-table notes with AIACA (June 2013)", url: "https://www.aspeninstitute.org/wp-content/uploads/2013/06/AAE_west20elm20June20RT20Notes.pdf", read: "2026-12-29", old: true },
    "aspen-2013-session": { title: "Alliance for Artisan Enterprise, Craftmark session description (2013)", url: "https://www.aspeninstitute.org/wp-content/uploads/2013/06/Craftmark20Session20Description_0.pdf", read: "2026-12-29", old: true },
    "elp-2026": { title: "Economic Laws Practice, 'New Marking Requirements for Handlooms' (March 2026), summarising the DRAFT Handloom Mark Standards (Labelling and Display) Regulations, 2025", url: "https://elplaw.in/wp-content/uploads/2026/03/ELP-Trade-Update-New-Marking-Requirements-for-Handlooms-Key-Features-and-Implications-for-Stakeholders.pdf", read: "2026-12-29", secondary: true },
    "smoi-membership": { title: "Silk Mark Organisation of India, Membership page", url: "https://silkmarkindia.com/index.php/membership/", read: "2026-12-29" },
    "wiki-silkmark": { title: "Wikipedia, 'Silk Mark'", url: "https://en.wikipedia.org/wiki/Silk_Mark", read: "2026-12-29", secondary: true }
  };

  /* kind "derived": the kit works the status out from the process record and the user cannot overrule it.
     kind "self": the user answers it. */
  var MARKS = {
    craftmark: {
      id: "craftmark", name: "Craftmark", body: "AIACA", bodyLong: "All India Artisans and Craftworkers Welfare Association (AIACA)",
      says: "Craftmark certifies genuine Indian handmade craft. It licenses a named craft process (for example a hand block print or a weave), not a whole business, and each process gets its own licence.",
      saysNot: "It does not grade quality, and AIACA's process-specific standards (which tools each process allows) are not published in a form this tool could read.",
      status: "AIACA's current fee, application form and process standards were not readable on its public pages on 29 Dec 2026 (craftmark.org shows no text without a script). The steps below come partly from 2013 descriptions.",
      steps: ["Application to AIACA", "Site visit: Craftmark photographs and records the process and checks it against its standard", "Assessment and a check on templates recording materials and tools", "Licence number for each approved craft process, certificate, and use of the Craftmark tag", "Renewal audit that repeats every step"],
      stepsSource: "aspen-2013-deck",
      fees: "No Craftmark fee found on a public page. Ask AIACA.",
      applicantTypes: [["business", "Craft-based business"], ["cooperative", "Cooperative"], ["ngo", "NGO"], ["other", "Other (ask AIACA)"]],
      applicantTypesSource: "aspen-2013-session",
      handmade: true, fibre: false,
      criteria: [
        { id: "cm-process", kind: "derived", rule: "process-named", sources: ["aiaca-nl-2025", "aspen-2013-deck"],
          text: "You name the one craft process you want certified. Craftmark licenses each craft process separately." },
        { id: "cm-hand", kind: "derived", rule: "no-power", sources: ["aiaca-page", "aiaca-nl-2026"],
          text: "Every stage of that process, as you have recorded it, is done by hand, with hand tools, or on a hand- or foot-operated loom or device: none on a power loom or power-driven machine. AIACA's own standard for your process decides what is allowed; this tool does not hold it." },
        { id: "cm-template", kind: "derived", rule: "materials-tools", sources: ["aspen-2013-deck"],
          text: "For every stage you have recorded the materials and the tools used (Craftmark's described check records both on templates)." },
        { id: "cm-visit", kind: "self", sources: ["aspen-2013-deck", "aspen-2013-notes"],
          text: "The process can be seen at a site visit: you can say where the artisans do each stage (homes or a workshop) and arrange a visit at which the process is photographed and recorded." },
        { id: "cm-applicant", kind: "self", sources: ["aspen-2013-session", "aiaca-nl-2026"],
          text: "The applicant is a craft-based business, cooperative or NGO, the kinds of organisation AIACA describes licensing." },
        { id: "cm-social", kind: "self", sources: ["aiaca-page"],
          text: "The products are made in a socially responsible manner, as AIACA's page describes Craftmark. Ask AIACA what it checks for this; this tool does not know." }
      ],
      documents: [],
      documentsNote: "This tool holds no document list for Craftmark: none was published where it could be read. Add the documents AIACA asks you for.",
      renewal: { termMonths: null, sources: ["aspen-2013-deck"],
        text: "In 2013 AIACA described each licence as valid for two years, renewed by an audit that repeats every step. Enter the validity printed on your own licence." }
    },

    handloom: {
      id: "handloom", name: "Handloom Mark", body: "Textiles Committee", bodyLong: "Textiles Committee (Ministry of Textiles), through its Regional Offices",
      says: "The Handloom Mark says a fabric or product was woven on a handloom: a manually operated loom where the weaver controls the whole weaving process by hand.",
      saysNot: "It is about the loom, not about every stage: it says nothing on whether spinning, dyeing or finishing were done by hand.",
      status: "The scheme has run since 2006 (voluntary). The Handloom Mark Standards (Labelling and Display) Regulations, 2025 would make it compulsory for anything sold as 'handloom'; in March 2026 they were a DRAFT (proposed entry into force 1 October 2026). This tool found no final gazette notice by 29 Dec 2026: check whether they are in force.",
      steps: ["Application and fee to the Regional Office of the Textiles Committee", "Document scrutiny; defects to be fixed within one month unless extended", "On-site verification: looms, ongoing production, purchase orders, production centres, records, supply chain", "Production capacity estimated from installed looms and cross-checked against records", "Registration letter, agreement on conditions of use, and labels supplied for a fee"],
      stepsSource: "elp-2026",
      fees: "No fee figure found. Ask the Regional Office.",
      applicantTypes: [["weaver", "Individual weaver or master weaver"], ["society", "Weavers' cooperative society, apex society or State handloom corporation"], ["commercial", "Manufacturer-exporter or other entity dealing in handloom products"], ["other", "Other (ask the Regional Office)"]],
      applicantTypesSource: "elp-2026",
      handmade: false, fibre: false,
      criteria: [
        { id: "hm-loom", kind: "derived", rule: "handloom-weaving", sources: ["elp-2026"],
          text: "The fabric is woven on a manually operated loom (pit loom, frame loom or similar) where the weaver controls the entire weaving process by hand; no stage is on a power loom." },
        { id: "hm-applicant", kind: "self", sources: ["elp-2026"],
          text: "The applicant is one the draft regulations cover: an individual or master weaver; a weavers' cooperative, apex society or State handloom corporation; or a manufacturer-exporter or other entity dealing in handloom products." },
        { id: "hm-site", kind: "self", sources: ["elp-2026"],
          text: "At an on-site verification you can show the handloom(s) physically present and production going on." },
        { id: "hm-records", kind: "self", sources: ["elp-2026"],
          text: "You keep records of yarn and raw-material purchases, production and sales, and will keep a record of label use once registered." },
        { id: "hm-capacity", kind: "self", sources: ["elp-2026"],
          text: "You can state your production capacity from your installed looms and work practice; the Regional Office estimates it and cross-checks it against your production records." },
        { id: "hm-trace", kind: "self", sources: ["elp-2026"],
          text: "Each product can be traced through your documents to the weaver or loom it came from." }
      ],
      documents: [],
      documentsNote: "This tool holds no document list for the Handloom Mark: no official list was found. Add the documents your Regional Office asks for.",
      renewal: { termMonths: null, sources: ["elp-2026"],
        text: "The draft regulations, as summarised, prescribe no renewal process; a Regional Office may re-verify a user who has bought no labels for five consecutive years. Enter a validity only if your registration letter states one." }
    },

    silk: {
      id: "silk", name: "Silk Mark", body: "SMOI", bodyLong: "Silk Mark Organisation of India (SMOI), set up by the Central Silk Board",
      says: "The Silk Mark says a textile is made of pure natural silk. Authorised users put the labels only on pure silk products.",
      saysNot: "It is NOT a handmade mark: SMOI's own fee table lists power loom weavers as members. Pair it with Craftmark or the Handloom Mark for a handmade claim.",
      status: "Documents and one-time charges below are from SMOI's Membership page, read 29 Dec 2026. The site's home page carried unrelated injected advertising text that day, so confirm with an SMOI office. No renewal term was found.",
      steps: ["Register online as an Authorised User (AU) with the documents below", "Agreement form printed on stamp paper, signed and uploaded", "Pay the one-time registration charge for your member type", "Raise label requests for your pure silk products"],
      stepsSource: "smoi-membership",
      fees: "One-time registration charges on SMOI's page (29 Dec 2026), each including GST at 18%: corporate member ₹11,800; weaver member ₹1,180; special member (society) ₹7,670. Check current figures with SMOI.",
      applicantTypes: [["corporate", "Corporate member (manufacturer, retailer, exporter, boutique)"], ["weaver", "Weaver member (individual handloom or power loom weaver)"], ["society", "Special member (society)"], ["other", "Other (ask SMOI)"]],
      applicantTypesSource: "smoi-membership",
      handmade: false, fibre: true,
      criteria: [
        { id: "sm-pure", kind: "derived", rule: "silk-pure", sources: ["wiki-silkmark", "smoi-membership"],
          text: "The product is made of pure natural silk, as you declare its fibre. A blend is not pure silk. SMOI can test it." },
        { id: "sm-applicant", kind: "self", sources: ["smoi-membership"],
          text: "The applicant fits one of SMOI's member types: corporate member, weaver member (individual handloom or power loom weaver) or special member (society)." }
      ],
      documents: [
        { id: "sm-id", text: "Aadhaar card or PAN card", sources: ["smoi-membership"] },
        { id: "sm-gst", text: "GST certificate", sources: ["smoi-membership"] },
        { id: "sm-reg", text: "Weaver ID card (weaver), society registration certificate (society) or company registration (corporate), whichever fits you", sources: ["smoi-membership"] },
        { id: "sm-agree", text: "Agreement form printed on stamp paper with your details, signed, ready to upload", sources: ["smoi-membership"] },
        { id: "sm-sign", text: "Digital signature (a signature image to upload)", sources: ["smoi-membership"] }
      ],
      documentsNote: "",
      renewal: { termMonths: null, sources: ["smoi-membership"],
        text: "SMOI's page describes a one-time registration charge; this tool found no renewal term. Enter one only if your certificate or agreement states it." }
    }
  };

  var METHODS = [
    ["", "Choose how this stage is done"],
    ["hand", "By hand"],
    ["handtool", "With hand tools"],
    ["manualloom", "On a manually operated loom (pit, frame or similar)"],
    ["manualdevice", "On another hand- or foot-operated device"],
    ["powerloom", "On a power loom"],
    ["powermachine", "With a power-driven machine"]
  ];

  var FIBRES = [["", "Not stated"], ["pure-silk", "Pure natural silk"], ["blend", "Silk blended with another fibre"], ["other", "Not silk"]];

  var api = { SOURCES: SOURCES, MARKS: MARKS, METHODS: METHODS, FIBRES: FIBRES };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MarkData = api;
})(typeof self !== "undefined" ? self : this);
