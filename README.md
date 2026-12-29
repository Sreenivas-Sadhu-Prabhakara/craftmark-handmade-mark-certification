# Craftmark & handmade-mark certification kit

A free, offline application kit for craft enterprises that want a recognised "genuinely handmade" or
genuineness mark in India: **Craftmark** (AIACA), and the **Handloom Mark** or **Silk Mark** where they fit.
Part of **Open MSME**, open-source tools for micro and small businesses in India and the Philippines.

It is a single static page. Everything you type and every photo stays in your browser; nothing is sent anywhere.

## What it does

1. **Genuineness self-assessment.** For the mark you pick, it lists the criteria the certifying body has
   described in public, each with the page it was read on and the date. Some criteria are worked out from
   your own process record and cannot be ticked by hand: a stage recorded on a power loom contradicts a
   Handloom Mark claim, a power-driven stage contradicts a Craftmark claim, a declared silk blend contradicts
   a Silk Mark claim. You can add the process-specific criteria the body gives you.
2. **Process documentation and stage photos.** A guided record of every stage from raw material to finished
   product: how it is done (by hand, hand tool, manual loom, power loom...), what is done, tools, materials,
   who does it, where, and captioned photos. A stage done elsewhere or by machine can be marked outside the
   process to be certified, with its reason; it still appears in the dossier.
3. **Print-ready application and renewal dossier.** One page you print or save as PDF, with the applicant,
   the process, the criterion-by-criterion self-assessment with sources, every stage with its photos,
   the documents checklist, renewal details and the open items. "Start renewal from this" copies an
   application into a renewal dossier and clears the old confirmations.

The dossier is stamped **DRAFT** until every criterion is ticked as confirmed against the body's current
document and that document is named, and **INCOMPLETE** while any criterion is unmet, contradicted or
unanswered, any stage lacks a description or a captioned photo, any document is not ready, or (renewal)
the licence number, validity or change note is missing.

## Who it's for

Craft enterprises, producer groups, cooperatives and NGOs preparing a first application or a renewal for
Craftmark, the Handloom Mark or the Silk Mark, and the facilitators who help them.

## The rules it implements

The bodies do not publish their full current criteria, forms or fees where they could be read. What the tool
holds is listed here; everything else is a criterion or document you add yourself. All sources read on
**29 December 2026**. All of it lives in one file, `assets/marks.js`.

| Mark | What the tool uses | Source |
|---|---|---|
| Craftmark | Certifies genuine Indian handmade craft products, "produced in a socially responsible manner"; develops minimum standards for labelling a product as handicraft | [AIACA, Craftmark page](https://www.aiacaonline.org/craftmark/) |
| Craftmark | Certification is per named craft process ("Certified Process: Hand Crochet", "Ajrakh Hand Block Print") | [AIACA Craftmark newsletter, June 2025](https://www.aiacaonline.org/wp-content/uploads/2025/06/Craftmark.pdf) |
| Craftmark | "Process-specific standards" for labelling a product as handmade; licenses the seal to craft-based organisations | [AIACA Newsletter Jan–Mar 2026](https://www.aiacaonline.org/wp-content/uploads/2026/05/AIACA-Newsletter-Jan-Mar-2026.pdf) |
| Craftmark | Seven steps (application, site visit with photos, assessment, template check of materials and tools, licence number per process valid two years, certificate, renewal audit repeating all steps). **A 2013 description: may be out of date** | [Alliance for Artisan Enterprise, Craftmark model presentation (2013)](https://www.aspeninstitute.org/wp-content/uploads/2013/07/Final20west20elm20presentation.pdf) and [round-table notes (2013)](https://www.aspeninstitute.org/wp-content/uploads/2013/06/AAE_west20elm20June20RT20Notes.pdf) |
| Craftmark | Licensees: craft-based businesses, cooperatives and NGOs (2013) | [Craftmark session description (2013)](https://www.aspeninstitute.org/wp-content/uploads/2013/06/Craftmark20Session20Description_0.pdf) |
| Handloom Mark | Handloom = woven on a manually operated loom where the weaver manually controls the entire weaving process; applicant categories; registration at a Regional Office of the Textiles Committee with document scrutiny, on-site verification, capacity estimate, registration letter and agreement; records to keep; no renewal process prescribed; re-verification after five years without label purchases. **From a law-firm summary of the DRAFT Handloom Mark Standards (Labelling and Display) Regulations, 2025** (proposed entry into force 1 October 2026); no final gazette notice found | [Economic Laws Practice update, March 2026](https://elplaw.in/wp-content/uploads/2026/03/ELP-Trade-Update-New-Marking-Requirements-for-Handlooms-Key-Features-and-Implications-for-Stakeholders.pdf) |
| Silk Mark | Certifies the textile is pure natural silk | [Wikipedia, Silk Mark](https://en.wikipedia.org/wiki/Silk_Mark) (secondary) |
| Silk Mark | Authorised User documents (Aadhaar/PAN, GST certificate, weaver ID / society or company registration, stamp-paper agreement, digital signature); member types; one-time registration charges (shown as text only, not calculated) | [SMOI Membership page](https://silkmarkindia.com/index.php/membership/) |

Not found, so not in the tool: any Craftmark fee or document list, any Handloom Mark fee or official document
list, any Silk Mark renewal term. **No renewal term is assumed for any mark**: the validity comes from your
own certificate. On 29 December 2026 craftmark.org showed no text without a script, and the Silk Mark home
page carried unrelated injected advertising text; treat the SMOI figures as something to confirm.

## Install and run

No build step, no dependencies, no network calls.

```sh
python3 -m http.server 8137
```

Then open <http://localhost:8137/>. Tests (Node 18 or later): `node --test`.

## Your data

Dossiers are kept in this browser's `localStorage` and photos in its IndexedDB, on this device only. Anyone who
can use this browser profile on this computer can read them; nothing syncs to another device or browser.
Clearing the browser's site data deletes them: use **Save backup file** (one JSON file with every dossier and
photo; the file name holds only the date). A damaged, cut-off or foreign backup is refused and nothing is
changed. Photos are downscaled to 1600 px JPEG when added.

## Scope and accuracy

- It is a preparation kit. It does not decide, predict or certify anything; only AIACA, the Textiles Committee
  or SMOI decides. "Prepared" means only that the kit finds nothing missing among the criteria it holds.
- The dossier is **this kit's own working layout, not the application form** of any body. Copy what the body
  asks for into its own form. The layout is defined in one function, `dossierModel` in `assets/kit.js`.
- It holds none of AIACA's process-specific standards (which tools each craft process allows). A "Met" on the
  hand-process criterion only means your record shows no power-driven stage.
- It does not check that photos are genuine, current or of the stage they are captioned as. "Date taken" is
  what you state; "added" is when the photo entered the kit.
- It does not calculate fees or file anything, and it does not send messages.
- The Handloom Mark rules come from a summary of draft regulations; check whether they are in force.
