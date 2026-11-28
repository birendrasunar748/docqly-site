# Docqly.com — Zero-Upload Portal PDF Preparation Suite

Static, 100% client-side PDF toolkit for **Canada IRCC (4 MB / 2 MB / 5 MB)**, **U.S. NVC CEAC (2 MB + Invalid Image Fix)**, **USCIS Online Filing (6 MB / 12 MB + Filename Cleaner)**, and **Offline PDF Flattening**. Hosted on Cloudflare Pages with zero server uploads.

---

## Mandatory Guide Layout Standard (Permanent Rule for All Current & Future Guides)

Every existing guide (`/guides/...`) and every future guide/post (**G4, G6–G12**, etc.) **MUST** follow this exact top-to-bottom conversion layout without exception:

1. **H1 Title + Short 1-Line Subtitle** (`.dq-page-hero` with `<h1>` + `<p class="dq-guide-sub">`)
2. **Direct Answer Box** (`.dq-direct-answer` — immediate fact-first summary)
3. **Primary Launch Tool Card (`.dq-launch-card`) — IMMEDIATELY BELOW Direct Answer and BEFORE Jump to Section!**
   - Must use **simple, high-converting, jargon-free human English** (no `ArrayBuffer`, `Blob`, `pdf.js`, `AcroForm`, `Binary MiB` in CTA copy):
     - **IRCC guides:** `"Fix Your IRCC PDF Under 4 MB Now"` / `"Free & private — files stay on your device, no upload."` / Button: `"Launch IRCC Compressor →"` (`/ircc-pdf-compressor-4mb/`)
     - **NVC CEAC guides:** `"Fix NVC CEAC 2 MB & Invalid Image Error Now"` / `"Flattens & shrinks Form I-864 privately on your device."` / Button: `"Launch NVC CEAC Fixer →"` (`/nvc-ceac-pdf-fixer-2mb/`)
     - **USCIS guides:** `"Check & Shrink Your USCIS PDF Now"` / `"Auto-fixes filenames & compresses under 6 MB / 12 MB privately."` / Button: `"Launch USCIS PDF Tool →"` (`/uscis-pdf-prep-tool/`)
     - **Flatten / General guides:** `"Flatten Your Fillable PDF Offline Now"` / `"Locks form answers permanently on your device — zero upload."` / Button: `"Launch Offline Flattener →"` (`/flatten-pdf-offline/`)
4. **Jump to Section Table of Contents** (`<nav class="dq-toc">`)
5. **Editorial Verification Box** (`.dq-editorial-box` with official `.gov` / `.ca` links & last-updated date)
6. **Deep Problem-Solving Guide (1,600–2,100+ words)**
   - Short scannable 2–3 line paragraphs (zero AI fluff)
   - At least 2 responsive comparison/data tables (`.dq-table.dq-table-responsive`)
   - 1–2 original optimized `.webp` diagrams in `/assets/images/` (`1200×675`, 40–120 KB)
   - 1 mid-article `.dq-cta-banner` (`"Open Free Tool →"`)
7. **FAQs Section** (`.dq-faq-list` matching `FAQPage` JSON-LD)
8. **Bottom Launch Tool Card (`.dq-launch-card.dq-launch-card-bottom`) — IMMEDIATELY AFTER FAQs**
9. **Related Live Tools & Official Portal Guides** (`.dq-related-grid`)

### Guides Hub (`/guides/index.html`) Rule
- Always keep the **Quick Tool Launch Strip** (`.dq-quick-launch-strip`) right inside the top hero above the diagnostic table so visitors can jump directly to any of the 4 live tools in one tap.

---

## Global Site Standards

- **Uniform 6-Item Header Navigation (All Pages):** `IRCC 4MB` | `NVC 2MB` | `USCIS` | `Flatten` | `Merge 4MB` | `Guides` (`Guides` always LAST RIGHT).
- **Zero-Upload Privacy:** All PDF processing runs strictly on-device in browser memory.
- **Cache-Busting:** Bump `?v=X.Y` on all `/assets/css/*` and `/assets/js/*` references across every HTML page whenever CSS or JS changes (`v6.0` active). `_headers` serves `/assets/*` with `Cache-Control: public, max-age=300, must-revalidate`.
