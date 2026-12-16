/* ==========================================================================
   Docqly.com — Immigration Letter of Explanation (LOE) Generator (app.js)
   100% Client-Side, Zero-Upload Formal Letter Formatter & jsPDF Engine
   ========================================================================== */

(function () {
  'use strict';

  const PORTALS = {
    ircc: {
      id: 'ircc',
      defaultPageSize: 'letter',
      recipientBlock: 'To: The Visa Officer\nImmigration, Refugees and Citizenship Canada (IRCC)',
      salutation: 'Dear Sir / Madam,',
      idLabel: 'UCI / Application No.',
      defaultAppType: 'Canada IRCC Express Entry (Permanent Residence)',
      closingLine: 'Thank you for your time and careful consideration of my application. Should you require any additional clarification or supporting documentation, I remain fully available at the contact details listed above.'
    },
    uscis: {
      id: 'uscis',
      defaultPageSize: 'letter',
      recipientBlock: 'To: U.S. Citizenship and Immigration Services (USCIS)\nAdjudicating Officer',
      salutation: 'Dear Adjudicating Officer,',
      idLabel: 'USCIS Receipt / A-Number',
      defaultAppType: 'USCIS Form I-485 / I-130 / I-765 Application',
      closingLine: 'I respectfully request that you accept this Letter of Explanation together with the enclosed supporting exhibits. Please do not hesitate to contact me should any further information be required to adjudicate this filing.'
    },
    ukvi: {
      id: 'ukvi',
      defaultPageSize: 'a4',
      recipientBlock: 'To: The Entry Clearance Officer / Caseworker\nUK Visas and Immigration (UKVI)',
      salutation: 'Dear Entry Clearance Officer,',
      idLabel: 'GWF / Application Ref. No.',
      defaultAppType: 'UKVI Skilled Worker / Student / Family Visa',
      closingLine: 'Thank you for reviewing my application and enclosed supporting evidence. I trust this explanation clarifies my personal circumstances and confirms my full compliance with UK Immigration Rules.'
    },
    australia: {
      id: 'australia',
      defaultPageSize: 'a4',
      recipientBlock: 'To: The Case Officer\nDepartment of Home Affairs (Australia)',
      salutation: 'Dear Case Officer,',
      idLabel: 'TRN / ImmiAccount Ref. No.',
      defaultAppType: 'Australia Skilled / Partner / Student Visa (ImmiAccount)',
      closingLine: 'Thank you for your consideration of this supporting statement and attached evidence. I remain available to provide any additional documentation requested through my ImmiAccount.'
    }
  };

  const TOPIC_TEMPLATES = {
    'employment-gap': {
      subject: 'LETTER OF EXPLANATION — EMPLOYMENT GAP & WORK HISTORY CLARIFICATION',
      background: 'I am submitting this Letter of Explanation in support of my immigration application to provide complete transparency regarding a brief gap in my employment history shown in my Personal History / Background Declaration.',
      explanation: 'Between May 2024 and September 2024, I was not formally employed as I relocated back to my home city to assist with a family medical matter while simultaneously preparing for professional certification exams. During this period, I supported myself using personal savings and did not engage in any unauthorized work.',
      resolution: 'I resumed full-time employment in October 2024 and have enclosed bank statements, certification records, and my current employment verification letter as supporting exhibits below to confirm uninterrupted legal status and financial stability.'
    },
    'missing-doc': {
      subject: 'LETTER OF EXPLANATION — UNAVAILABILITY OF OFFICIAL EMPLOYMENT REFERENCE LETTER',
      background: 'I am writing to respectfully explain why I am unable to obtain an official employment reference letter on company letterhead for a prior position listed in my work history.',
      explanation: 'My former employer ceased business operations and permanently closed its offices in 2023. Despite contacting former HR representatives via email and phone, the company is no longer active and cannot issue a newly dated reference letter.',
      resolution: 'To substantiate my job title, duties, start/end dates, and full-time salary, I have enclosed alternative primary and secondary evidence—including my original offer letter, monthly pay stubs, annual tax returns, and a signed colleague declaration—indexed in the table below.'
    },
    'proof-of-funds': {
      subject: 'LETTER OF EXPLANATION — PROOF OF FUNDS & RECENT LARGE BANK DEPOSIT',
      background: 'I am providing this Letter of Explanation to clarify the source of funds in my settlement bank account and explain a recent lump-sum deposit shown on my 6-month bank statement.',
      explanation: 'The deposit reflects a bona fide, non-refundable family gift (or proceeds from the lawful sale of personal property) transferred directly into my personal savings account. These funds are completely unencumbered, free of any loan or repayment obligation, and immediately available for my settlement expenses.',
      resolution: 'I have attached the signed Gift Deed / Sale Agreement, bank transfer receipt, and updated balance confirmation letter in the exhibit table below to verify the legitimate origin and continuous availability of these funds.'
    },
    'name-discrepancy': {
      subject: 'LETTER OF EXPLANATION — MINOR NAME / DATE VARIATION ACROSS SUPPORTING DOCUMENTS',
      background: 'I am submitting this Letter of Explanation to clarify a minor spelling / initial variation in my name appearing across my older civil or academic records compared to my current passport.',
      explanation: 'On earlier records, my middle name was abbreviated to an initial (or recorded with a minor clerical variation) due to local institutional formatting practices at the time of issuance. All listed documents refer exclusively to me, as confirmed by matching date of birth, parentage, and photographs.',
      resolution: 'Alongside copies of each referenced record, I have enclosed a formal One and the Same Person Affidavit confirming that all listed name variations identify the exact same individual.'
    },
    'visa-refusal': {
      subject: 'LETTER OF EXPLANATION — DISCLOSURE OF PREVIOUS VISA REFUSAL & CHANGED CIRCUMSTANCES',
      background: 'In accordance with full disclosure requirements, I am writing to clearly explain a prior visa refusal declared in my application form and outline how those earlier concerns have been thoroughly resolved.',
      explanation: 'My previous application was refused primarily due to insufficient documentation demonstrating financial capacity and strong ties to my country of residence. At that time, I did not include complete proof of ongoing employment, property/family ties, and itemized financial statements.',
      resolution: 'In this new application, I have directly addressed each concern by attaching updated employment verification, approved leave confirmation, tax filings, and comprehensive financial documentation indexed below.'
    },
    'travel-ties': {
      subject: 'LETTER OF EXPLANATION — TRAVEL PURPOSE, DUAL INTENT & STRONG HOME TIES',
      background: 'I am writing to clearly outline the genuine purpose of my planned stay, my financial self-sufficiency, and my strong economic and family commitments in my country of residence.',
      explanation: 'My visit / study / work plan aligns directly with my documented academic background and long-term career progression. I maintain substantial ties to my home country—including stable family responsibilities, ongoing career prospects, and financial assets—ensuring full compliance with all conditions of my authorized stay.',
      resolution: 'Supporting proof of my itinerary, financial resources, and home-country commitments are organized clearly in the attached exhibits table below.'
    },
    'custom': {
      subject: 'LETTER OF EXPLANATION IN SUPPORT OF IMMIGRATION APPLICATION',
      background: '',
      explanation: '',
      resolution: ''
    }
  };

  // --- Application State ---
  const state = {
    portal: 'ircc',
    pageSize: 'letter',
    fullName: '',
    appNumber: '',
    email: '',
    phone: '',
    address: '',
    letterDate: getTodayISO(),
    appType: PORTALS.ircc.defaultAppType,
    recipientBlock: PORTALS.ircc.recipientBlock,
    topic: 'employment-gap',
    subject: TOPIC_TEMPLATES['employment-gap'].subject,
    background: TOPIC_TEMPLATES['employment-gap'].background,
    explanation: TOPIC_TEMPLATES['employment-gap'].explanation,
    resolution: TOPIC_TEMPLATES['employment-gap'].resolution,
    exhibits: [
      { title: '', detail: '' },
      { title: '', detail: '' }
    ]
  };

  const els = {};

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatReadableDate(isoStr) {
    if (!isoStr) return '[Date]';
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

  function exhibitLetter(idx) {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (idx < letters.length) return `Exhibit ${letters[idx]}`;
    return `Exhibit ${idx + 1}`;
  }

  function formatPreviewText(raw) {
    return escapeHtml(raw).replace(/\[([^\]]+)\]/g, '<span class="loe-placeholder">[$1]</span>');
  }

  function buildLetterModel() {
    const portal = PORTALS[state.portal] || PORTALS.ircc;
    const fullName = state.fullName.trim() || '[Your Full Legal Name]';
    const appNumber = state.appNumber.trim();
    const email = state.email.trim();
    const phone = state.phone.trim();
    const address = state.address.trim() || '[Current Residential Address]';
    const letterDate = formatReadableDate(state.letterDate);
    const appType = state.appType.trim() || '[Application Type]';
    const recipientLines = (state.recipientBlock || portal.recipientBlock)
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean);
    const subject = state.subject.trim() || 'LETTER OF EXPLANATION';
    const background = state.background.trim() || '[Enter brief background and purpose of this letter]';
    const explanation = state.explanation.trim() || '[Explain the specific gap, discrepancy, or missing document clearly]';
    const resolution = state.resolution.trim() || '[Summarize the supporting evidence enclosed to resolve the issue]';

    const contactParts = [email, phone].filter(Boolean);
    const contactLine = contactParts.join('  |  ');

    const rows = state.exhibits.map((ex, idx) => ({
      label: exhibitLetter(idx),
      title: (ex.title || '').trim() || `[Supporting Document ${idx + 1}]`,
      detail: (ex.detail || '').trim() || '[Brief note on what this document proves]'
    }));

    return {
      portal,
      fullName,
      appNumber,
      contactLine,
      address,
      letterDate,
      appType,
      recipientLines,
      subject,
      background,
      explanation,
      resolution,
      rows
    };
  }

  // --- Render Dynamic Exhibits Inputs ---
  function renderExhibitInputs() {
    const container = els.exhibitList;
    container.innerHTML = '';
    const disableRemove = state.exhibits.length <= 1;

    state.exhibits.forEach((ex, idx) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'loe-exhibit-row';
      rowEl.innerHTML = `
        <div class="loe-exhibit-head">
          <span class="loe-exhibit-tag">${exhibitLetter(idx)}</span>
          <button type="button" class="loe-remove-btn" data-remove-idx="${idx}" ${disableRemove ? 'disabled aria-disabled="true"' : ''}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14H6L5 6"></path></svg>
            Remove
          </button>
        </div>
        <div class="loe-grid-2">
          <div class="loe-field">
            <label class="loe-field-label" for="ex-title-${idx}">Document Title</label>
            <input id="ex-title-${idx}" class="loe-input" type="text" data-ex-field="title" data-idx="${idx}" placeholder="e.g., Employment Offer Letter & Pay Stubs" value="${escapeHtml(ex.title)}">
          </div>
          <div class="loe-field">
            <label class="loe-field-label" for="ex-detail-${idx}">What It Proves</label>
            <input id="ex-detail-${idx}" class="loe-input" type="text" data-ex-field="detail" data-idx="${idx}" placeholder="e.g., Confirms full-time dates & salary" value="${escapeHtml(ex.detail)}">
          </div>
        </div>
      `;
      container.appendChild(rowEl);
    });
  }

  // --- Render Live Formal Letter Preview ---
  function renderPreview() {
    const model = buildLetterModel();
    const paper = els.paper;
    paper.classList.toggle('is-a4', state.pageSize === 'a4');

    const refLineHtml = model.appNumber
      ? `<div><strong>${escapeHtml(model.portal.idLabel)}:</strong> ${escapeHtml(model.appNumber)}</div>`
      : '';

    const contactHtml = model.contactLine
      ? `<div>${escapeHtml(model.contactLine)}</div>`
      : '';

    const recipientHtml = model.recipientLines
      .map(l => `<div>${formatPreviewText(l)}</div>`)
      .join('');

    const tableRowsHtml = model.rows.map(r => `
      <tr>
        <td style="width: 18%;"><strong>${escapeHtml(r.label)}</strong></td>
        <td style="width: 36%;">${formatPreviewText(r.title)}</td>
        <td>${formatPreviewText(r.detail)}</td>
      </tr>
    `).join('');

    paper.innerHTML = `
      <div class="loe-paper-sender">
        <div class="loe-paper-sender-name">${formatPreviewText(model.fullName)}</div>
        <div>${formatPreviewText(model.address)}</div>
        ${contactHtml}
        ${refLineHtml}
      </div>

      <div class="loe-paper-date"><strong>Date:</strong> ${formatPreviewText(model.letterDate)}</div>

      <div class="loe-paper-recipient">
        ${recipientHtml}
        <div><strong>Application Type:</strong> ${formatPreviewText(model.appType)}</div>
      </div>

      <div class="loe-paper-subject">RE: ${formatPreviewText(model.subject)}</div>

      <p>${escapeHtml(model.portal.salutation)}</p>

      <div class="loe-paper-subhead">1. Background &amp; Purpose</div>
      <p>${formatPreviewText(model.background)}</p>

      <div class="loe-paper-subhead">2. Detailed Explanation</div>
      <p>${formatPreviewText(model.explanation)}</p>

      <div class="loe-paper-subhead">3. Supporting Evidence &amp; Resolution</div>
      <p>${formatPreviewText(model.resolution)}</p>

      <div class="loe-paper-subhead">4. Index of Attached Supporting Documents</div>
      <table class="loe-paper-table" aria-label="Index of Attached Supporting Documents">
        <thead>
          <tr>
            <th>Exhibit</th>
            <th>Document Title</th>
            <th>Description / Purpose</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>

      <p>${escapeHtml(model.portal.closingLine)}</p>

      <div class="loe-paper-signoff">
        <div>Respectfully submitted,</div>
        <div class="loe-sig-line">
          <strong>${formatPreviewText(model.fullName)}</strong><br>
          <span>Applicant Signature</span>
        </div>
      </div>

      <div class="loe-paper-footer">
        <span>Generated via docqly.com</span>
        <span>${state.pageSize === 'a4' ? 'A4 (210 × 297 mm)' : 'US Letter (8.5 × 11 in)'} &middot; Preview</span>
      </div>
    `;
  }

  // --- Plain Text Export ---
  function buildPlainText() {
    const model = buildLetterModel();
    const lines = [];
    lines.push(model.fullName);
    lines.push(model.address);
    if (model.contactLine) lines.push(model.contactLine);
    if (model.appNumber) lines.push(`${model.portal.idLabel}: ${model.appNumber}`);
    lines.push('');
    lines.push(`Date: ${model.letterDate}`);
    lines.push('');
    model.recipientLines.forEach(l => lines.push(l));
    lines.push(`Application Type: ${model.appType}`);
    lines.push('');
    lines.push(`RE: ${model.subject}`);
    lines.push('');
    lines.push(model.portal.salutation);
    lines.push('');
    lines.push('1. BACKGROUND & PURPOSE');
    lines.push(model.background);
    lines.push('');
    lines.push('2. DETAILED EXPLANATION');
    lines.push(model.explanation);
    lines.push('');
    lines.push('3. SUPPORTING EVIDENCE & RESOLUTION');
    lines.push(model.resolution);
    lines.push('');
    lines.push('4. INDEX OF ATTACHED SUPPORTING DOCUMENTS');
    model.rows.forEach(r => {
      lines.push(`   - ${r.label}: ${r.title} — ${r.detail}`);
    });
    lines.push('');
    lines.push(model.portal.closingLine);
    lines.push('');
    lines.push('Respectfully submitted,');
    lines.push('');
    lines.push('____________________________________');
    lines.push(model.fullName);
    return lines.join('\n');
  }

  function getPdfFilename() {
    const raw = (state.fullName || '').trim();
    if (!raw) return 'Letter-of-Explanation-Document.pdf';
    const words = raw.split(/\s+/).filter(Boolean);
    const lastWord = words[words.length - 1] || 'Document';
    const clean = lastWord.replace(/[^A-Za-z0-9_-]/g, '') || 'Document';
    return `Letter-of-Explanation-${clean}.pdf`;
  }

  // --- Multi-Page jsPDF Generator ---
  function downloadOfficialPdf() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      setStatus('PDF library is still loading. Please try again in a moment.', true);
      return;
    }

    const { jsPDF } = window.jspdf;
    const model = buildLetterModel();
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
    let y = margin;

    function checkBreak(needed) {
      if (y + needed > pageHeight - 86) {
        doc.addPage();
        y = margin;
        return true;
      }
      return false;
    }

    function writeBlock(text, fontStyle, fontSize, spacingAfter) {
      doc.setFont('times', fontStyle || 'normal');
      doc.setFontSize(fontSize || bodySize);
      const lh = (fontSize || bodySize) * 1.38;
      const lines = doc.splitTextToSize(String(text || ''), contentWidth);
      for (let i = 0; i < lines.length; i++) {
        checkBreak(lh);
        doc.text(lines[i], margin, y);
        y += lh;
      }
      y += spacingAfter || 0;
    }

    // Sender Header
    writeBlock(model.fullName, 'bold', 12.5, 2);
    writeBlock(model.address, 'normal', 10.5, 2);
    if (model.contactLine) writeBlock(model.contactLine, 'normal', 10.5, 2);
    if (model.appNumber) writeBlock(`${model.portal.idLabel}: ${model.appNumber}`, 'bold', 10.5, 2);
    y += 10;

    // Date
    writeBlock(`Date: ${model.letterDate}`, 'normal', 11, 10);

    // Recipient
    model.recipientLines.forEach(line => writeBlock(line, 'normal', 11, 1));
    writeBlock(`Application Type: ${model.appType}`, 'bold', 10.5, 10);

    // Subject Rule Block
    doc.setDrawColor(40, 40, 40);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
    writeBlock(`RE: ${model.subject.toUpperCase()}`, 'bold', 11.5, 4);
    doc.line(margin, y - 4, pageWidth - margin, y - 4);
    y += 14;

    // Salutation & Sections
    writeBlock(model.portal.salutation, 'normal', bodySize, 10);

    writeBlock('1. Background & Purpose', 'bold', 11.5, 3);
    writeBlock(model.background, 'normal', bodySize, 10);

    writeBlock('2. Detailed Explanation', 'bold', 11.5, 3);
    writeBlock(model.explanation, 'normal', bodySize, 10);

    writeBlock('3. Supporting Evidence & Resolution', 'bold', 11.5, 3);
    writeBlock(model.resolution, 'normal', bodySize, 10);

    // Exhibits Table
    checkBreak(56);
    writeBlock('4. Index of Attached Supporting Documents', 'bold', 11.5, 6);

    const colWidths = [contentWidth * 0.18, contentWidth * 0.34, contentWidth * 0.48];
    const headers = ['Exhibit', 'Document Title', 'Description / Purpose'];
    const padX = 6;
    const padY = 6;
    const tSize = 10;
    const tLh = 13;

    function drawRow(cells, isHeader) {
      const wrapped = cells.map((cell, ci) => {
        doc.setFont('times', isHeader || ci === 0 ? 'bold' : 'normal');
        doc.setFontSize(tSize);
        return doc.splitTextToSize(String(cell || ''), colWidths[ci] - padX * 2);
      });
      const maxLines = Math.max(...wrapped.map(w => Math.max(1, w.length)));
      const rowH = maxLines * tLh + padY * 2;

      if (y + rowH > pageHeight - 86) {
        doc.addPage();
        y = margin;
        if (!isHeader) drawRow(headers, true);
      }

      let cx = margin;
      doc.setDrawColor(40, 40, 40);
      doc.setLineWidth(0.6);

      for (let ci = 0; ci < cells.length; ci++) {
        if (isHeader) {
          doc.setFillColor(242, 244, 247);
          doc.rect(cx, y, colWidths[ci], rowH, 'FD');
        } else {
          doc.rect(cx, y, colWidths[ci], rowH, 'S');
        }
        doc.setFont('times', isHeader || ci === 0 ? 'bold' : 'normal');
        doc.setFontSize(tSize);
        let ty = y + padY + tSize;
        wrapped[ci].forEach(line => {
          doc.text(line, cx + padX, ty);
          ty += tLh;
        });
        cx += colWidths[ci];
      }
      y += rowH;
    }

    drawRow(headers, true);
    model.rows.forEach(r => drawRow([r.label, r.title, r.detail], false));
    y += 14;

    // Closing & Signature (keep closing paragraph together with signature block)
    doc.setFont('times', 'normal');
    doc.setFontSize(bodySize);
    const closingLines = doc.splitTextToSize(model.portal.closingLine, contentWidth);
    checkBreak(closingLines.length * (bodySize * 1.38) + 95);
    writeBlock(model.portal.closingLine, 'normal', bodySize, 16);

    writeBlock('Respectfully submitted,', 'normal', bodySize, 34);
    doc.setLineWidth(0.75);
    doc.line(margin, y, margin + 210, y);
    y += 14;
    writeBlock(model.fullName, 'bold', 11.5, 2);
    writeBlock('Applicant Signature', 'normal', 10, 0);

    // Subtle Footer on Every Page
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

  function syncFormFromState() {
    els.portal.value = state.portal;
    els.fullName.value = state.fullName;
    els.appNumber.value = state.appNumber;
    els.email.value = state.email;
    els.phone.value = state.phone;
    els.address.value = state.address;
    els.letterDate.value = state.letterDate;
    els.appType.value = state.appType;
    els.recipientBlock.value = state.recipientBlock;
    els.topic.value = state.topic;
    els.subject.value = state.subject;
    els.background.value = state.background;
    els.explanation.value = state.explanation;
    els.resolution.value = state.resolution;

    syncPageSizeButtons();
    renderExhibitInputs();
    renderPreview();
  }

  function fillSampleData() {
    const portal = PORTALS[state.portal] || PORTALS.ircc;
    state.fullName = 'Ananya Deshmukh';
    state.appNumber = state.portal === 'uscis' ? 'IOE-9842104512' : 'E004918273';
    state.email = 'ananya.deshmukh@example.com';
    state.phone = '+1 (416) 555-0194';
    state.address = '218 King Street West, Apt 904, Toronto, ON M5H 3T9, Canada';
    state.letterDate = getTodayISO();
    state.appType = portal.defaultAppType;
    state.recipientBlock = portal.recipientBlock;
    state.topic = 'employment-gap';
    state.subject = TOPIC_TEMPLATES['employment-gap'].subject;
    state.background = TOPIC_TEMPLATES['employment-gap'].background;
    state.explanation = TOPIC_TEMPLATES['employment-gap'].explanation;
    state.resolution = TOPIC_TEMPLATES['employment-gap'].resolution;
    state.exhibits = [
      {
        title: 'Current Employment Verification Letter',
        detail: 'Confirms full-time role, salary, and start date in October 2024'
      },
      {
        title: 'Professional Certification Score Report',
        detail: 'Shows exam registration and completion during the 4-month break'
      },
      {
        title: 'Personal Bank Statements (May–Sep 2024)',
        detail: 'Demonstrates self-funded living expenses with zero unauthorized work'
      }
    ];

    syncFormFromState();
    setStatus('Sample LOE loaded. Customize any field or download your PDF.');
  }

  function resetForm() {
    const portal = PORTALS[state.portal] || PORTALS.ircc;
    state.fullName = '';
    state.appNumber = '';
    state.email = '';
    state.phone = '';
    state.address = '';
    state.letterDate = getTodayISO();
    state.appType = portal.defaultAppType;
    state.recipientBlock = portal.recipientBlock;
    state.topic = 'employment-gap';
    state.subject = TOPIC_TEMPLATES['employment-gap'].subject;
    state.background = TOPIC_TEMPLATES['employment-gap'].background;
    state.explanation = TOPIC_TEMPLATES['employment-gap'].explanation;
    state.resolution = TOPIC_TEMPLATES['employment-gap'].resolution;
    state.exhibits = [
      { title: '', detail: '' },
      { title: '', detail: '' }
    ];

    syncFormFromState();
    setStatus('Form cleared.');
  }

  async function copyLetterText() {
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
      els.copyBtn.classList.add('loe-btn-success');
      els.copyBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg> Copied!';
      setStatus('Plain letter text copied to clipboard.');
      setTimeout(() => {
        els.copyBtn.classList.remove('loe-btn-success');
        els.copyBtn.innerHTML = originalHtml;
      }, 2200);
    } catch (err) {
      setStatus('Could not copy automatically. Please copy from the preview.', true);
    }
  }

  function init() {
    els.portal = document.getElementById('loe-portal');
    els.sizeBtns = Array.from(document.querySelectorAll('.loe-seg-btn'));
    els.sampleBtn = document.getElementById('loe-sample-btn');
    els.resetBtn = document.getElementById('loe-reset-btn');

    els.fullName = document.getElementById('loe-full-name');
    els.appNumber = document.getElementById('loe-app-number');
    els.email = document.getElementById('loe-email');
    els.phone = document.getElementById('loe-phone');
    els.address = document.getElementById('loe-address');
    els.letterDate = document.getElementById('loe-date');
    els.appType = document.getElementById('loe-app-type');
    els.recipientBlock = document.getElementById('loe-recipient');
    els.topic = document.getElementById('loe-topic');
    els.subject = document.getElementById('loe-subject');
    els.background = document.getElementById('loe-background');
    els.explanation = document.getElementById('loe-explanation');
    els.resolution = document.getElementById('loe-resolution');
    els.exhibitList = document.getElementById('loe-exhibit-list');
    els.addExhibitBtn = document.getElementById('loe-add-exhibit-btn');

    els.paper = document.getElementById('loe-paper-preview');
    els.downloadBtn = document.getElementById('loe-download-pdf-btn');
    els.copyBtn = document.getElementById('loe-copy-text-btn');
    els.printBtn = document.getElementById('loe-print-btn');
    els.statusMsg = document.getElementById('loe-status-msg');

    if (!els.paper) return;

    els.portal.addEventListener('change', () => {
      state.portal = els.portal.value;
      const p = PORTALS[state.portal];
      if (p) {
        state.pageSize = p.defaultPageSize;
        state.recipientBlock = p.recipientBlock;
        state.appType = p.defaultAppType;
        els.recipientBlock.value = state.recipientBlock;
        els.appType.value = state.appType;
      }
      syncPageSizeButtons();
      renderPreview();
    });

    els.sizeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        state.pageSize = btn.dataset.size;
        syncPageSizeButtons();
        renderPreview();
      });
    });

    els.sampleBtn.addEventListener('click', fillSampleData);
    els.resetBtn.addEventListener('click', resetForm);

    els.topic.addEventListener('change', () => {
      state.topic = els.topic.value;
      const tpl = TOPIC_TEMPLATES[state.topic];
      if (tpl && state.topic !== 'custom') {
        state.subject = tpl.subject;
        state.background = tpl.background;
        state.explanation = tpl.explanation;
        state.resolution = tpl.resolution;
        els.subject.value = state.subject;
        els.background.value = state.background;
        els.explanation.value = state.explanation;
        els.resolution.value = state.resolution;
      }
      renderPreview();
    });

    const bindings = [
      ['fullName', els.fullName],
      ['appNumber', els.appNumber],
      ['email', els.email],
      ['phone', els.phone],
      ['address', els.address],
      ['letterDate', els.letterDate],
      ['appType', els.appType],
      ['recipientBlock', els.recipientBlock],
      ['subject', els.subject],
      ['background', els.background],
      ['explanation', els.explanation],
      ['resolution', els.resolution]
    ];

    bindings.forEach(([key, el]) => {
      el.addEventListener('input', () => {
        state[key] = el.value;
        renderPreview();
      });
    });

    els.exhibitList.addEventListener('input', e => {
      const input = e.target.closest('[data-ex-field]');
      if (!input) return;
      const idx = parseInt(input.dataset.idx, 10);
      const field = input.dataset.exField;
      if (!isNaN(idx) && state.exhibits[idx]) {
        state.exhibits[idx][field] = input.value;
        renderPreview();
      }
    });

    els.exhibitList.addEventListener('click', e => {
      const btn = e.target.closest('[data-remove-idx]');
      if (!btn || btn.disabled) return;
      const idx = parseInt(btn.dataset.removeIdx, 10);
      if (!isNaN(idx) && state.exhibits.length > 1) {
        state.exhibits.splice(idx, 1);
        renderExhibitInputs();
        renderPreview();
      }
    });

    els.addExhibitBtn.addEventListener('click', () => {
      state.exhibits.push({ title: '', detail: '' });
      renderExhibitInputs();
      renderPreview();
      const newInput = document.getElementById(`ex-title-${state.exhibits.length - 1}`);
      if (newInput) newInput.focus();
    });

    els.downloadBtn.addEventListener('click', downloadOfficialPdf);
    els.copyBtn.addEventListener('click', copyLetterText);
    els.printBtn.addEventListener('click', () => window.print());

    syncFormFromState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
