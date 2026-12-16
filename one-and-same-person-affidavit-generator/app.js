/* ==========================================================================
   Docqly.com — One and the Same Person Affidavit Generator (app.js)
   100% Client-Side, Zero-Upload Legal Document Formatter & jsPDF Engine
   ========================================================================== */

(function () {
  'use strict';

  // --- Configuration & Presets ---
  const JURISDICTIONS = {
    uscis: {
      id: 'uscis',
      label: 'USCIS / US Immigration (28 U.S.C. § 1746 + Optional Notary Jurat)',
      defaultPageSize: 'letter',
      showParentProminent: false,
      headerLines: [],
      headerCentered: true,
      title: 'AFFIDAVIT OF ONE AND THE SAME PERSON',
      subtitle: 'Sworn Statement & Unsworn Declaration Pursuant to 28 U.S.C. § 1746',
      signerRole: 'Affiant / Declarant',
      notaryTitle: 'NOTARY PUBLIC ACKNOWLEDGMENT / JURAT (OPTIONAL)',
      notaryLead: 'Subscribed and sworn to (or affirmed) before me on this _____ day of __________________, 20____, by the above-named Affiant, who proved to me on the basis of satisfactory evidence to be the person who appeared before me.',
      notaryOfficer: 'Notary Public Signature & Printed Name',
      notaryExtra: 'State / County: _________________________    My Commission Expires: _______________'
    },
    canada: {
      id: 'canada',
      label: 'Canada IRCC (Statutory Declaration / Immigration Explanation)',
      defaultPageSize: 'letter',
      showParentProminent: false,
      headerLines: ['IN THE MATTER OF AN APPLICATION TO IMMIGRATION, REFUGEES AND CITIZENSHIP CANADA (IRCC)'],
      headerCentered: true,
      title: 'AFFIDAVIT OF ONE AND THE SAME PERSON',
      subtitle: 'Statutory Declaration & Letter of Explanation of Name Discrepancy',
      signerRole: 'Declarant',
      notaryTitle: 'COMMISSIONER OF OATHS / NOTARY PUBLIC JURAT',
      notaryLead: 'SOLEMNLY DECLARED before me at the City of _________________________, in the Province/State of _________________________, this _____ day of __________________, 20____.',
      notaryOfficer: 'Commissioner for Taking Affidavits / Notary Public',
      notaryExtra: 'Printed Name & Registration / Commission No.: ____________________________________'
    },
    india: {
      id: 'india',
      label: 'India (Passport / Visa / Bank Affidavit with Deponent & Verification)',
      defaultPageSize: 'a4',
      showParentProminent: true,
      headerLines: ['BEFORE THE EXECUTIVE MAGISTRATE / NOTARY PUBLIC'],
      headerCentered: true,
      title: 'AFFIDAVIT OF ONE AND THE SAME PERSON',
      subtitle: 'Solemn Affirmation Regarding Name Variation Across Official Records',
      signerRole: 'Deponent',
      notaryTitle: 'ATTESTATION BY NOTARY PUBLIC / EXECUTIVE MAGISTRATE',
      notaryLead: 'Solemnly affirmed, signed, and verified before me by the above-named Deponent, who has been identified to my satisfaction, on this _____ day of __________________, 20____.',
      notaryOfficer: 'Notary Public / Executive Magistrate Signature',
      notaryExtra: 'Reg. No.: _______________________    Place: _______________________'
    },
    philippines: {
      id: 'philippines',
      label: 'Philippines (Affidavit of Discrepancy - DFA / SSS / Pag-IBIG)',
      defaultPageSize: 'a4',
      showParentProminent: true,
      headerLines: ['REPUBLIC OF THE PHILIPPINES )', 'CITY / MUNICIPALITY OF ______________________ ) S.S.'],
      headerCentered: false,
      title: 'AFFIDAVIT OF ONE AND THE SAME PERSON',
      subtitle: 'Joint Affidavit of Discrepancy for Official Records (DFA / SSS / Pag-IBIG / PSA)',
      signerRole: 'Affiant',
      notaryTitle: 'JURAT (NOTARIAL ACKNOWLEDGMENT)',
      notaryLead: 'SUBSCRIBED AND SWORN to before me this _____ day of __________________, 20____, in the City/Municipality of _________________________, Philippines, Affiant exhibiting to me his/her valid government-issued identification card.',
      notaryOfficer: 'Notary Public',
      notaryExtra: 'Doc. No. _____; Page No. _____; Book No. _____; Series of 20____.'
    }
  };

  const REASON_TEMPLATES = {
    'middle-initial': 'My middle name was abbreviated to an initial on certain older civil or academic records, whereas my current legal passport displays my full given, middle, and family names.',
    'omission': 'My middle name or secondary surname was omitted due to standard institutional formatting conventions at the time those earlier records were issued.',
    'clerical-spelling': 'A minor spelling variation or typographical error occurred during original registration or transcription of my earlier official record.',
    'marriage': 'My surname changed following my legal marriage, resulting in my maiden name appearing on earlier civil and educational records and my married name appearing on current identification.',
    'reversed-order': 'The order of my given name and surname was recorded in reverse sequence due to differing naming conventions between issuing authorities.',
    'custom': ''
  };

  // --- Application State ---
  const state = {
    jurisdiction: 'uscis',
    pageSize: 'letter',
    primaryName: '',
    relationType: 'S/o',
    parentName: '',
    dob: '',
    nationality: '',
    street: '',
    city: '',
    region: '',
    postal: '',
    country: '',
    purposePreset: 'USCIS Immigration Application',
    purposeCustom: '',
    reasonPreset: 'middle-initial',
    reasonText: REASON_TEMPLATES['middle-initial'],
    includeNotary: true,
    execDate: getTodayISO(),
    execPlace: '',
    documents: [
      { docType: 'Passport', docNumber: '', authority: '', recordedName: '' },
      { docType: 'Birth Certificate', docNumber: '', authority: '', recordedName: '' }
    ]
  };

  // --- DOM Cache ---
  const els = {};

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatReadableDate(isoStr) {
    if (!isoStr) return '[Execution Date]';
    const parts = isoStr.split('-');
    if (parts.length !== 3) return isoStr;
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const year = parseInt(parts[0], 10);
    const monthIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (isNaN(year) || monthIdx < 0 || monthIdx > 11 || isNaN(day)) return isoStr;
    return `${months[monthIdx]} ${day}, ${year}`;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatAddress() {
    const parts = [state.street, state.city, state.region, state.postal, state.country]
      .map(s => (s || '').trim())
      .filter(Boolean);
    return parts.join(', ');
  }

  function getPurposeText() {
    if (state.purposePreset === 'Other') {
      return (state.purposeCustom || '').trim() || '[Purpose of Affidavit]';
    }
    return state.purposePreset;
  }

  function getDistinctNames() {
    const names = [];
    const seen = new Set();
    const primary = state.primaryName.trim();
    if (primary) {
      names.push(primary);
      seen.add(primary.toLowerCase());
    }
    state.documents.forEach(row => {
      const n = (row.recordedName || '').trim();
      if (n && !seen.has(n.toLowerCase())) {
        names.push(n);
        seen.add(n.toLowerCase());
      }
    });
    return names;
  }

  function formatNameList(names) {
    if (names.length === 0) return '"[Primary Legal Name]" and "[Alternate Name Variation]"';
    if (names.length === 1) return `"${names[0]}" and "[Alternate Name Variation]"`;
    if (names.length === 2) return `"${names[0]}" and "${names[1]}"`;
    const quoted = names.map(n => `"${n}"`);
    return `${quoted.slice(0, -1).join(', ')}, and ${quoted[quoted.length - 1]}`;
  }

  // --- Structured Document Model (Shared by Preview, Plain Text & jsPDF) ---
  function buildAffidavitModel() {
    const jur = JURISDICTIONS[state.jurisdiction] || JURISDICTIONS.uscis;
    const name = state.primaryName.trim() || '[Full Current Legal Name]';
    const parent = state.parentName.trim();
    const dob = state.dob ? formatReadableDate(state.dob) : '[Date of Birth]';
    const nationality = state.nationality.trim() || '[Nationality / Citizenship]';
    const address = formatAddress() || '[Full Current Residential Address]';
    const purpose = getPurposeText();
    const reason = (state.reasonText || '').trim() || '[State clear reason for name discrepancy across documents]';
    const execDate = formatReadableDate(state.execDate);
    const execPlace = state.execPlace.trim() || '[City, State/Country]';
    const distinctNames = getDistinctNames();
    const formattedNames = formatNameList(distinctNames);

    const parentClause = parent
      ? `, ${state.relationType} ${parent}`
      : (jur.showParentProminent ? `, ${state.relationType} [Father's / Mother's / Spouse's Name]` : '');

    // Jurisdiction-specific opening line
    let intro = '';
    if (state.jurisdiction === 'uscis') {
      intro = `I, ${name}${parentClause}, born on ${dob}, a citizen/national of ${nationality}, currently residing at ${address}, being of legal age and competent to testify, hereby declare and affirm as follows:`;
    } else if (state.jurisdiction === 'canada') {
      intro = `I, ${name}${parentClause}, born on ${dob}, citizen of ${nationality}, of the address ${address}, DO SOLEMNLY DECLARE AND STATE as follows:`;
    } else if (state.jurisdiction === 'india') {
      intro = `I, ${name}${parentClause}, born on ${dob}, a citizen of ${nationality}, presently residing at ${address}, do hereby solemnly affirm and declare on oath as under:`;
    } else {
      intro = `I, ${name}${parentClause}, of legal age, citizen of ${nationality}, born on ${dob}, and currently residing at ${address}, after having been duly sworn to in accordance with law, do hereby depose and state:`;
    }

    // Numbered legal paragraphs
    const paragraphs = [
      `That my current and true legal name is ${name}, as recorded on my primary identification document, and I am making this affidavit in connection with my ${purpose}.`,
      `That due to historical formatting or record-keeping differences across issuing institutions, my name appears with variations—specifically as ${formattedNames}—on the official documents listed in the comparison table below:`,
      // Table sits right after paragraph 2
      `That the discrepancy among the names listed above occurred because: ${reason}`,
      `That the names ${formattedNames}, appearing on the respective documents referenced above, all refer to and identify one and the same individual—namely, myself, ${name}, born on ${dob}.`,
      `That I am executing this Affidavit of One and the Same Person in good faith to attest to the truth of the foregoing facts for the purpose of ${purpose}, and not to defraud, mislead, or evade any legal obligation.`
    ];

    // Jurisdiction-specific closing / verification clause
    let closingClause = '';
    let verificationTitle = '';
    let verificationBody = '';

    if (state.jurisdiction === 'uscis') {
      closingClause = `I declare (or certify, verify, or state) under penalty of perjury under the laws of the United States of America that the foregoing is true and correct, pursuant to 28 U.S.C. § 1746. Executed on ${execDate} at ${execPlace}.`;
    } else if (state.jurisdiction === 'canada') {
      closingClause = `AND I MAKE THIS SOLEMN DECLARATION conscientiously believing it to be true, and knowing that it is of the same force and effect as if made under oath and by virtue of the Canada Evidence Act. Declared at ${execPlace} on ${execDate}.`;
    } else if (state.jurisdiction === 'india') {
      closingClause = `I hereby state that whatever is stated hereinabove is true and correct to the best of my knowledge, information, and belief, and nothing material has been concealed therefrom.`;
      verificationTitle = 'VERIFICATION';
      verificationBody = `Verified at ${execPlace} on this ${execDate} that the contents of paragraphs 1 to 5 of the above affidavit are true and correct to the best of my knowledge and belief, and no part of it is false and nothing material has been concealed therein.`;
    } else {
      closingClause = `IN WITNESS WHEREOF, I have hereunto affixed my signature this ${execDate} at ${execPlace}.`;
    }

    const headerLines = jur.headerLines.map(line =>
      line.replace('______________________', (state.execPlace.trim() || state.city.trim() || '______________________').toUpperCase())
    );

    const rows = state.documents.map((doc, idx) => ({
      docType: (doc.docType || '').trim() || `[Document ${idx + 1}]`,
      docNumber: (doc.docNumber || '').trim() || 'N/A',
      authority: (doc.authority || '').trim() || '[Issuing Authority]',
      recordedName: (doc.recordedName || '').trim() || '[Name on Document]'
    }));

    return {
      jur,
      headerLines,
      name,
      execDate,
      execPlace,
      intro,
      paragraphs,
      rows,
      closingClause,
      verificationTitle,
      verificationBody,
      includeNotary: state.includeNotary
    };
  }

  // --- Render Dynamic Document Rows in Left Form ---
  function renderDocumentInputs() {
    const container = els.docList;
    container.innerHTML = '';
    const disableRemove = state.documents.length <= 2;

    state.documents.forEach((doc, idx) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'aff-doc-row';
      rowEl.dataset.index = String(idx);

      rowEl.innerHTML = `
        <div class="aff-doc-row-head">
          <span class="aff-doc-row-label">Document #${idx + 1}</span>
          <button type="button" class="aff-remove-doc-btn" data-remove-idx="${idx}" ${disableRemove ? 'disabled aria-disabled="true"' : ''} title="${disableRemove ? 'At least 2 documents are required for comparison' : 'Remove document row'}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
            Remove
          </button>
        </div>
        <div class="aff-grid-2">
          <div class="aff-field">
            <label class="aff-field-label" for="doc-type-${idx}">Document Type</label>
            <input id="doc-type-${idx}" class="aff-input" type="text" data-doc-field="docType" data-idx="${idx}" placeholder="e.g., Passport, Birth Certificate" value="${escapeHtml(doc.docType)}">
          </div>
          <div class="aff-field">
            <label class="aff-field-label" for="doc-num-${idx}">Document / ID Number</label>
            <input id="doc-num-${idx}" class="aff-input" type="text" data-doc-field="docNumber" data-idx="${idx}" placeholder="e.g., Z4829104" value="${escapeHtml(doc.docNumber)}">
          </div>
        </div>
        <div class="aff-grid-2">
          <div class="aff-field">
            <label class="aff-field-label" for="doc-auth-${idx}">Issuing Country / Authority</label>
            <input id="doc-auth-${idx}" class="aff-input" type="text" data-doc-field="authority" data-idx="${idx}" placeholder="e.g., Government of India" value="${escapeHtml(doc.authority)}">
          </div>
          <div class="aff-field">
            <label class="aff-field-label" for="doc-name-${idx}">Name Recorded on Document</label>
            <input id="doc-name-${idx}" class="aff-input" type="text" data-doc-field="recordedName" data-idx="${idx}" placeholder="Exact name printed on this record" value="${escapeHtml(doc.recordedName)}">
          </div>
        </div>
      `;

      container.appendChild(rowEl);
    });
  }

  // --- Highlight bracketed placeholders in Preview ---
  function formatPreviewText(raw) {
    const escaped = escapeHtml(raw);
    return escaped.replace(/\[([^\]]+)\]/g, '<span class="aff-placeholder">[$1]</span>');
  }

  // --- Render Live Paper Preview ---
  function renderPreview() {
    const model = buildAffidavitModel();
    const paper = els.paper;
    paper.classList.toggle('is-a4', state.pageSize === 'a4');

    const headerHtml = model.headerLines.length
      ? `<div class="aff-paper-jurisdiction-header ${model.jur.headerCentered ? 'is-centered' : ''}">${model.headerLines.map(l => `<div>${formatPreviewText(l)}</div>`).join('')}</div>`
      : '';

    const tableRowsHtml = model.rows.map(r => `
      <tr>
        <td>${formatPreviewText(r.docType)}</td>
        <td>${formatPreviewText(r.docNumber)}</td>
        <td>${formatPreviewText(r.authority)}</td>
        <td><strong>${formatPreviewText(r.recordedName)}</strong></td>
      </tr>
    `).join('');

    const verificationHtml = model.verificationTitle
      ? `
        <div class="aff-paper-verification">
          <div class="aff-paper-verification-title">${escapeHtml(model.verificationTitle)}</div>
          <p>${formatPreviewText(model.verificationBody)}</p>
        </div>
      `
      : '';

    const notaryHtml = model.includeNotary
      ? `
        <div class="aff-paper-notary">
          <div class="aff-paper-notary-title">${escapeHtml(model.jur.notaryTitle)}</div>
          <p>${escapeHtml(model.jur.notaryLead)}</p>
          <div class="aff-notary-bottom">
            <div>
              <div class="aff-sig-line"><strong>${escapeHtml(model.jur.notaryOfficer)}</strong></div>
              <div style="margin-top: 8px; font-size: 12px;">${escapeHtml(model.jur.notaryExtra)}</div>
            </div>
            <div class="aff-seal-box">Official Notary / Commissioner Seal</div>
          </div>
        </div>
      `
      : '';

    paper.innerHTML = `
      ${headerHtml}
      <div class="aff-paper-title">${escapeHtml(model.jur.title)}</div>
      <div class="aff-paper-subtitle">${escapeHtml(model.jur.subtitle)}</div>

      <p>${formatPreviewText(model.intro)}</p>

      <ol class="aff-paper-list">
        <li>${formatPreviewText(model.paragraphs[0])}</li>
        <li>${formatPreviewText(model.paragraphs[1])}</li>
      </ol>

      <table class="aff-paper-table" aria-label="Document Name Discrepancy Comparison">
        <thead>
          <tr>
            <th>Document Type</th>
            <th>Document / ID No.</th>
            <th>Issuing Authority</th>
            <th>Name Appearing on Document</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>

      <ol class="aff-paper-list" start="3">
        <li>${formatPreviewText(model.paragraphs[2])}</li>
        <li>${formatPreviewText(model.paragraphs[3])}</li>
        <li>${formatPreviewText(model.paragraphs[4])}</li>
      </ol>

      <p>${formatPreviewText(model.closingClause)}</p>

      ${verificationHtml}

      <div class="aff-paper-sig-grid">
        <div class="aff-sig-meta">
          <div><strong>Date:</strong> ${formatPreviewText(model.execDate)}</div>
          <div><strong>Place:</strong> ${formatPreviewText(model.execPlace)}</div>
        </div>
        <div>
          <div class="aff-sig-line">
            <strong>${formatPreviewText(model.name)}</strong><br>
            <span>(${escapeHtml(model.jur.signerRole)})</span>
          </div>
        </div>
      </div>

      ${notaryHtml}

      <div class="aff-paper-footer">
        <span>Generated via docqly.com</span>
        <span>${state.pageSize === 'a4' ? 'A4 (210 × 297 mm)' : 'US Letter (8.5 × 11 in)'} &middot; Preview</span>
      </div>
    `;
  }

  // --- Build Clean Plain Text for Clipboard Copy ---
  function buildPlainText() {
    const model = buildAffidavitModel();
    const lines = [];

    if (model.headerLines.length) {
      model.headerLines.forEach(l => lines.push(l));
      lines.push('');
    }

    lines.push(model.jur.title);
    lines.push(model.jur.subtitle);
    lines.push('');
    lines.push(model.intro);
    lines.push('');
    lines.push(`1. ${model.paragraphs[0]}`);
    lines.push('');
    lines.push(`2. ${model.paragraphs[1]}`);
    lines.push('');
    lines.push('DOCUMENT NAME COMPARISON TABLE:');
    model.rows.forEach((r, idx) => {
      lines.push(`   ${idx + 1}) ${r.docType} | ID No.: ${r.docNumber} | Issuing Authority: ${r.authority} | Name Recorded: ${r.recordedName}`);
    });
    lines.push('');
    lines.push(`3. ${model.paragraphs[2]}`);
    lines.push('');
    lines.push(`4. ${model.paragraphs[3]}`);
    lines.push('');
    lines.push(`5. ${model.paragraphs[4]}`);
    lines.push('');
    lines.push(model.closingClause);

    if (model.verificationTitle) {
      lines.push('');
      lines.push(model.verificationTitle);
      lines.push(model.verificationBody);
    }

    lines.push('');
    lines.push(`Date: ${model.execDate}`);
    lines.push(`Place: ${model.execPlace}`);
    lines.push('');
    lines.push('________________________________________');
    lines.push(`${model.name} (${model.jur.signerRole})`);

    if (model.includeNotary) {
      lines.push('');
      lines.push('------------------------------------------------------------');
      lines.push(model.jur.notaryTitle);
      lines.push(model.jur.notaryLead);
      lines.push('');
      lines.push('________________________________________        [OFFICIAL SEAL]');
      lines.push(model.jur.notaryOfficer);
      lines.push(model.jur.notaryExtra);
    }

    return lines.join('\n');
  }

  // --- Extract Clean Last Name for PDF Filename ---
  function getPdfFilename() {
    const raw = (state.primaryName || '').trim();
    if (!raw) return 'One-and-Same-Person-Affidavit-Document.pdf';
    const words = raw.split(/\s+/).filter(Boolean);
    const lastWord = words[words.length - 1] || 'Document';
    const clean = lastWord.replace(/[^A-Za-z0-9_-]/g, '') || 'Document';
    return `One-and-Same-Person-Affidavit-${clean}.pdf`;
  }

  // --- Exact jsPDF Multi-Page Document Generator ---
  function downloadOfficialPdf() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      setStatus('PDF library is still loading. Please try again in a moment.', true);
      return;
    }

    const { jsPDF } = window.jspdf;
    const model = buildAffidavitModel();
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: state.pageSize === 'a4' ? 'a4' : 'letter'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 72; // 1 inch
    const contentWidth = pageWidth - margin * 2;
    const bodySize = 11.5;
    const lineHeight = 16;
    let y = margin;

    function ensureSpace(neededHeight) {
      if (y + neededHeight > pageHeight - 90) {
        doc.addPage();
        y = margin;
        return true;
      }
      return false;
    }

    function writeWrappedText(text, x, width, fontStyle, fontSize, extraSpacing) {
      doc.setFont('times', fontStyle || 'normal');
      doc.setFontSize(fontSize || bodySize);
      const lines = doc.splitTextToSize(text, width);
      const lh = (fontSize || bodySize) * 1.38;

      for (let i = 0; i < lines.length; i++) {
        if (y > pageHeight - 90) {
          doc.addPage();
          y = margin;
        }
        doc.text(lines[i], x, y);
        y += lh;
      }
      y += extraSpacing || 0;
    }

    // 1. Jurisdiction Header (if applicable)
    if (model.headerLines.length) {
      doc.setFont('times', 'bold');
      doc.setFontSize(10.5);
      model.headerLines.forEach(line => {
        const wrapped = doc.splitTextToSize(line, contentWidth);
        wrapped.forEach(wl => {
          if (y > pageHeight - 90) {
            doc.addPage();
            y = margin;
          }
          if (model.jur.headerCentered) {
            doc.text(wl, pageWidth / 2, y, { align: 'center' });
          } else {
            doc.text(wl, margin, y);
          }
          y += 14;
        });
      });
      y += 6;
    }

    // 2. Center-aligned Bold Uppercase Title & Subtitle
    doc.setFont('times', 'bold');
    doc.setFontSize(14);
    doc.text(model.jur.title, pageWidth / 2, y, { align: 'center' });
    const titleWidth = doc.getTextWidth(model.jur.title);
    doc.setLineWidth(0.75);
    doc.line(pageWidth / 2 - titleWidth / 2, y + 3, pageWidth / 2 + titleWidth / 2, y + 3);
    y += 18;

    doc.setFont('times', 'italic');
    doc.setFontSize(10.5);
    doc.text(model.jur.subtitle, pageWidth / 2, y, { align: 'center' });
    y += 22;

    // 3. Opening Introduction
    writeWrappedText(model.intro, margin, contentWidth, 'normal', bodySize, 10);

    // 4. Numbered Paragraphs 1 & 2
    function writeNumberedParagraph(num, text) {
      const prefix = `${num}. `;
      const indent = 18;
      doc.setFont('times', 'normal');
      doc.setFontSize(bodySize);
      const lines = doc.splitTextToSize(text, contentWidth - indent);
      const lh = lineHeight;

      if (y > pageHeight - 90) {
        doc.addPage();
        y = margin;
      }
      doc.setFont('times', 'bold');
      doc.text(prefix, margin, y);
      doc.setFont('times', 'normal');

      for (let i = 0; i < lines.length; i++) {
        if (i > 0 && y > pageHeight - 90) {
          doc.addPage();
          y = margin;
        }
        doc.text(lines[i], margin + indent, y);
        y += lh;
      }
      y += 6;
    }

    writeNumberedParagraph(1, model.paragraphs[0]);
    writeNumberedParagraph(2, model.paragraphs[1]);

    // 5. Bordered Document Name Comparison Table
    const colWidths = [
      contentWidth * 0.22,
      contentWidth * 0.20,
      contentWidth * 0.26,
      contentWidth * 0.32
    ];
    const headers = ['Document Type', 'Document / ID No.', 'Issuing Authority', 'Name Appearing on Document'];
    const cellPadX = 6;
    const cellPadY = 6;
    const tableFontSize = 10;
    const tableLineH = 13;

    function drawTableRow(cells, isHeader) {
      doc.setFont('times', isHeader ? 'bold' : 'normal');
      doc.setFontSize(tableFontSize);

      const wrappedCols = cells.map((cellText, ci) => {
        if (!isHeader && ci === 3) {
          doc.setFont('times', 'bold');
        } else {
          doc.setFont('times', isHeader ? 'bold' : 'normal');
        }
        return doc.splitTextToSize(String(cellText || ''), colWidths[ci] - cellPadX * 2);
      });

      const maxLines = Math.max(...wrappedCols.map(w => Math.max(1, w.length)));
      const rowHeight = maxLines * tableLineH + cellPadY * 2;

      if (y + rowHeight > pageHeight - 90) {
        doc.addPage();
        y = margin;
        if (!isHeader) {
          drawTableRow(headers, true);
        }
      }

      let cx = margin;
      doc.setDrawColor(40, 40, 40);
      doc.setLineWidth(0.6);

      for (let ci = 0; ci < cells.length; ci++) {
        if (isHeader) {
          doc.setFillColor(242, 244, 247);
          doc.rect(cx, y, colWidths[ci], rowHeight, 'FD');
        } else {
          doc.rect(cx, y, colWidths[ci], rowHeight, 'S');
        }

        doc.setFont('times', isHeader || ci === 3 ? 'bold' : 'normal');
        doc.setFontSize(tableFontSize);
        const lines = wrappedCols[ci];
        let ty = y + cellPadY + tableFontSize;
        lines.forEach(line => {
          doc.text(line, cx + cellPadX, ty);
          ty += tableLineH;
        });

        cx += colWidths[ci];
      }

      y += rowHeight;
    }

    y += 4;
    drawTableRow(headers, true);
    model.rows.forEach(r => {
      drawTableRow([r.docType, r.docNumber, r.authority, r.recordedName], false);
    });
    y += 14;

    // 6. Numbered Paragraphs 3, 4 & 5
    writeNumberedParagraph(3, model.paragraphs[2]);
    writeNumberedParagraph(4, model.paragraphs[3]);
    writeNumberedParagraph(5, model.paragraphs[4]);

    y += 4;
    writeWrappedText(model.closingClause, margin, contentWidth, 'normal', bodySize, 10);

    // 7. Verification Clause (India)
    if (model.verificationTitle) {
      ensureSpace(64);
      doc.setFont('times', 'bold');
      doc.setFontSize(11.5);
      doc.text(model.verificationTitle, margin, y);
      const vw = doc.getTextWidth(model.verificationTitle);
      doc.setLineWidth(0.6);
      doc.line(margin, y + 2, margin + vw, y + 2);
      y += 15;
      writeWrappedText(model.verificationBody, margin, contentWidth, 'normal', bodySize, 10);
    }

    // 8. Signature & Execution Date/Place Block
    ensureSpace(88);
    y += 18;
    const sigStartY = y;

    // Left: Date & Place
    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    doc.text('Date:', margin, sigStartY + 12);
    doc.setFont('times', 'normal');
    doc.text(model.execDate, margin + 36, sigStartY + 12);

    doc.setFont('times', 'bold');
    doc.text('Place:', margin, sigStartY + 30);
    doc.setFont('times', 'normal');
    const placeLines = doc.splitTextToSize(model.execPlace, contentWidth * 0.45 - 38);
    doc.text(placeLines, margin + 38, sigStartY + 30);

    // Right: Signature Line
    const sigX = margin + contentWidth * 0.52;
    const sigW = contentWidth * 0.48;
    doc.setLineWidth(0.75);
    doc.line(sigX, sigStartY + 26, sigX + sigW, sigStartY + 26);

    doc.setFont('times', 'bold');
    doc.setFontSize(11);
    const sigNameLines = doc.splitTextToSize(model.name, sigW);
    doc.text(sigNameLines, sigX, sigStartY + 40);

    doc.setFont('times', 'normal');
    doc.setFontSize(10);
    doc.text(`(${model.jur.signerRole})`, sigX, sigStartY + 40 + sigNameLines.length * 13);

    y = sigStartY + 62 + Math.max(placeLines.length, sigNameLines.length) * 12;

    // 9. Optional Notary Public / Commissioner of Oaths Jurat & Seal Block
    if (model.includeNotary) {
      doc.setFont('times', 'normal');
      doc.setFontSize(10.5);
      const leadLines = doc.splitTextToSize(model.jur.notaryLead, contentWidth - 28);
      doc.setFontSize(9.5);
      const extraLines = doc.splitTextToSize(model.jur.notaryExtra, contentWidth - 144);
      const boxHeight = 32 + leadLines.length * 14 + 54 + extraLines.length * 13 + 16;

      ensureSpace(boxHeight + 10);
      y += 6;

      doc.setDrawColor(60, 60, 60);
      doc.setLineWidth(0.75);
      doc.rect(margin, y, contentWidth, boxHeight, 'S');

      let ny = y + 18;
      doc.setFont('times', 'bold');
      doc.setFontSize(10.5);
      doc.text(model.jur.notaryTitle, margin + 12, ny);
      ny += 16;

      doc.setFont('times', 'normal');
      doc.setFontSize(10.5);
      leadLines.forEach(line => {
        doc.text(line, margin + 12, ny);
        ny += 14;
      });

      ny += 30;
      const officerLineW = contentWidth - 150;
      doc.setLineWidth(0.65);
      doc.line(margin + 12, ny, margin + 12 + officerLineW, ny);

      doc.setFont('times', 'bold');
      doc.setFontSize(10);
      doc.text(model.jur.notaryOfficer, margin + 12, ny + 13);

      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      extraLines.forEach((line, idx) => {
        doc.text(line, margin + 12, ny + 27 + idx * 12);
      });

      // Official Seal Box
      const sealW = 104;
      const sealH = 58;
      const sealX = margin + contentWidth - sealW - 12;
      const sealY = ny - 24;
      doc.setDrawColor(130, 130, 130);
      doc.setLineDashPattern([3, 2], 0);
      doc.rect(sealX, sealY, sealW, sealH, 'S');
      doc.setLineDashPattern([], 0);
      doc.setTextColor(110, 110, 110);
      doc.setFont('times', 'italic');
      doc.setFontSize(8.5);
      doc.text('OFFICIAL SEAL', sealX + sealW / 2, sealY + sealH / 2 + 3, { align: 'center' });
      doc.setTextColor(0, 0, 0);

      y += boxHeight + 10;
    }

    // 10. Subtle Bottom Footer on Every Page
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setDrawColor(210, 214, 220);
      doc.setLineWidth(0.5);
      doc.line(margin, pageHeight - 48, pageWidth - margin, pageHeight - 48);

      doc.setFont('times', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(115, 120, 130);
      doc.text('Generated via docqly.com', margin, pageHeight - 34);
      doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 34, { align: 'right' });
      doc.setTextColor(0, 0, 0);
    }

    const fileName = getPdfFilename();
    doc.save(fileName);
    setStatus(`Downloaded ${fileName} cleanly on your device.`);
  }

  // --- UI Helpers ---
  function setStatus(msg, isError) {
    if (!els.statusMsg) return;
    els.statusMsg.textContent = msg;
    els.statusMsg.style.color = isError ? '#B91C1C' : '#047857';
    clearTimeout(setStatus._timer);
    setStatus._timer = setTimeout(() => {
      els.statusMsg.textContent = '';
    }, 4500);
  }

  function syncPageSizeButtons() {
    els.sizeBtns.forEach(btn => {
      const active = btn.dataset.size === state.pageSize;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function syncJurisdictionUI() {
    const jur = JURISDICTIONS[state.jurisdiction];
    if (els.parentWrap) {
      els.parentWrap.className = jur.showParentProminent ? 'aff-parent-highlight' : 'aff-parent-subtle';
    }
    if (els.parentHint) {
      els.parentHint.textContent = jur.showParentProminent
        ? '(Recommended for India / Philippines format)'
        : '(Optional for US / Canada)';
    }
  }

  function syncFormFromState() {
    els.jurisdiction.value = state.jurisdiction;
    els.primaryName.value = state.primaryName;
    els.relationType.value = state.relationType;
    els.parentName.value = state.parentName;
    els.dob.value = state.dob;
    els.nationality.value = state.nationality;
    els.street.value = state.street;
    els.city.value = state.city;
    els.region.value = state.region;
    els.postal.value = state.postal;
    els.country.value = state.country;
    els.purposePreset.value = state.purposePreset;
    els.purposeCustom.value = state.purposeCustom;
    els.purposeCustomWrap.style.display = state.purposePreset === 'Other' ? 'block' : 'none';
    els.reasonPreset.value = state.reasonPreset;
    els.reasonText.value = state.reasonText;
    els.includeNotary.checked = state.includeNotary;
    els.execDate.value = state.execDate;
    els.execPlace.value = state.execPlace;

    syncPageSizeButtons();
    syncJurisdictionUI();
    renderDocumentInputs();
    renderPreview();
  }

  function fillSampleData() {
    state.primaryName = 'Ramesh Kumar Sharma';
    state.relationType = 'S/o';
    state.parentName = 'Suresh Prasad Sharma';
    state.dob = '1992-05-14';
    state.nationality = 'India';
    state.street = '412 Maple Ridge Drive';
    state.city = 'Austin';
    state.region = 'Texas';
    state.postal = '78701';
    state.country = 'United States';

    if (state.jurisdiction === 'canada') {
      state.purposePreset = 'Canada IRCC Express Entry / Spousal Sponsorship';
    } else if (state.jurisdiction === 'india') {
      state.purposePreset = 'Passport Renewal / Correction';
    } else if (state.jurisdiction === 'philippines') {
      state.purposePreset = 'Passport Renewal / Correction';
    } else {
      state.purposePreset = 'USCIS Immigration Application';
    }

    state.purposeCustom = '';
    state.reasonPreset = 'middle-initial';
    state.reasonText = REASON_TEMPLATES['middle-initial'];
    state.includeNotary = true;
    state.execDate = getTodayISO();
    state.execPlace = 'Austin, Texas, USA';
    state.documents = [
      {
        docType: 'Passport',
        docNumber: 'Z4829104',
        authority: 'Government of India',
        recordedName: 'Ramesh Kumar Sharma'
      },
      {
        docType: 'Birth Certificate',
        docNumber: 'BC-1992-04819',
        authority: 'Municipal Corporation of Jaipur',
        recordedName: 'Ramesh K. Sharma'
      },
      {
        docType: 'University Transcript',
        docNumber: 'UT-2014-8821',
        authority: 'University of Rajasthan',
        recordedName: 'Ramesh K Sharma'
      }
    ];

    syncFormFromState();
    setStatus('Sample data loaded. Edit any field or click Download Official PDF.');
  }

  function resetForm() {
    state.primaryName = '';
    state.relationType = 'S/o';
    state.parentName = '';
    state.dob = '';
    state.nationality = '';
    state.street = '';
    state.city = '';
    state.region = '';
    state.postal = '';
    state.country = '';
    state.purposePreset = 'USCIS Immigration Application';
    state.purposeCustom = '';
    state.reasonPreset = 'middle-initial';
    state.reasonText = REASON_TEMPLATES['middle-initial'];
    state.includeNotary = true;
    state.execDate = getTodayISO();
    state.execPlace = '';
    state.documents = [
      { docType: 'Passport', docNumber: '', authority: '', recordedName: '' },
      { docType: 'Birth Certificate', docNumber: '', authority: '', recordedName: '' }
    ];

    syncFormFromState();
    setStatus('Form cleared.');
  }

  async function copyAffidavitText() {
    const text = buildPlainText();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }

      const originalHtml = els.copyBtn.innerHTML;
      els.copyBtn.classList.add('aff-btn-success');
      els.copyBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg> Copied!';
      setStatus('Plain affidavit text copied to clipboard.');

      setTimeout(() => {
        els.copyBtn.classList.remove('aff-btn-success');
        els.copyBtn.innerHTML = originalHtml;
      }, 2200);
    } catch (err) {
      setStatus('Could not copy automatically. Please select and copy from the preview.', true);
    }
  }

  // --- Initialization & Event Binding ---
  function init() {
    els.jurisdiction = document.getElementById('aff-jurisdiction');
    els.sizeBtns = Array.from(document.querySelectorAll('.aff-seg-btn'));
    els.sampleBtn = document.getElementById('aff-sample-btn');
    els.resetBtn = document.getElementById('aff-reset-btn');

    els.primaryName = document.getElementById('aff-primary-name');
    els.parentWrap = document.getElementById('aff-parent-wrap');
    els.parentHint = document.getElementById('aff-parent-hint');
    els.relationType = document.getElementById('aff-relation-type');
    els.parentName = document.getElementById('aff-parent-name');
    els.dob = document.getElementById('aff-dob');
    els.nationality = document.getElementById('aff-nationality');
    els.street = document.getElementById('aff-street');
    els.city = document.getElementById('aff-city');
    els.region = document.getElementById('aff-region');
    els.postal = document.getElementById('aff-postal');
    els.country = document.getElementById('aff-country');
    els.purposePreset = document.getElementById('aff-purpose-preset');
    els.purposeCustomWrap = document.getElementById('aff-purpose-custom-wrap');
    els.purposeCustom = document.getElementById('aff-purpose-custom');
    els.reasonPreset = document.getElementById('aff-reason-preset');
    els.reasonText = document.getElementById('aff-reason-text');
    els.docList = document.getElementById('aff-doc-list');
    els.addDocBtn = document.getElementById('aff-add-doc-btn');
    els.includeNotary = document.getElementById('aff-include-notary');
    els.execDate = document.getElementById('aff-exec-date');
    els.execPlace = document.getElementById('aff-exec-place');

    els.paper = document.getElementById('aff-paper-preview');
    els.downloadBtn = document.getElementById('aff-download-pdf-btn');
    els.copyBtn = document.getElementById('aff-copy-text-btn');
    els.printBtn = document.getElementById('aff-print-btn');
    els.statusMsg = document.getElementById('aff-status-msg');

    if (!els.paper) return;

    // Top bar: Jurisdiction change auto-selects standard page size
    els.jurisdiction.addEventListener('change', () => {
      state.jurisdiction = els.jurisdiction.value;
      const jur = JURISDICTIONS[state.jurisdiction];
      if (jur) {
        state.pageSize = jur.defaultPageSize;
      }
      syncPageSizeButtons();
      syncJurisdictionUI();
      renderPreview();
    });

    // Top bar: Page size manual override
    els.sizeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        state.pageSize = btn.dataset.size;
        syncPageSizeButtons();
        renderPreview();
      });
    });

    els.sampleBtn.addEventListener('click', fillSampleData);
    els.resetBtn.addEventListener('click', resetForm);

    // Simple field bindings
    const simpleFields = [
      ['primaryName', els.primaryName],
      ['relationType', els.relationType],
      ['parentName', els.parentName],
      ['dob', els.dob],
      ['nationality', els.nationality],
      ['street', els.street],
      ['city', els.city],
      ['region', els.region],
      ['postal', els.postal],
      ['country', els.country],
      ['purposeCustom', els.purposeCustom],
      ['reasonText', els.reasonText],
      ['execDate', els.execDate],
      ['execPlace', els.execPlace]
    ];

    simpleFields.forEach(([key, el]) => {
      const evt = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        state[key] = el.value;
        renderPreview();
      });
    });

    els.purposePreset.addEventListener('change', () => {
      state.purposePreset = els.purposePreset.value;
      els.purposeCustomWrap.style.display = state.purposePreset === 'Other' ? 'block' : 'none';
      renderPreview();
    });

    els.reasonPreset.addEventListener('change', () => {
      state.reasonPreset = els.reasonPreset.value;
      if (state.reasonPreset !== 'custom' && REASON_TEMPLATES[state.reasonPreset]) {
        state.reasonText = REASON_TEMPLATES[state.reasonPreset];
        els.reasonText.value = state.reasonText;
      }
      renderPreview();
    });

    els.includeNotary.addEventListener('change', () => {
      state.includeNotary = els.includeNotary.checked;
      renderPreview();
    });

    // Delegated listeners for dynamic Document Comparison rows
    els.docList.addEventListener('input', e => {
      const input = e.target.closest('[data-doc-field]');
      if (!input) return;
      const idx = parseInt(input.dataset.idx, 10);
      const field = input.dataset.docField;
      if (!isNaN(idx) && state.documents[idx]) {
        state.documents[idx][field] = input.value;
        renderPreview();
      }
    });

    els.docList.addEventListener('click', e => {
      const btn = e.target.closest('[data-remove-idx]');
      if (!btn || btn.disabled) return;
      const idx = parseInt(btn.dataset.removeIdx, 10);
      if (!isNaN(idx) && state.documents.length > 2) {
        state.documents.splice(idx, 1);
        renderDocumentInputs();
        renderPreview();
      }
    });

    els.addDocBtn.addEventListener('click', () => {
      state.documents.push({ docType: '', docNumber: '', authority: '', recordedName: '' });
      renderDocumentInputs();
      renderPreview();
      const newInput = document.getElementById(`doc-type-${state.documents.length - 1}`);
      if (newInput) newInput.focus();
    });

    // Export actions
    els.downloadBtn.addEventListener('click', downloadOfficialPdf);
    els.copyBtn.addEventListener('click', copyAffidavitText);
    els.printBtn.addEventListener('click', () => window.print());

    // Initial render
    syncFormFromState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
