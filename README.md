# Docqly — Free Offline PDF & Visa Photo Toolkit (Zero Upload)

**Live Website:** [https://docqly.com](https://docqly.com/)

**Docqly** is a 100% browser-based, zero-upload document preparation toolkit built for **Canada IRCC**, **U.S. NVC CEAC**, **USCIS Online Filing**, and **U.S. Visa / Green Card (DS-160 & EDV Lottery)** submissions. Every PDF and portrait photo is processed strictly in local browser memory — **0 bytes uploaded**, **no signup**, and **Airplane Mode safe**.

---

## Live Client-Side Tools (11 Zero-Upload Utilities)

| Tool | Live URL | Key Capabilities |
| :--- | :--- | :--- |
| **T1 — IRCC & Exact-KB PDF Compressor** | [docqly.com/ircc-pdf-compressor-4mb/](https://docqly.com/ircc-pdf-compressor-4mb/) | Safe 4 MB (3.85 MB), 2000 KB (2 MB), 400 KB, 300 KB, 200 KB, and 100 KB presets + selectable `100 DPI / 150 DPI` mode + Adobe XFA guard |
| **T2 — NVC CEAC 2 MB & Image Fixer** | [docqly.com/nvc-ceac-pdf-fixer-2mb/](https://docqly.com/nvc-ceac-pdf-fixer-2mb/) | Fixes CEAC *"Invalid Image Detected"* on Form I-864 & civil scans, targets safe `< 1.90 MB` sRGB PDF |
| **T3 — USCIS PDF Prep Tool** | [docqly.com/uscis-pdf-prep-tool/](https://docqly.com/uscis-pdf-prep-tool/) | Safe 6 MB (OPT) & 12 MB targets, encryption check, and USCIS `[A-Za-z0-9 ._-()]` filename sanitizer |
| **T4 — Offline PDF Flattener (Single & Batch)** | [docqly.com/flatten-pdf-offline/](https://docqly.com/flatten-pdf-offline/) | Lock fillable PDFs & batch flatten multiple forms offline without Adobe Acrobat Pro + PDF XFA detector |
| **T5 — Merge PDFs & Photos Under 4 MB** | [docqly.com/merge-pdf-under-4mb/](https://docqly.com/merge-pdf-under-4mb/) | Combine passport stamps, JPG/PNG scans, and bank statements into one compressed PDF under 4 MB / 2 MB / 6 MB |
| **T6 — Visa & Passport Photo Maker** | [docqly.com/visa-passport-photo-maker/](https://docqly.com/visa-passport-photo-maker/) | US Visa DS-160 & US Green Card / EDV Lottery (`600×600 px, ≤ 240 KB`), Canada Passport (`5:7, 200 KB–5 MB`), IRCC PR Portal |
| **T7 — Exact-KB Image Compressor** | [docqly.com/compress-image-exact-kb/](https://docqly.com/compress-image-exact-kb/) | Hit exact `20 KB`, `50 KB`, `100 KB`, `200 KB`, or `240 KB` image caps offline |
| **T8 — Offline PDF Metadata Remover** | [docqly.com/remove-pdf-metadata-offline/](https://docqly.com/remove-pdf-metadata-offline/) | Strip hidden author tags, software info, and XMP metadata privately on-device |
| **T9 — One & Same Person Affidavit Generator** | [docqly.com/one-and-same-person-affidavit-generator/](https://docqly.com/one-and-same-person-affidavit-generator/) | Format & download multi-page Name Discrepancy Affidavit PDFs for USCIS (`28 U.S.C. § 1746`), Canada IRCC, India, and Philippines |
| **T10 — Immigration Letter of Explanation (LOE) Generator** | [docqly.com/letter-of-explanation-generator/](https://docqly.com/letter-of-explanation-generator/) | Draft formal IRCC, USCIS, UKVI, and Australia ImmiAccount LOE PDFs with 7 scenario templates & dynamic Supporting Exhibits table |
| **T11 — Visa Invitation & Sponsorship Letter Generator** | [docqly.com/visa-invitation-letter-generator/](https://docqly.com/visa-invitation-letter-generator/) | Generate Canada Visitor & Super Visa (LICO table), UK, Schengen, US B1/B2, and Australia Subclass 600 invitation PDFs offline |

---

## Verified Immigration Portal Guides (12 Guides)

Browse all guides at [https://docqly.com/guides/](https://docqly.com/guides/):

- [Compress a 40 MB Scanned PDF Under 4 MB for IRCC](https://docqly.com/guides/ircc-compress-40mb-to-4mb/)
- [IRCC File Size Limits: 2 MB vs 4 MB vs 5 MB Rules](https://docqly.com/guides/ircc-file-size-limits-2mb-4mb-5mb/)
- [Fix NVC CEAC "Invalid Image Detected" on Form I-864](https://docqly.com/guides/nvc-ceac-invalid-image-detected-i864-fix/)
- [Why Government Portals Reject Fillable PDFs](https://docqly.com/guides/why-government-portals-reject-fillable-pdfs/)
- [USCIS Online Filing PDF Rules: 6 MB vs 12 MB & Filenames](https://docqly.com/guides/uscis-pdf-upload-requirements-6mb-12mb/)
- [Combine Passport Stamps & Bank Statements Under 4 MB](https://docqly.com/guides/combine-passport-stamps-bank-statements-under-4mb/)
- [Fix USCIS "Unsupported Characters in File Name" Error](https://docqly.com/guides/uscis-unsupported-characters-in-file-name-fix/)
- [Flatten PDF vs. Print to PDF for Government Portals](https://docqly.com/guides/flatten-pdf-vs-print-to-pdf/)
- [US DS-160 & Canadian Passport Digital Photo Rules](https://docqly.com/guides/ds-160-canadian-passport-digital-photo-rules/)
- [Best DPI for Scanning Immigration Documents](https://docqly.com/guides/best-dpi-scanning-immigration-documents/)
- [Grayscale vs. Color Scan PDF File Size Guide](https://docqly.com/guides/grayscale-vs-color-scan-pdf-size/)
- [Are Free Online PDF Compressors Safe for Passports?](https://docqly.com/guides/are-free-online-pdf-compressors-safe-for-passports/)

---

## Architecture & Privacy Principles

- **Pure Vanilla Stack:** Static HTML + CSS + JavaScript deployed on Cloudflare Pages (`v6.8`).
- **Zero-Upload Guarantee:** All PDF rendering, flattening, merging, metadata scrubbing, and canvas photo cropping run strictly inside local browser memory.
- **No Tracking of Documents:** Files never leave the user's device; tools continue working offline in Airplane Mode once loaded.
- **Project Standards:** See `PROJECT_MEMORY.md` for repository execution rules, official portal limit calibrations, and editorial E-E-A-T standards.
