/* ==========================================================================
   Docqly.com — Visa Invitation & Sponsorship Letter Generator (app.js)
   100% Client-Side, Zero-Upload Multi-Country Visa Invitation PDF Engine
   ========================================================================== */

(function () {
  'use strict';

  const DESTINATIONS = {
    'canada-visitor': {
      id: 'canada-visitor',
      countryName: 'Canada',
      visaLabel: 'Temporary Resident Visa (Visitor Visa)',
      defaultPageSize: 'letter',
      isSuperVisa: false,
      recipient: 'To: The Visa Officer\nImmigration, Refugees and Citizenship Canada (IRCC)',
      salutation: 'Dear Visa Officer,',
      hostStatusPlaceholder: 'e.g., Canadian Citizen / Permanent Resident / Work Permit Holder',
      notaryTitle: 'NOTARY PUBLIC / COMMISSIONER OF OATHS ATTESTATION (OPTIONAL)',
      notaryLead: 'Solemnly declared and signed before me on this _____ day of __________________, 20____, by the above-named Host, who provided satisfactory government identification.',
      notaryOfficer: 'Notary Public / Commissioner for Taking Affidavits'
    },
    'canada-supervisa': {
      id: 'canada-supervisa',
      countryName: 'Canada',
      visaLabel: 'Parent and Grandparent Super Visa',
      defaultPageSize: 'letter',
      isSuperVisa: true,
      recipient: 'To: The Visa Officer\nImmigration, Refugees and Citizenship Canada (IRCC)',
      salutation: 'Dear Visa Officer,',
      hostStatusPlaceholder: 'e.g., Canadian Citizen / Permanent Resident of Canada',
      notaryTitle: 'NOTARY PUBLIC / COMMISSIONER OF OATHS ATTESTATION (OPTIONAL)',
      notaryLead: 'Solemnly declared and signed before me on this _____ day of __________________, 20____, by the above-named Host in support of a Canada Super Visa application.',
      notaryOfficer: 'Notary Public / Commissioner for Taking Affidavits'
    },
    'uk-visitor': {
      id: 'uk-visitor',
      countryName: 'the United Kingdom',
      visaLabel: 'UK Standard Visitor Visa',
      defaultPageSize: 'a4',
      isSuperVisa: false,
      recipient: 'To: The Entry Clearance Officer\nUK Visas and Immigration (UKVI)',
      salutation: 'Dear Entry Clearance Officer,',
      hostStatusPlaceholder: 'e.g., British Citizen / Indefinite Leave to Remain (ILR) / Skilled Worker',
      notaryTitle: 'NOTARY PUBLIC / SOLICITOR ATTESTATION (OPTIONAL)',
      notaryLead: 'Signed and verified before me on this _____ day of __________________, 20____, by the above-named Sponsor/Host.',
      notaryOfficer: 'Notary Public / Practicing Solicitor'
    },
    'schengen': {
      id: 'schengen',
      countryName: 'the Schengen Area',
      visaLabel: 'Schengen Short-Stay Visitor Visa (Type C)',
      defaultPageSize: 'a4',
      isSuperVisa: false,
      recipient: 'To: The Consular Section / Visa Officer\nEmbassy / Consulate General (Schengen Visa Application)',
      salutation: 'Dear Consular Officer,',
      hostStatusPlaceholder: 'e.g., EU Citizen / Legal Resident Permit Holder',
      notaryTitle: 'NOTARIAL / MUNICIPAL CERTIFICATION (OPTIONAL)',
      notaryLead: 'Subscribed and sworn before me on this _____ day of __________________, 20____, by the above-named Host.',
      notaryOfficer: 'Notary Public / Authorized Certifying Official'
    },
    'us-b2': {
      id: 'us-b2',
      countryName: 'the United States',
      visaLabel: 'U.S. B-1/B-2 Visitor Visa',
      defaultPageSize: 'letter',
      isSuperVisa: false,
      recipient: 'To: The Consular Officer\nEmbassy / Consulate General of the United States of America',
      salutation: 'Dear Consular Officer,',
      hostStatusPlaceholder: 'e.g., U.S. Citizen / Lawful Permanent Resident (Green Card) / H-1B Visa Holder',
      notaryTitle: 'NOTARY PUBLIC ACKNOWLEDGMENT (OPTIONAL)',
      notaryLead: 'Subscribed and sworn to before me on this _____ day of __________________, 20____, by the above-named Host, who proved to me on the basis of satisfactory evidence to be the person who appeared before me.',
      notaryOfficer: 'Notary Public Signature & Printed Name'
    },
    'australia-600': {
      id: 'australia-600',
      countryName: 'Australia',
      visaLabel: 'Australian Visitor Visa (Subclass 600)',
      defaultPageSize: 'a4',
      isSuperVisa: false,
      recipient: 'To: The Case Officer\nDepartment of Home Affairs (Australia)',
      salutation: 'Dear Case Officer,',
      hostStatusPlaceholder: 'e.g., Australian Citizen / Permanent Resident',
      notaryTitle: 'JUSTICE OF THE PEACE / NOTARY PUBLIC WITNESS (OPTIONAL)',
      notaryLead: 'Signed and witnessed before me on this _____ day of __________________, 20____, by the above-named Host.',
      notaryOfficer: 'Justice of the Peace / Notary Public'
    }
  };

  const PURPOSE_TEMPLATES = {
    'family-visit': 'To reunite with family, spend quality time together, and enjoy local sightseeing during a temporary holiday visit.',
    'graduation': 'To attend my upcoming university graduation / convocation ceremony and celebrate this milestone together before returning home.',
    'wedding': 'To attend our family wedding ceremony and related celebrations during the planned visit dates.',
    'tourism': 'For tourism, cultural sightseeing, and visiting close friends during an authorized short-term vacation.',
    'business': 'To attend scheduled business meetings, client discussions, and professional conferences with our organization.',
    'custom': ''
  };

  // --- Application State ---
  const state = {
    destination: 'canada-visitor',
    pageSize: 'letter',
    letterDate: getTodayISO(),
    recipient: DESTINATIONS['canada-visitor'].recipient,
    hostName: '',
    hostDob: '',
    hostStatus: '',
    hostOccupation: '',
    hostAddress: '',
    hostPhone: '',
    hostEmail: '',
    householdSpouse: 0,
    householdDependents: 0,
    purposePreset: 'family-visit',
    purposeText: PURPOSE_TEMPLATES['family-visit'],
    arrivalDate: '',
    departureDate: '',
    accommodationType: 'at my residential address listed above',
    financialMode: 'host-sponsors',
    includeNotary: false,
    visitors: [
      { fullName: '', dob: '', relationship: 'Mother', passportNo: '', homeAddress: '' }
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

  function formatReadableDate(isoStr, fallback) {
    if (!isoStr) return fallback || '[Date]';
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

  function formatPreviewText(raw) {
    return escapeHtml(raw).replace(/\[([^\]]+)\]/g, '<span class="inv-placeholder">[$1]</span>');
  }

  function buildVisitorNamesSummary(visitors) {
    const names = visitors.map((v, i) => (v.fullName || '').trim() || `[Visitor ${i + 1} Full Name]`);
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} and ${names[1]}`;
    return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
  }

  function buildLetterModel() {
    const dest = DESTINATIONS[state.destination] || DESTINATIONS['canada-visitor'];
    const hostName = state.hostName.trim() || '[Host Full Legal Name]';
    const hostDob = formatReadableDate(state.hostDob, '[Host Date of Birth]');
    const hostStatus = state.hostStatus.trim() || '[Citizenship / Residency / Visa Status]';
    const hostOccupation = state.hostOccupation.trim() || '[Job Title & Employer / University]';
    const hostAddress = state.hostAddress.trim() || '[Host Full Residential Address]';
    const hostPhone = state.hostPhone.trim();
    const hostEmail = state.hostEmail.trim();
    const contactLine = [hostPhone, hostEmail].filter(Boolean).join('  |  ');
    const letterDate = formatReadableDate(state.letterDate, '[Date]');
    const recipientLines = (state.recipient || dest.recipient)
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean);

    const visitors = state.visitors.map((v, idx) => ({
      fullName: (v.fullName || '').trim() || `[Visitor ${idx + 1} Full Name]`,
      dob: formatReadableDate(v.dob, '[DOB]'),
      relationship: (v.relationship || '').trim() || '[Relationship]',
      passportNo: (v.passportNo || '').trim() || '[Passport No.]',
      homeAddress: (v.homeAddress || '').trim() || '[Home Country Address]'
    }));

    const visitorNames = buildVisitorNamesSummary(state.visitors);
    const isPlural = visitors.length > 1;
    const isSponsoring = dest.isSuperVisa || state.financialMode === 'host-sponsors';

    const subject = isSponsoring
      ? `LETTER OF INVITATION & FINANCIAL SPONSORSHIP — ${dest.visaLabel.toUpperCase()} (${visitorNames.toUpperCase()})`
      : `LETTER OF INVITATION — ${dest.visaLabel.toUpperCase()} (${visitorNames.toUpperCase()})`;

    const arrival = formatReadableDate(state.arrivalDate, '[Planned Arrival Date]');
    const departure = formatReadableDate(state.departureDate, '[Planned Departure Date]');
    const purposeText = state.purposeText.trim() || '[State clear purpose of visit]';

    const openingPara = `I am writing this formal letter to invite and support the ${dest.visaLabel} application of ${visitorNames} to visit me in ${dest.countryName}. ${purposeText}`;

    const travelPara = dest.isSuperVisa
      ? `${isPlural ? 'My invited relatives intend' : 'My invited relative intends'} to arrive in Canada around ${arrival} for an extended family visit under the Parent and Grandparent Super Visa program. During ${isPlural ? 'their' : 'their'} stay, ${isPlural ? 'they' : 'the visitor'} will reside ${state.accommodationType}.`
      : `The planned travel dates are from ${arrival} to ${departure}. During the stay in ${dest.countryName}, ${isPlural ? 'the visitors' : 'the visitor'} will reside ${state.accommodationType}.`;

    let financePara = '';
    if (dest.isSuperVisa) {
      financePara = `As the host child/grandchild in Canada, I hereby make a formal written promise of full financial support for ${visitorNames} for the entire duration of their stay in Canada, including accommodation, food, living expenses, and local travel. I further confirm that valid Canadian medical insurance covering at least one year of stay (meeting IRCC minimum coverage rules) is being arranged and enclosed with this application.`;
    } else if (state.financialMode === 'host-sponsors') {
      financePara = `As the host and financial sponsor, I take full responsibility for ${visitorNames}'s accommodation, food, daily living costs, and local travel expenses during the entire visit to ${dest.countryName}. To demonstrate my financial capacity, I have enclosed copies of my employment verification, recent bank statements, and proof of legal residence.`;
    } else {
      financePara = `${visitorNames} will bear all personal expenses related to round-trip airfare, travel insurance, food, and sightseeing from personal savings (documented in their attached bank statements), while I will provide complimentary lodging ${state.accommodationType}.`;
    }

    const spouseCount = Math.max(0, Math.min(1, parseInt(state.householdSpouse, 10) || 0));
    const depCount = Math.max(0, parseInt(state.householdDependents, 10) || 0);
    const totalFamilySize = 1 + spouseCount + depCount + visitors.length;

    const superVisaRows = [
      ['Host (Myself)', '1'],
      ['Spouse / Common-Law Partner', String(spouseCount)],
      ['Dependent Children / Other Sponsored Persons', String(depCount)],
      ['Invited Parent(s) / Grandparent(s) in This Application', String(visitors.length)],
      ['Total Family Size for IRCC LICO Income Calculation', String(totalFamilySize)]
    ];

    const hostDocs = isSponsoring
      ? [
          `Copy of Host's Proof of Legal Status (${hostStatus})`,
          'Host Employment Verification Letter & Recent Pay Stubs / Tax Return (NOA)',
          'Recent Host Bank Statements (3–6 months) & Proof of Residence (Lease / Utility Bill)',
          'Proof of Relationship (Birth / Marriage Certificate, where applicable)'
        ]
      : [
          `Copy of Host's Proof of Legal Status (${hostStatus})`,
          'Proof of Residence (Lease Agreement, Property Deed, or Utility Bill)',
          'Proof of Relationship (Birth / Marriage Certificate, where applicable)'
        ];

    const guaranteePara = `I respectfully assure you that ${visitorNames} will fully respect all immigration laws of ${dest.countryName} and will depart promptly prior to the expiration of their authorized stay. Please feel free to contact me at the details above should you require any additional information.`;

    return {
      dest,
      hostName,
      hostDob,
      hostStatus,
      hostOccupation,
      hostAddress,
      contactLine,
      letterDate,
      recipientLines,
      subject,
      openingPara,
      visitors,
      travelPara,
      financePara,
      isSuperVisa: dest.isSuperVisa,
      superVisaRows,
      hostDocs,
      guaranteePara,
      includeNotary: state.includeNotary
    };
  }

  // --- Render Dynamic Visitor Rows ---
  function renderVisitorInputs() {
    const container = els.visitorList;
    container.innerHTML = '';
    const disableRemove = state.visitors.length <= 1;

    state.visitors.forEach((v, idx) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'inv-visitor-row';
      rowEl.innerHTML = `
        <div class="inv-visitor-head">
          <span class="inv-visitor-tag">Visitor #${idx + 1}</span>
          <button type="button" class="inv-remove-btn" data-remove-idx="${idx}" ${disableRemove ? 'disabled aria-disabled="true"' : ''}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14H6L5 6"></path></svg>
            Remove
          </button>
        </div>
        <div class="inv-grid-2">
          <div class="inv-field">
            <label class="inv-field-label" for="vis-name-${idx}">Visitor Full Legal Name</label>
            <input id="vis-name-${idx}" class="inv-input" type="text" data-vis-field="fullName" data-idx="${idx}" placeholder="e.g., Rajeshwari Sharma" value="${escapeHtml(v.fullName)}">
          </div>
          <div class="inv-field">
            <label class="inv-field-label" for="vis-rel-${idx}">Relationship to Host</label>
            <input id="vis-rel-${idx}" class="inv-input" type="text" data-vis-field="relationship" data-idx="${idx}" placeholder="e.g., Mother, Father, Sister, Friend" value="${escapeHtml(v.relationship)}">
          </div>
        </div>
        <div class="inv-grid-2">
          <div class="inv-field">
            <label class="inv-field-label" for="vis-dob-${idx}">Date of Birth</label>
            <input id="vis-dob-${idx}" class="inv-input" type="date" data-vis-field="dob" data-idx="${idx}" value="${escapeHtml(v.dob)}">
          </div>
          <div class="inv-field">
            <label class="inv-field-label" for="vis-pass-${idx}">Passport Number</label>
            <input id="vis-pass-${idx}" class="inv-input" type="text" data-vis-field="passportNo" data-idx="${idx}" placeholder="e.g., N9284102" value="${escapeHtml(v.passportNo)}">
          </div>
        </div>
        <div class="inv-field">
          <label class="inv-field-label" for="vis-addr-${idx}">Visitor Home Country Address</label>
          <input id="vis-addr-${idx}" class="inv-input" type="text" data-vis-field="homeAddress" data-idx="${idx}" placeholder="Street, City, Country" value="${escapeHtml(v.homeAddress)}">
        </div>
      `;
      container.appendChild(rowEl);
    });
  }

  // --- Render Live Formal Paper Preview ---
  function renderPreview() {
    const model = buildLetterModel();
    const paper = els.paper;
    paper.classList.toggle('is-a4', state.pageSize === 'a4');

    const visitorRowsHtml = model.visitors.map(v => `
      <tr>
        <td><strong>${formatPreviewText(v.fullName)}</strong></td>
        <td>${formatPreviewText(v.dob)}</td>
        <td>${formatPreviewText(v.relationship)}</td>
        <td>${formatPreviewText(v.passportNo)}</td>
        <td>${formatPreviewText(v.homeAddress)}</td>
      </tr>
    `).join('');

    const superVisaHtml = model.isSuperVisa
      ? `
        <div class="inv-paper-subhead">Host Household Size Calculation (IRCC Super Visa LICO Requirement)</div>
        <table class="inv-paper-table" aria-label="Super Visa Household Size Calculation">
          <thead>
            <tr>
              <th>Household Category</th>
              <th style="width: 22%;">Count</th>
            </tr>
          </thead>
          <tbody>
            ${model.superVisaRows.map((row, idx) => `
              <tr>
                <td>${idx === model.superVisaRows.length - 1 ? `<strong>${escapeHtml(row[0])}</strong>` : escapeHtml(row[0])}</td>
                <td>${idx === model.superVisaRows.length - 1 ? `<strong>${escapeHtml(row[1])}</strong>` : escapeHtml(row[1])}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `
      : '';

    const notaryHtml = model.includeNotary
      ? `
        <div class="inv-paper-notary">
          <div class="inv-paper-notary-title">${escapeHtml(model.dest.notaryTitle)}</div>
          <p>${escapeHtml(model.dest.notaryLead)}</p>
          <div class="inv-notary-bottom">
            <div>
              <div class="inv-sig-line" style="width: 100%;"><strong>${escapeHtml(model.dest.notaryOfficer)}</strong></div>
            </div>
            <div class="inv-seal-box">Official Seal</div>
          </div>
        </div>
      `
      : '';

    paper.innerHTML = `
      <div class="inv-paper-sender">
        <div class="inv-paper-sender-name">${formatPreviewText(model.hostName)}</div>
        <div>${formatPreviewText(model.hostAddress)}</div>
        ${model.contactLine ? `<div>${escapeHtml(model.contactLine)}</div>` : ''}
      </div>

      <div class="inv-paper-date"><strong>Date:</strong> ${formatPreviewText(model.letterDate)}</div>

      <div class="inv-paper-recipient">
        ${model.recipientLines.map(l => `<div>${formatPreviewText(l)}</div>`).join('')}
      </div>

      <div class="inv-paper-subject">RE: ${formatPreviewText(model.subject)}</div>

      <p>${escapeHtml(model.dest.salutation)}</p>
      <p>${formatPreviewText(model.openingPara)}</p>

      <div class="inv-paper-subhead">1. Invited Visitor Details</div>
      <table class="inv-paper-table" aria-label="Invited Visitor Details">
        <thead>
          <tr>
            <th>Full Name</th>
            <th>Date of Birth</th>
            <th>Relationship</th>
            <th>Passport No.</th>
            <th>Home Address</th>
          </tr>
        </thead>
        <tbody>
          ${visitorRowsHtml}
        </tbody>
      </table>

      <div class="inv-paper-subhead">2. Travel Dates, Purpose &amp; Accommodation</div>
      <p>${formatPreviewText(model.travelPara)}</p>

      <div class="inv-paper-subhead">3. Financial Support &amp; Sponsorship</div>
      <p>${formatPreviewText(model.financePara)}</p>

      <div class="inv-paper-subhead">4. Host Information &amp; Legal Status</div>
      <ul class="inv-paper-ul">
        <li><strong>Host Full Name:</strong> ${formatPreviewText(model.hostName)} (DOB: ${formatPreviewText(model.hostDob)})</li>
        <li><strong>Legal Status:</strong> ${formatPreviewText(model.hostStatus)}</li>
        <li><strong>Occupation:</strong> ${formatPreviewText(model.hostOccupation)}</li>
        <li><strong>Residential Address:</strong> ${formatPreviewText(model.hostAddress)}</li>
      </ul>

      ${superVisaHtml}

      <div class="inv-paper-subhead">5. Enclosed Host Supporting Documents</div>
      <ul class="inv-paper-ul">
        ${model.hostDocs.map(d => `<li>${formatPreviewText(d)}</li>`).join('')}
      </ul>

      <p>${formatPreviewText(model.guaranteePara)}</p>

      <div class="inv-paper-signoff">
        <div>Sincerely,</div>
        <div class="inv-sig-line">
          <strong>${formatPreviewText(model.hostName)}</strong><br>
          <span>Host Signature</span>
        </div>
      </div>

      ${notaryHtml}

      <div class="inv-paper-footer">
        <span>Generated via docqly.com</span>
        <span>${state.pageSize === 'a4' ? 'A4 (210 × 297 mm)' : 'US Letter (8.5 × 11 in)'} &middot; Preview</span>
      </div>
    `;
  }

  // --- Plain Text Builder ---
  function buildPlainText() {
    const m = buildLetterModel();
    const lines = [];
    lines.push(m.hostName);
    lines.push(m.hostAddress);
    if (m.contactLine) lines.push(m.contactLine);
    lines.push('');
    lines.push(`Date: ${m.letterDate}`);
    lines.push('');
    m.recipientLines.forEach(l => lines.push(l));
    lines.push('');
    lines.push(`RE: ${m.subject}`);
    lines.push('');
    lines.push(m.dest.salutation);
    lines.push('');
    lines.push(m.openingPara);
    lines.push('');
    lines.push('1. INVITED VISITOR DETAILS');
    m.visitors.forEach((v, idx) => {
      lines.push(`   ${idx + 1}) ${v.fullName} | DOB: ${v.dob} | Relationship: ${v.relationship} | Passport: ${v.passportNo} | Address: ${v.homeAddress}`);
    });
    lines.push('');
    lines.push('2. TRAVEL DATES, PURPOSE & ACCOMMODATION');
    lines.push(m.travelPara);
    lines.push('');
    lines.push('3. FINANCIAL SUPPORT & SPONSORSHIP');
    lines.push(m.financePara);
    lines.push('');
    lines.push('4. HOST INFORMATION & LEGAL STATUS');
    lines.push(`   - Host Full Name: ${m.hostName} (DOB: ${m.hostDob})`);
    lines.push(`   - Legal Status: ${m.hostStatus}`);
    lines.push(`   - Occupation: ${m.hostOccupation}`);
    lines.push(`   - Address: ${m.hostAddress}`);

    if (m.isSuperVisa) {
      lines.push('');
      lines.push('HOST HOUSEHOLD SIZE CALCULATION (SUPER VISA LICO):');
      m.superVisaRows.forEach(r => lines.push(`   - ${r[0]}: ${r[1]}`));
    }

    lines.push('');
    lines.push('5. ENCLOSED HOST SUPPORTING DOCUMENTS');
    m.hostDocs.forEach(d => lines.push(`   - ${d}`));
    lines.push('');
    lines.push(m.guaranteePara);
    lines.push('');
    lines.push('Sincerely,');
    lines.push('');
    lines.push('____________________________________');
    lines.push(`${m.hostName} (Host Signature)`);

    if (m.includeNotary) {
      lines.push('');
      lines.push('------------------------------------------------------------');
      lines.push(m.dest.notaryTitle);
      lines.push(m.dest.notaryLead);
      lines.push('');
      lines.push('____________________________________        [OFFICIAL SEAL]');
      lines.push(m.dest.notaryOfficer);
    }

    return lines.join('\n');
  }

  function getPdfFilename() {
    const raw = (state.hostName || '').trim();
    if (!raw) return 'Visa-Invitation-Letter-Document.pdf';
    const words = raw.split(/\s+/).filter(Boolean);
    const lastWord = words[words.length - 1] || 'Document';
    const clean = lastWord.replace(/[^A-Za-z0-9_-]/g, '') || 'Document';
    return `Visa-Invitation-Letter-${clean}.pdf`;
  }

  // --- Multi-Page jsPDF Generator (Font-Before-Wrap & Clean Page Breaks) ---
  function downloadOfficialPdf() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      setStatus('PDF library is still loading. Please try again in a moment.', true);
      return;
    }

    const { jsPDF } = window.jspdf;
    const m = buildLetterModel();
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: state.pageSize === 'a4' ? 'a4' : 'letter'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 72; // 1 inch
    const contentWidth = pageWidth - margin * 2;
    const bodySize = 11.2;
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
      const fs = fontSize || bodySize;
      doc.setFont('times', fontStyle || 'normal');
      doc.setFontSize(fs);
      const lh = fs * 1.38;
      const lines = doc.splitTextToSize(String(text || ''), contentWidth);
      for (let i = 0; i < lines.length; i++) {
        checkBreak(lh);
        doc.text(lines[i], margin, y);
        y += lh;
      }
      y += spacingAfter || 0;
    }

    function drawTable(headers, rows, colRatios, boldLastRow) {
      const colWidths = colRatios.map(r => contentWidth * r);
      const padX = 5;
      const padY = 5;
      const tSize = 9.5;
      const tLh = 12.5;

      function drawRow(cells, isHeader, isBoldRow) {
        const wrapped = cells.map((cell, ci) => {
          doc.setFont('times', isHeader || isBoldRow || ci === 0 ? 'bold' : 'normal');
          doc.setFontSize(tSize);
          return doc.splitTextToSize(String(cell || ''), colWidths[ci] - padX * 2);
        });
        const maxLines = Math.max(...wrapped.map(w => Math.max(1, w.length)));
        const rowH = maxLines * tLh + padY * 2;

        if (y + rowH > pageHeight - 86) {
          doc.addPage();
          y = margin;
          if (!isHeader) drawRow(headers, true, false);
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
          doc.setFont('times', isHeader || isBoldRow || ci === 0 ? 'bold' : 'normal');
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

      drawRow(headers, true, false);
      rows.forEach((r, idx) => drawRow(r, false, Boolean(boldLastRow && idx === rows.length - 1)));
      y += 12;
    }

    // 1. Sender & Date & Recipient
    writeBlock(m.hostName, 'bold', 12.5, 2);
    writeBlock(m.hostAddress, 'normal', 10.5, 2);
    if (m.contactLine) writeBlock(m.contactLine, 'normal', 10.5, 2);
    y += 8;

    writeBlock(`Date: ${m.letterDate}`, 'normal', 11, 8);
    m.recipientLines.forEach(line => writeBlock(line, 'normal', 11, 1));
    y += 8;

    // 2. Subject Rule Block
    doc.setDrawColor(40, 40, 40);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
    writeBlock(`RE: ${m.subject}`, 'bold', 11, 4);
    doc.line(margin, y - 4, pageWidth - margin, y - 4);
    y += 12;

    // 3. Salutation & Opening
    writeBlock(m.dest.salutation, 'normal', bodySize, 8);
    writeBlock(m.openingPara, 'normal', bodySize, 10);

    // 4. Invited Visitors Table
    checkBreak(56);
    writeBlock('1. Invited Visitor Details', 'bold', 11.2, 5);
    drawTable(
      ['Full Name', 'DOB', 'Relationship', 'Passport No.', 'Home Address'],
      m.visitors.map(v => [v.fullName, v.dob, v.relationship, v.passportNo, v.homeAddress]),
      [0.21, 0.14, 0.14, 0.16, 0.35],
      false
    );

    // 5. Travel & Financial Sections
    writeBlock('2. Travel Dates, Purpose & Accommodation', 'bold', 11.2, 3);
    writeBlock(m.travelPara, 'normal', bodySize, 10);

    writeBlock('3. Financial Support & Sponsorship', 'bold', 11.2, 3);
    writeBlock(m.financePara, 'normal', bodySize, 10);

    // 6. Host Information
    checkBreak(76);
    writeBlock('4. Host Information & Legal Status', 'bold', 11.2, 4);
    [
      `• Host Full Name: ${m.hostName} (DOB: ${m.hostDob})`,
      `• Legal Status: ${m.hostStatus}`,
      `• Occupation: ${m.hostOccupation}`,
      `• Residential Address: ${m.hostAddress}`
    ].forEach(item => writeBlock(item, 'normal', 10.8, 2));
    y += 8;

    // 7. Super Visa LICO Family Size Table (when active)
    if (m.isSuperVisa) {
      checkBreak(84);
      writeBlock('Host Household Size Calculation (IRCC Super Visa LICO Requirement)', 'bold', 11, 5);
      drawTable(['Household Category', 'Count'], m.superVisaRows, [0.80, 0.20], true);
    }

    // 8. Enclosed Supporting Documents
    checkBreak(72);
    writeBlock('5. Enclosed Host Supporting Documents', 'bold', 11.2, 4);
    m.hostDocs.forEach(item => writeBlock(`• ${item}`, 'normal', 10.8, 2));
    y += 8;

    // 9. Guarantee + Signature (keep together!)
    doc.setFont('times', 'normal');
    doc.setFontSize(bodySize);
    const guarLines = doc.splitTextToSize(m.guaranteePara, contentWidth);
    checkBreak(guarLines.length * (bodySize * 1.38) + 95);
    writeBlock(m.guaranteePara, 'normal', bodySize, 14);

    writeBlock('Sincerely,', 'normal', bodySize, 32);
    doc.setLineWidth(0.75);
    doc.line(margin, y, margin + 210, y);
    y += 14;
    writeBlock(m.hostName, 'bold', 11.2, 2);
    writeBlock('Host Signature', 'normal', 10, 6);

    // 10. Optional Notary Block (Set exact font BEFORE splitTextToSize!)
    if (m.includeNotary) {
      doc.setFont('times', 'normal');
      doc.setFontSize(10.5);
      const leadLines = doc.splitTextToSize(m.dest.notaryLead, contentWidth - 28);
      const boxHeight = 30 + leadLines.length * 14 + 54;
      checkBreak(boxHeight + 10);
      y += 6;

      doc.setDrawColor(60, 60, 60);
      doc.setLineWidth(0.75);
      doc.rect(margin, y, contentWidth, boxHeight, 'S');

      let ny = y + 18;
      doc.setFont('times', 'bold');
      doc.setFontSize(10);
      doc.text(m.dest.notaryTitle, margin + 12, ny);
      ny += 16;

      doc.setFont('times', 'normal');
      doc.setFontSize(10.5);
      leadLines.forEach(line => {
        doc.text(line, margin + 12, ny);
        ny += 14;
      });

      ny += 28;
      const officerW = contentWidth - 144;
      doc.setLineWidth(0.65);
      doc.line(margin + 12, ny, margin + 12 + officerW, ny);
      doc.setFont('times', 'bold');
      doc.setFontSize(9.5);
      doc.text(m.dest.notaryOfficer, margin + 12, ny + 13);

      const sealW = 100;
      const sealH = 50;
      const sealX = margin + contentWidth - sealW - 12;
      const sealY = ny - 26;
      doc.setDrawColor(130, 130, 130);
      doc.setLineDashPattern([3, 2], 0);
      doc.rect(sealX, sealY, sealW, sealH, 'S');
      doc.setLineDashPattern([], 0);
      doc.setTextColor(110, 110, 110);
      doc.setFont('times', 'italic');
      doc.setFontSize(8.5);
      doc.text('OFFICIAL SEAL', sealX + sealW / 2, sealY + sealH / 2 + 3, { align: 'center' });
      doc.setTextColor(0, 0, 0);
    }

    // 11. Subtle Footer on Every Page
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

  function syncDestinationUI() {
    const dest = DESTINATIONS[state.destination] || DESTINATIONS['canada-visitor'];
    els.hostStatus.placeholder = dest.hostStatusPlaceholder;
    els.superVisaBox.style.display = dest.isSuperVisa ? 'block' : 'none';
    if (dest.isSuperVisa) {
      state.financialMode = 'host-sponsors';
      els.financialMode.value = 'host-sponsors';
    }
  }

  function syncFormFromState() {
    els.destination.value = state.destination;
    els.letterDate.value = state.letterDate;
    els.recipient.value = state.recipient;
    els.hostName.value = state.hostName;
    els.hostDob.value = state.hostDob;
    els.hostStatus.value = state.hostStatus;
    els.hostOccupation.value = state.hostOccupation;
    els.hostAddress.value = state.hostAddress;
    els.hostPhone.value = state.hostPhone;
    els.hostEmail.value = state.hostEmail;
    els.householdSpouse.value = String(state.householdSpouse);
    els.householdDependents.value = String(state.householdDependents);
    els.purposePreset.value = state.purposePreset;
    els.purposeText.value = state.purposeText;
    els.arrivalDate.value = state.arrivalDate;
    els.departureDate.value = state.departureDate;
    els.accommodationType.value = state.accommodationType;
    els.financialMode.value = state.financialMode;
    els.includeNotary.checked = state.includeNotary;

    syncPageSizeButtons();
    syncDestinationUI();
    renderVisitorInputs();
    renderPreview();
  }

  function fillSampleData() {
    const dest = DESTINATIONS[state.destination] || DESTINATIONS['canada-visitor'];
    state.letterDate = getTodayISO();
    state.recipient = dest.recipient;
    state.hostName = 'Vikram Singh Patel';
    state.hostDob = '1991-08-22';
    state.hostStatus = dest.id.startsWith('canada')
      ? 'Permanent Resident of Canada'
      : (dest.id === 'uk-visitor' ? 'British Citizen' : 'Lawful Permanent Resident');
    state.hostOccupation = 'Senior Software Engineer at Maple Tech Inc.';
    state.hostAddress = '1450 Yonge Street, Suite 702, Toronto, ON M4T 1Y7, Canada';
    state.hostPhone = '+1 (416) 555-0182';
    state.hostEmail = 'vikram.patel@example.com';
    state.householdSpouse = 1;
    state.householdDependents = 1;
    state.purposePreset = 'family-visit';
    state.purposeText = PURPOSE_TEMPLATES['family-visit'];
    state.arrivalDate = '2027-05-10';
    state.departureDate = '2027-07-05';
    state.accommodationType = 'at my residential address listed above';
    state.financialMode = 'host-sponsors';
    state.includeNotary = true;
    state.visitors = [
      {
        fullName: 'Rajeshwari Patel',
        dob: '1963-03-15',
        relationship: 'Mother',
        passportNo: 'N9284102',
        homeAddress: '42 Civil Lines, Ahmedabad, Gujarat, India'
      },
      {
        fullName: 'Maheshbhai Patel',
        dob: '1960-11-08',
        relationship: 'Father',
        passportNo: 'N9284103',
        homeAddress: '42 Civil Lines, Ahmedabad, Gujarat, India'
      }
    ];

    syncFormFromState();
    setStatus('Sample family invitation loaded (2 visitors). Edit any field or click Download Official PDF.');
  }

  function resetForm() {
    const dest = DESTINATIONS[state.destination] || DESTINATIONS['canada-visitor'];
    state.letterDate = getTodayISO();
    state.recipient = dest.recipient;
    state.hostName = '';
    state.hostDob = '';
    state.hostStatus = '';
    state.hostOccupation = '';
    state.hostAddress = '';
    state.hostPhone = '';
    state.hostEmail = '';
    state.householdSpouse = 0;
    state.householdDependents = 0;
    state.purposePreset = 'family-visit';
    state.purposeText = PURPOSE_TEMPLATES['family-visit'];
    state.arrivalDate = '';
    state.departureDate = '';
    state.accommodationType = 'at my residential address listed above';
    state.financialMode = 'host-sponsors';
    state.includeNotary = false;
    state.visitors = [
      { fullName: '', dob: '', relationship: 'Mother', passportNo: '', homeAddress: '' }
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
      els.copyBtn.classList.add('inv-btn-success');
      els.copyBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg> Copied!';
      setStatus('Plain invitation letter text copied to clipboard.');
      setTimeout(() => {
        els.copyBtn.classList.remove('inv-btn-success');
        els.copyBtn.innerHTML = originalHtml;
      }, 2200);
    } catch (err) {
      setStatus('Could not copy automatically. Please copy from the preview.', true);
    }
  }

  function init() {
    els.destination = document.getElementById('inv-destination');
    els.sizeBtns = Array.from(document.querySelectorAll('.inv-seg-btn'));
    els.sampleBtn = document.getElementById('inv-sample-btn');
    els.resetBtn = document.getElementById('inv-reset-btn');

    els.letterDate = document.getElementById('inv-date');
    els.recipient = document.getElementById('inv-recipient');
    els.hostName = document.getElementById('inv-host-name');
    els.hostDob = document.getElementById('inv-host-dob');
    els.hostStatus = document.getElementById('inv-host-status');
    els.hostOccupation = document.getElementById('inv-host-occupation');
    els.hostAddress = document.getElementById('inv-host-address');
    els.hostPhone = document.getElementById('inv-host-phone');
    els.hostEmail = document.getElementById('inv-host-email');
    els.superVisaBox = document.getElementById('inv-supervisa-box');
    els.householdSpouse = document.getElementById('inv-spouse-count');
    els.householdDependents = document.getElementById('inv-dependents-count');

    els.visitorList = document.getElementById('inv-visitor-list');
    els.addVisitorBtn = document.getElementById('inv-add-visitor-btn');

    els.purposePreset = document.getElementById('inv-purpose-preset');
    els.purposeText = document.getElementById('inv-purpose-text');
    els.arrivalDate = document.getElementById('inv-arrival');
    els.departureDate = document.getElementById('inv-departure');
    els.accommodationType = document.getElementById('inv-accommodation');
    els.financialMode = document.getElementById('inv-financial-mode');
    els.includeNotary = document.getElementById('inv-include-notary');

    els.paper = document.getElementById('inv-paper-preview');
    els.downloadBtn = document.getElementById('inv-download-pdf-btn');
    els.copyBtn = document.getElementById('inv-copy-text-btn');
    els.printBtn = document.getElementById('inv-print-btn');
    els.statusMsg = document.getElementById('inv-status-msg');

    if (!els.paper) return;

    els.destination.addEventListener('change', () => {
      state.destination = els.destination.value;
      const dest = DESTINATIONS[state.destination];
      if (dest) {
        state.pageSize = dest.defaultPageSize;
        state.recipient = dest.recipient;
        els.recipient.value = state.recipient;
      }
      syncPageSizeButtons();
      syncDestinationUI();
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

    els.purposePreset.addEventListener('change', () => {
      state.purposePreset = els.purposePreset.value;
      if (state.purposePreset !== 'custom' && PURPOSE_TEMPLATES[state.purposePreset]) {
        state.purposeText = PURPOSE_TEMPLATES[state.purposePreset];
        els.purposeText.value = state.purposeText;
      }
      renderPreview();
    });

    const bindings = [
      ['letterDate', els.letterDate],
      ['recipient', els.recipient],
      ['hostName', els.hostName],
      ['hostDob', els.hostDob],
      ['hostStatus', els.hostStatus],
      ['hostOccupation', els.hostOccupation],
      ['hostAddress', els.hostAddress],
      ['hostPhone', els.hostPhone],
      ['hostEmail', els.hostEmail],
      ['householdSpouse', els.householdSpouse],
      ['householdDependents', els.householdDependents],
      ['purposeText', els.purposeText],
      ['arrivalDate', els.arrivalDate],
      ['departureDate', els.departureDate],
      ['accommodationType', els.accommodationType],
      ['financialMode', els.financialMode]
    ];

    bindings.forEach(([key, el]) => {
      const evt = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        state[key] = el.value;
        renderPreview();
      });
    });

    els.includeNotary.addEventListener('change', () => {
      state.includeNotary = els.includeNotary.checked;
      renderPreview();
    });

    els.visitorList.addEventListener('input', e => {
      const input = e.target.closest('[data-vis-field]');
      if (!input) return;
      const idx = parseInt(input.dataset.idx, 10);
      const field = input.dataset.visField;
      if (!isNaN(idx) && state.visitors[idx]) {
        state.visitors[idx][field] = input.value;
        renderPreview();
      }
    });

    els.visitorList.addEventListener('click', e => {
      const btn = e.target.closest('[data-remove-idx]');
      if (!btn || btn.disabled) return;
      const idx = parseInt(btn.dataset.removeIdx, 10);
      if (!isNaN(idx) && state.visitors.length > 1) {
        state.visitors.splice(idx, 1);
        renderVisitorInputs();
        renderPreview();
      }
    });

    els.addVisitorBtn.addEventListener('click', () => {
      state.visitors.push({ fullName: '', dob: '', relationship: '', passportNo: '', homeAddress: '' });
      renderVisitorInputs();
      renderPreview();
      const newInput = document.getElementById(`vis-name-${state.visitors.length - 1}`);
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
