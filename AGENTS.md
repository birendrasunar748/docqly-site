# AGENTS.md — Docqly.com AI Agent Instructions

Read [`PROJECT_MEMORY.md`](./PROJECT_MEMORY.md) first for the full page inventory, verified official portal limits, and editorial blueprint.

## 1. Communication & Language Rules
- **Owner replies:** Always communicate with the site owner in simple, clear **Nepali (नेपाली भाषा)**.
- **Website content:** Keep all live HTML copy, tool labels, SEO guides, meta tags, and JSON-LD schema in crisp, natural **English**.

## 2. Architecture & Non-Negotiable Guardrails
- **Tech Stack:** Pure Vanilla HTML + CSS + JavaScript deployed automatically from `main` to **Cloudflare Pages** (`https://docqly.com/`). **NEVER** convert to Next.js, React, or a bundler framework.
- **Zero Server Uploads (100% Client-Side):** Every PDF and digital photo utility must run strictly in local browser memory (`pdf.js`, `pdf-lib`, HTML5 Canvas) with `0 bytes` uploaded and full Airplane Mode compatibility.
- **Zero Breaking Changes:** Never alter existing live URLs, existing JS IDs (`dq-*`), `data-preset` / `data-tool` attributes, or CSS hook classes used by scripts.
- **Header Rule:** Tools appear first in `<nav class="dq-nav">`, and **`Guides` (`/guides/`) MUST ALWAYS be the far-right (last) link** on every HTML page.
- **Cache Busting:** Whenever editing `/assets/css/*` or `/assets/js/*`, bump the `?v=X.Y` query string across **all** HTML pages (currently `?v=6.7`).
- **Privacy:** Keep `.agents/` listed in `.gitignore` and never commit private local skills or scratch scripts.

## 3. Repository Structure (27 Indexable Pages + `404.html` = 28 HTML Files)
- **Homepage:** `/index.html` (4-tab live PDF tool + balanced 2x4 8-tool directory + 12 guides)
- **8 Offline Tools:**
  - `T1`: `/ircc-pdf-compressor-4mb/` (`pdf-engine.js`)
  - `T2`: `/nvc-ceac-pdf-fixer-2mb/` (`pdf-engine.js`)
  - `T3`: `/uscis-pdf-prep-tool/` (`pdf-engine.js`)
  - `T4`: `/flatten-pdf-offline/` (`pdf-engine.js`)
  - `T5`: `/merge-pdf-under-4mb/` (`merge-engine.js`)
  - `T6`: `/visa-passport-photo-maker/` (`photo-engine.js`)
  - `T7`: `/compress-image-exact-kb/` (`image-kb-engine.js`)
  - `T8`: `/remove-pdf-metadata-offline/` (`metadata-engine.js`)
- **Guides Hub + 12 Deep Guides:** `/guides/` + `G1`–`G12` (each 1,600+ words, 8 FAQs matching `FAQPage` JSON-LD, original WebP diagram `< 120 KB`, Founder E-E-A-T byline & bio).
- **5 Legal / AdSense Pages:** `/about/`, `/contact/`, `/privacy-policy/`, `/terms/`, `/disclaimer/` (all linked in every footer).
- **Shared Assets:** `/assets/css/style.css`, `/assets/css/tool.css`, `/assets/js/site.js`, plus tool engines above.

## 4. Content & SEO Rules (Mandatory Before Writing Any Guide)
1. **Live Research First:** Never write portal rules from memory alone. Research official `.gov`, `.ca`, `.edu` sources (`uscis.gov`, `travel.state.gov`, `canada.ca`, `ircc.canada.ca`, `uscourts.gov`, `fbi.gov`) AND real Reddit/VisaJourney applicant reports first. Link every official claim (`target="_blank" rel="noopener noreferrer"`) and include a **"Real Applicant Issues & Forum Edge Cases"** section.
2. **Product-Led Layout:** `H1` + subtitle + Founder Byline (`Birendra Sunar`, `/assets/images/birendra-sunar.webp`) -> Direct Answer -> Launch Tool Card (with `<p class="dq-launch-title">`, never `H2/H3`) -> Jump-to-Section TOC -> Editorial Verification Badge -> WebP Diagram (`1200x675`, `< 120 KB`) -> 1,600+ word NLP body -> 8 FAQs -> Bottom Launch Card -> Founder Bio Box -> Related Tools/Guides.
3. **Structured Data:** Keep valid `BreadcrumbList`, `Article` (with `Person` `@id: "https://docqly.com/about/#founder"`), and `FAQPage` / `WebApplication` JSON-LD.

## 5. Verification Checklist Before Pushing to `main`
- Run `node --check assets/js/*.js` (0 JS syntax errors).
- Validate JSON-LD, balanced `<div>`, zero broken internal links, single `skip-link`, strict `H1 -> H2 -> H3` hierarchy, and `sitemap.xml` parity across all HTML files.
- Verify `1280px` desktop (1-line header, 0 overflow) and `375px` mobile (0 overflow, `48px+` touch targets) with zero console errors.
- Confirm `.agents/` is not staged (`git status`), then commit and push to `origin main`.
