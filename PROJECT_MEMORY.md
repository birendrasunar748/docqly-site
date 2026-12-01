# Docqly.com — Project Memory & Execution Standard

## 1. Owner & Communication Rules
- **Owner Communication Language:** Always reply to the site owner in simple, clear **Nepali (नेपाली भाषा)**.
- **Live Website Language:** Keep all live website copy, tool UI labels, SEO guides, meta tags, and JSON-LD schema in crisp, natural, trustworthy **English** (targeting USA, Canada, UK, Australia Tier-1 traffic).
- **Autonomous Execution:** Handle 100% of coding, WebP diagram creation, internal linking, JSON-LD schema, cache-busting, local browser verification (Desktop 1280px + Mobile 375px), and `git push` to `main`.
- **Sprint Cadence:** Execute **one Week Sprint at a time**, push to `main`, report new live URLs in simple Nepali, and wait for the owner to say `"Week 2"` / `"NEXT"`.

## 2. Live Infrastructure & Existing Pages
- **Live URL:** `https://docqly.com` & `https://www.docqly.com` (Cloudflare Pages + auto-deploy from GitHub `main` + Free HTTPS)
- **GitHub Repo:** `https://github.com/birendrasunar748/docqly-site.git`
- **Tech Stack:** Pure Vanilla HTML + CSS + JavaScript (100% client-side, zero server upload)
- **Official Support Email:** `support@docqly.com`
- **Google Search Console:** Verified domain property, `sitemap.xml` submitted, indexed on Google.
- **Core Pages (30-Day Plan Complete = 27 Indexable Pages + 404.html = 28 HTML Files):**
  - Homepage: `/` (`index.html`)
  - Tools (8): `T1` `/ircc-pdf-compressor-4mb/`, `T2` `/nvc-ceac-pdf-fixer-2mb/`, `T3` `/uscis-pdf-prep-tool/`, `T4` `/flatten-pdf-offline/`, `T5` `/merge-pdf-under-4mb/`, `T6` `/visa-passport-photo-maker/`, `T7` `/compress-image-exact-kb/`, `T8` `/remove-pdf-metadata-offline/`
  - Guides Hub: `/guides/`
  - Guides (12): `G1` `/guides/ircc-compress-40mb-to-4mb/`, `G2` `/guides/ircc-file-size-limits-2mb-4mb-5mb/`, `G3` `/guides/nvc-ceac-invalid-image-detected-i864-fix/`, `G4` `/guides/why-government-portals-reject-fillable-pdfs/`, `G5` `/guides/uscis-pdf-upload-requirements-6mb-12mb/`, `G6` `/guides/combine-passport-stamps-bank-statements-under-4mb/`, `G7` `/guides/uscis-unsupported-characters-in-file-name-fix/`, `G8` `/guides/flatten-pdf-vs-print-to-pdf/`, `G9` `/guides/ds-160-canadian-passport-digital-photo-rules/`, `G10` `/guides/best-dpi-scanning-immigration-documents/`, `G11` `/guides/grayscale-vs-color-scan-pdf-size/`, `G12` `/guides/are-free-online-pdf-compressors-safe-for-passports/`
  - Legal/AdSense (5): `/about/`, `/contact/`, `/privacy-policy/`, `/terms/`, `/disclaimer/` + `404.html`, `robots.txt`, `sitemap.xml` (27 URLs), `_headers`, `_redirects`, `manifest.json`, `/favicon.ico` + PNG favicons (48/96/180/192/512) + `og-image.png`

## 3. Non-Negotiable Guardrails
- **Mandatory Live Research-First Rule (Permanent):**
  - NEVER write any guide from memory alone. Before drafting any guide or tool copy, run live web research against **primary official `.gov`, `.ca`, and `.edu` sources** (`uscis.gov`, `uscourts.gov`, `ircc.canada.ca` / `canada.ca`, `travel.state.gov`, `fbi.gov`, university OISS/ISSS OPT guides) AND **real applicant community/forum reports** (`r/USCIS`, `r/f1visa`, `r/NationalVisaCenter`, `r/ImmigrationCanada`, `r/usvisascheduling`, VisaJourney) to extract exact live error messages and real-world edge cases.
  - Link every official claim directly to its verified `.gov` / `.ca` / `.edu` source (`target="_blank" rel="noopener noreferrer"`).
  - Include a dedicated **"Real Applicant Issues & Forum Edge Cases"** section in every new guide.
- **Niche Purity:** 100% focused on Zero-Upload Immigration, Visa & Official Portal Document Preparation (IRCC, NVC/CEAC, USCIS, CM/ECF, DS-160). Never add off-topic tools.
- **Verified Official Limits (Always calibrate 3–5% below hard ceiling):**
  - **Canada IRCC:** 4 MB (`3.85 MB` target) for GCKey/PR/Citizenship/Asylum; 5 MB (`4.80 MB` target) for IRCC Portal; 2 MB (`1.90 MB` target; 3.5 MB total) for Web Form; Digital passport photo `5:7` (`50x70 mm`) **200 KB–5 MB** (strict 200 KB minimum floor!); IRCC PR Portal photo `715x1000` to `2000x2800 px`, `<= 4 MB` (`3.85 MB` target). Official IMM forms (IMM 5257/1294/5709) use Adobe Dynamic XFA — always detect `/XFA` and warn user before flattening/compressing.
  - **NVC / CEAC (`ceac.state.gov`):** 2 MB per document (`1.90 MB` target); flattened sRGB PDF fixes `"Invalid Image Detected"` on Form I-864 & IRS Transcripts; official scanning standard 150 DPI & color for colored civil documents.
  - **USCIS Online:** 6 MB (`5.75 MB` target) for Form I-765 OPT; 12 MB (`11.50 MB` target) for I-130, N-400, I-90, I-539; no encrypted PDFs; filename regex `[A-Za-z0-9 ._-()]`.
  - **US Visa Digital Photo (DS-160 / DS-260):** `<= 240 KB` (`<= 235 KB` safe target) 24-bit sRGB JPEG, square `600x600` to `1200x1200 px`, compression ratio `<= 20:1` (`>= 55 KB` floor at 600x600 px), head 50%–69%, no eyeglasses.
- **UX, E-E-A-T & Header Rules:**
  - Header Navigation Order on EVERY page: Tools first, **`Guides` ALWAYS on the far right (Last Right)**.
  - Simple human English in UI (no `ArrayBuffer`, `Blob`, `pdf.js`, `pdf-lib`, `AcroForm`, `Binary MiB` on buttons/labels).
  - Progressive Disclosure: Show ONLY Normal Settings on load; hide advanced options and technical checks inside collapsed `"Advanced Settings"`.
  - E-E-A-T Standard: Every guide displays Founder Author Byline & Bio Box (`Birendra Sunar`, `/assets/images/birendra-sunar.webp`) linked to `/about/#founder` and `Person` `@id: "https://docqly.com/about/#founder"` in `Article` JSON-LD.
  - Client-Side Safety: Lazy-load `pdf-lib`/`pdf.js` only on tool pages, mobile-safe sampling compression, Never-Bigger-File guard, Adobe XFA detection, 2x Zoom preview, `_headers` `/assets/*` `public, max-age=300, must-revalidate`, and bump `?v=X.Y` on CSS/JS updates.
  - All new HTML pages include `/favicon.ico`, `favicon-48.png`, `favicon-96.png`, `favicon.svg`, `apple-touch-icon.png`, `manifest.json`, `og-image.png` (or guide WebP), single `skip-link`, and strict `H1 -> H2 -> H3` heading hierarchy (use `<p class="dq-launch-title">` / `<p class="dq-cta-title">` inside CTA cards).
- **Mandatory Product-Led SEO Guide Layout (Every Guide):**
  1. `H1` + 1-line subtitle + Founder Author Byline (`birendra-sunar.webp`)
  2. Direct Answer Box (40–60 words)
  3. Primary Launch Tool Card (IMMEDIATELY below Direct Answer, BEFORE TOC)
  4. Jump-to-Section TOC + Editorial Verification Badge (linking verified `.gov`/`.ca`/`.edu` sources)
  5. 1,600–2,100 words of zero-fluff NLP content including **"Real Applicant Issues & Forum Edge Cases"** (short 2–3 line paragraphs, 2–3 mobile-stacked tables, OS-specific iPhone/Android/Mac/Windows steps)
  6. 1–2 original `.webp` diagrams (`<120 KB`, `1200x675`) in `/assets/images/` linked in `Article` JSON-LD
  7. 8 real-world FAQs matching `Article` + `FAQPage` + `BreadcrumbList` JSON-LD
  8. Bottom Launch Tool Card + Founder Author Bio Box + contextual internal links.

## 4. 30-Day Roadmap (100% Complete — AdSense Ready)
- **Week 1 (Complete):** `T5` (`/merge-pdf-under-4mb/`) + `G4` (`/guides/why-government-portals-reject-fillable-pdfs/`) + `G6` (`/guides/combine-passport-stamps-bank-statements-under-4mb/`)
- **Week 2 (Complete):** `T8` (`/remove-pdf-metadata-offline/`) + `G7` (`/guides/uscis-unsupported-characters-in-file-name-fix/`) + `G8` (`/guides/flatten-pdf-vs-print-to-pdf/`)
- **Week 3 (Complete):** `T6` (`/visa-passport-photo-maker/`) + `T7` (`/compress-image-exact-kb/`) + `G9` (`/guides/ds-160-canadian-passport-digital-photo-rules/`)
- **Week 4 (Complete):** `G10` (`/guides/best-dpi-scanning-immigration-documents/`) + `G11` (`/guides/grayscale-vs-color-scan-pdf-size/`) + `G12` (`/guides/are-free-online-pdf-compressors-safe-for-passports/`) + Final 27-Page Audit & AdSense Gate (`v6.7`).
