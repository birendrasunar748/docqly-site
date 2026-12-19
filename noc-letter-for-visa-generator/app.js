/* ==========================================================================
   Docqly.com — NOC (No Objection Certificate) & HR Letter for Visa Generator
   100% Client-Side Vanilla JS + jsPDF v2.5.1 Export
   ========================================================================== */

(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const state = {
    preset: 'employer',
    letterhead: 'digital', // 'digital' | 'preprinted'
    pageSize: 'a4'         // 'a4' | 'letter'
  };

  const SAMPLES = {
    employer: {
      issuerName: 'Horizon Tech Solutions Pvt. Ltd.',
      issuerAddress: '4th Floor, Prestige Tech Park, Outer Ring Road, Bengaluru 560103, India',
      issuerPhone: '+91 80 4123 8900',
      issuerEmail: 'hr@horizontech.example',
      embassyName: 'The Visa Officer, Embassy of France',
      embassyCity: 'New Delhi, India',
      applicantName: 'Priya Nair',
      applicantPassport: 'Z4829104',
      empTitle: 'Senior Software Engineer',
      empType: 'permanent, full-time',
      empJoinDate: '2022-04-11',
      empSalary: 'INR 1,45,000 per month',
      destCountry: 'France and Italy (Schengen Area)',
      visaPurpose: 'tourism and leisure',
      leaveStart: '2027-02-10',
      leaveEnd: '2027-02-23',
      returnDate: '2027-02-24',
      fundingMode: 'self',
      homeCountry: 'India',
      extraNote: 'During her approved absence, ongoing sprint responsibilities will be covered by her team lead.',
      signName: 'Vikram Mehta',
      signTitle: 'Head of Human Resources',
      stamp: true,
      notary: false
    },
    student: {
      issuerName: 'National Institute of Engineering & Sciences',
      issuerAddress: 'Academic Block A, University Road, Pune 411007, India',
      issuerPhone: '+91 20 2560 4412',
      issuerEmail: 'registrar@nies.edu.example',
      embassyName: 'The Visa Officer, Embassy of Germany',
      embassyCity: 'Mumbai, India',
      applicantName: 'Aarav Deshmukh',
      applicantPassport: 'P7192045',
      stuProgram: 'Bachelor of Technology in Computer Science',
      stuSemester: '3rd Year, Semester 6',
      stuId: 'NIES-CS-2024-0812',
      stuEnrollDate: '2024-08-01',
      destCountry: 'Germany (Schengen Area)',
      visaPurpose: 'short-term academic conference or exchange',
      leaveStart: '2027-01-18',
      leaveEnd: '2027-01-29',
      returnDate: '2027-02-01',
      fundingMode: 'self',
      homeCountry: 'India',
      extraNote: 'The student is in good academic standing and is required to attend mid-semester assessments upon return.',
      signName: 'Dr. Kavita Kulkarni',
      signTitle: 'Registrar, Academic Affairs',
      stamp: true,
      notary: false
    },
    selfemployed: {
      issuerName: 'Apex Digital Consulting LLC',
      issuerAddress: 'Suite 302, Business Bay Tower, Dubai, United Arab Emirates',
      issuerPhone: '+971 4 555 0148',
      issuerEmail: 'contact@apexdigital.example',
      embassyName: 'The Visa Officer, Embassy of Italy',
      embassyCity: 'Abu Dhabi, UAE',
      applicantName: 'Karan Malhotra',
      applicantPassport: 'N6194820',
      seRole: 'Founder & Managing Director',
      seBusinessType: 'Registered Digital Marketing & IT Consulting Company',
      seRegNo: 'Trade License No. 984210',
      seEstYear: '2021',
      destCountry: 'Italy and Switzerland (Schengen Area)',
      visaPurpose: 'tourism and leisure',
      leaveStart: '2027-03-10',
      leaveEnd: '2027-03-22',
      returnDate: '2027-03-23',
      fundingMode: 'self',
      homeCountry: 'United Arab Emirates',
      extraNote: 'During my absence, day-to-day client operations will be overseen by my Operations Manager while I remain reachable as needed.',
      signName: 'Karan Malhotra',
      signTitle: 'Founder & Managing Director',
      stamp: true,
      notary: false
    },
    parents: {
      issuerName: 'Rajesh Sharma',
      issuerAddress: '24 Lotus Residency, Kathmandu 44600, Nepal',
      issuerPhone: '+977 98 4100 2233',
      issuerEmail: 'rajesh.sharma@example.com',
      embassyName: 'The Visa Officer, High Commission of Canada',
      embassyCity: 'New Delhi, India',
      applicantName: 'Ananya Sharma',
      applicantPassport: 'PA0928311',
      parChildDob: '2014-06-15',
      parRelation: 'Father',
      parIdNo: 'PA0411920',
      parAccompany: 'her mother, Meera Sharma (Passport No. PA0411921)',
      destCountry: 'Canada',
      visaPurpose: 'visiting family and friends',
      leaveStart: '2027-03-05',
      leaveEnd: '2027-03-25',
      returnDate: '2027-03-26',
      fundingMode: 'issuer',
      homeCountry: 'Nepal',
      extraNote: 'I authorize the accompanying parent to make any routine medical or travel decisions on behalf of our child during this trip.',
      signName: 'Rajesh Sharma',
      signTitle: 'Father / Legal Guardian',
      stamp: false,
      notary: true
    },
    spouse: {
      issuerName: 'Tariq Al-Mansoor',
      issuerAddress: 'Villa 18, Al Barsha 2, Dubai, United Arab Emirates',
      issuerPhone: '+971 50 555 0194',
      issuerEmail: 'tariq.mansoor@example.com',
      embassyName: 'The Entry Clearance Officer, UK Visas and Immigration (UKVI)',
      embassyCity: 'Dubai, UAE',
      applicantName: 'Nadia Al-Mansoor',
      applicantPassport: 'E8821903',
      spRelation: 'husband',
      spIdNo: 'E4491022',
      destCountry: 'United Kingdom',
      visaPurpose: 'tourism and leisure',
      leaveStart: '2027-04-02',
      leaveEnd: '2027-04-14',
      returnDate: '2027-04-15',
      fundingMode: 'issuer',
      homeCountry: 'United Arab Emirates',
      extraNote: 'Copies of our marriage certificate, my passport, and my recent bank statements are enclosed.',
      signName: 'Tariq Al-Mansoor',
      signTitle: 'Spouse / Sponsor',
      stamp: false,
      notary: false
    },
    landlord: {
      issuerName: 'David Thompson (Property Owner)',
      issuerAddress: '14 Cedar Close, Didsbury, Manchester M20 2WQ, United Kingdom',
      issuerPhone: '+44 7700 900412',
      issuerEmail: 'd.thompson.lettings@example.co.uk',
      embassyName: 'The Entry Clearance Officer, UK Visas and Immigration (UKVI)',
      embassyCity: 'United Kingdom',
      applicantName: 'Sneha Verma',
      applicantPassport: 'T5510924',
      llProperty: 'Flat 4B, 28 Oakwood Avenue, Manchester M14 5AB, United Kingdom',
      llTenant: 'Rohan Verma',
      llRooms: '2-bedroom self-contained flat',
      destCountry: 'United Kingdom',
      visaPurpose: 'spouse or partner visa residence',
      leaveStart: '2027-02-01',
      leaveEnd: '2027-08-01',
      returnDate: '',
      fundingMode: 'self',
      homeCountry: 'India',
      extraNote: 'The property meets UK Housing Act 1985 standards and will not become overcrowded with the addition of the applicant.',
      signName: 'David Thompson',
      signTitle: 'Legal Property Owner / Landlord',
      stamp: false,
      notary: false
    }
  };

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDate(iso) {
    if (!iso) return '[Date]';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  function daysBetween(startIso, endIso) {
    if (!startIso || !endIso) return null;
    const s = new Date(startIso + 'T00:00:00');
    const e = new Date(endIso + 'T00:00:00');
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return null;
    return Math.round((e - s) / 86400000) + 1;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function val(id, fallback) {
    const el = $(id);
    const v = el ? el.value.trim() : '';
    return v || fallback;
  }

  function getFormData() {
    return {
      preset: state.preset,
      letterhead: state.letterhead,
      pageSize: state.pageSize,
      issuerName: val('issuer-name', '[Company / Issuer Name]'),
      issueDateRaw: $('issue-date') ? $('issue-date').value : '',
      issueDate: formatDate($('issue-date') ? $('issue-date').value : ''),
      issuerAddress: val('issuer-address', '[Organization / Issuer Address]'),
      issuerPhone: val('issuer-phone', '[Phone Number]'),
      issuerEmail: val('issuer-email', '[Email Address]'),
      embassyName: val('embassy-name', 'The Visa Officer, [Embassy / Consulate Name]'),
      embassyCity: val('embassy-city', '[City, Country]'),
      applicantName: val('applicant-name', '[Applicant Full Name]'),
      applicantPassport: val('applicant-passport', '[Passport Number]'),
      empTitle: val('emp-title', '[Job Title]'),
      empType: val('emp-type', 'permanent, full-time'),
      empJoinDate: formatDate($('emp-join-date') ? $('emp-join-date').value : ''),
      empSalary: $('emp-salary') ? $('emp-salary').value.trim() : '',
      stuProgram: val('stu-program', '[Degree / Academic Program]'),
      stuSemester: val('stu-semester', '[Current Year / Semester]'),
      stuId: val('stu-id', '[Student ID]'),
      stuEnrollDate: formatDate($('stu-enroll-date') ? $('stu-enroll-date').value : ''),
      seRole: val('se-role', '[Founder / Proprietor / Director]'),
      seBusinessType: val('se-business-type', '[Registered Business / Sole Proprietorship]'),
      seRegNo: $('se-reg-no') ? $('se-reg-no').value.trim() : '',
      seEstYear: val('se-est-year', '[Year Established]'),
      parChildDob: formatDate($('par-child-dob') ? $('par-child-dob').value : ''),
      parRelation: val('par-relation', 'Father'),
      parIdNo: val('par-id-no', '[Parent Passport / ID No.]'),
      parAccompany: val('par-accompany', '[Accompanying Parent / Adult Name & Passport No.]'),
      spRelation: val('sp-relation', 'husband'),
      spIdNo: val('sp-id-no', '[Spouse Passport / ID No.]'),
      llProperty: val('ll-property', '[Rental Property Full Address]'),
      llTenant: val('ll-tenant', '[Current Tenant / Sponsor Name]'),
      llRooms: val('ll-rooms', 'residential property'),
      destCountry: val('dest-country', '[Destination Country]'),
      visaPurpose: val('visa-purpose', 'tourism and leisure'),
      leaveStartRaw: $('leave-start') ? $('leave-start').value : '',
      leaveEndRaw: $('leave-end') ? $('leave-end').value : '',
      returnDateRaw: $('return-date') ? $('return-date').value : '',
      leaveStart: formatDate($('leave-start') ? $('leave-start').value : ''),
      leaveEnd: formatDate($('leave-end') ? $('leave-end').value : ''),
      returnDate: formatDate($('return-date') ? $('return-date').value : ''),
      fundingMode: val('funding-mode', 'self'),
      homeCountry: val('home-country', '[Home Country]'),
      extraNote: $('extra-note') ? $('extra-note').value.trim() : '',
      signName: val('sign-name', '[Authorized Signatory Name]'),
      signTitle: val('sign-title', '[Designation / Role]'),
      stamp: $('toggle-stamp') ? $('toggle-stamp').checked : true,
      notary: $('toggle-notary') ? $('toggle-notary').checked : false
    };
  }

  function buildFundingSentence(d) {
    if (d.fundingMode === 'issuer') {
      if (d.preset === 'employer') {
        return `All travel, accommodation, and related expenses for this trip will be sponsored and borne by ${d.issuerName}.`;
      }
      if (d.preset === 'student') {
        return `Travel and participation expenses for this trip are supported/sponsored by ${d.issuerName}.`;
      }
      return `I hereby confirm that I will financially sponsor and cover all travel, accommodation, and daily living expenses for ${d.applicantName} during this visit.`;
    }
    if (d.fundingMode === 'shared') {
      return `Flight and accommodation arrangements are supported by the sponsor/organization, while personal and incidental travel expenses will be covered by ${d.applicantName}.`;
    }
    return `${d.applicantName} will personally bear all travel, accommodation, medical insurance, and living expenses associated with this trip.`;
  }

  function buildDocumentModel(d) {
    const leaveDays = daysBetween(d.leaveStartRaw, d.leaveEndRaw);
    const durationText = leaveDays && leaveDays > 0 ? ` (${leaveDays} days)` : '';
    let subject = '';
    let paragraphs = [];
    let bullets = [];

    if (d.preset === 'employer') {
      subject = `Subject: No Objection Certificate (NOC) & Employment Verification — ${d.applicantName} (Passport No: ${d.applicantPassport})`;
      const salarySentence = d.empSalary
        ? ` The employee's current gross salary is ${d.empSalary}.`
        : '';
      paragraphs.push(
        `This is to certify that ${d.applicantName}, holder of Passport Number ${d.applicantPassport}, is a ${d.empType} employee of ${d.issuerName}. They have been employed with our organization since ${d.empJoinDate} and currently serve in the capacity of ${d.empTitle}.${salarySentence}`
      );
      paragraphs.push(
        `${d.applicantName} has requested leave to travel to ${d.destCountry} for the purpose of ${d.visaPurpose} from ${d.leaveStart} to ${d.leaveEnd}${durationText}. We hereby confirm that ${d.issuerName} has reviewed and approved this leave request and has no objection whatsoever to their travel.`
      );
      bullets = [
        `Approved Leave Period: ${d.leaveStart} to ${d.leaveEnd}${durationText}.`,
        `Expected Return-to-Work Date: ${d.applicantName} is scheduled to resume regular duties at our office on ${d.returnDate}.`,
        `Financial Responsibility: ${buildFundingSentence(d)}`
      ];
      if (d.extraNote) paragraphs.push(d.extraNote);
      paragraphs.push(
        `Should you require any further information or verification regarding ${d.applicantName}'s employment status or leave approval, please feel free to contact us directly at ${d.issuerPhone} or ${d.issuerEmail}.`
      );
    } else if (d.preset === 'student') {
      subject = `Subject: No Objection Certificate (NOC) & Enrollment Verification — ${d.applicantName} (Passport No: ${d.applicantPassport})`;
      paragraphs.push(
        `This is to certify that ${d.applicantName}, holder of Passport Number ${d.applicantPassport} (Student ID: ${d.stuId}), is a bona fide full-time student enrolled at ${d.issuerName} since ${d.stuEnrollDate}. The student is currently pursuing the ${d.stuProgram} (${d.stuSemester}).`
      );
      paragraphs.push(
        `${d.applicantName} has informed the institution of their intention to travel to ${d.destCountry} for ${d.visaPurpose} from ${d.leaveStart} to ${d.leaveEnd}${durationText}. The institution has approved this absence and has no objection to their visa application and travel.`
      );
      bullets = [
        `Approved Absence / Vacation Dates: ${d.leaveStart} to ${d.leaveEnd}${durationText}.`,
        `Expected Return to Classes: ${d.applicantName} is expected to return to ${d.homeCountry} and resume academic attendance on ${d.returnDate}.`,
        `Trip Expenses: ${buildFundingSentence(d)}`
      ];
      if (d.extraNote) paragraphs.push(d.extraNote);
      paragraphs.push(
        `Please contact the Office of the Registrar at ${d.issuerPhone} or ${d.issuerEmail} if your consulate requires any confirmation of enrollment.`
      );
    } else if (d.preset === 'selfemployed') {
      subject = `Subject: Self-Employed Business Owner Declaration & Travel NOC — ${d.applicantName} (Passport No: ${d.applicantPassport})`;
      const regText = d.seRegNo ? ` (${d.seRegNo})` : '';
      paragraphs.push(
        `I, ${d.applicantName}, holder of Passport Number ${d.applicantPassport}, am the ${d.seRole} of ${d.issuerName}, a ${d.seBusinessType}${regText} operating in ${d.homeCountry} since ${d.seEstYear}.`
      );
      paragraphs.push(
        `I am submitting this declaration in support of my visa application to travel to ${d.destCountry} for ${d.visaPurpose} from ${d.leaveStart} to ${d.leaveEnd}${durationText}. Because I own and operate the business, I confirm that my business operations are arranged for my temporary absence and that I will return to ${d.homeCountry} to resume on-site management on ${d.returnDate}.`
      );
      bullets = [
        `Business Entity: ${d.issuerName}${regText}, established ${d.seEstYear}.`,
        `Planned Travel Window: ${d.leaveStart} to ${d.leaveEnd}${durationText}, resuming full office duties on ${d.returnDate}.`,
        `Financial Means: ${buildFundingSentence(d)} Business registration records, tax returns, and bank statements are enclosed.`
      ];
      if (d.extraNote) paragraphs.push(d.extraNote);
      paragraphs.push(
        `Should the Embassy or Consulate require any verification of my business ownership or financial records, please contact my office at ${d.issuerPhone} or ${d.issuerEmail}.`
      );
    } else if (d.preset === 'parents') {
      subject = `Subject: Parental No Objection Certificate (Travel Consent Letter) for Minor — ${d.applicantName} (Passport No: ${d.applicantPassport})`;
      paragraphs.push(
        `I, ${d.issuerName}, holder of Passport/ID Number ${d.parIdNo} and residing at ${d.issuerAddress}, am the ${d.parRelation} and legal guardian of ${d.applicantName}, born on ${d.parChildDob} and holder of Passport Number ${d.applicantPassport}.`
      );
      paragraphs.push(
        `I hereby grant my full consent and confirm that I have no objection to my child, ${d.applicantName}, applying for a visa and traveling to ${d.destCountry} for ${d.visaPurpose} from ${d.leaveStart} to ${d.leaveEnd}${durationText}, accompanied by ${d.parAccompany}.`
      );
      bullets = [
        `Authorized Travel Dates: ${d.leaveStart} to ${d.leaveEnd}${durationText}.`,
        `Return Guarantee: ${d.applicantName} will return to ${d.homeCountry} on or before ${d.returnDate} to continue normal residence and schooling.`,
        `Financial Support: ${buildFundingSentence(d)}`
      ];
      if (d.extraNote) paragraphs.push(d.extraNote);
      paragraphs.push(
        `I can be reached directly at ${d.issuerPhone} or ${d.issuerEmail} should the Embassy or immigration authorities require verification of this parental consent.`
      );
    } else if (d.preset === 'spouse') {
      const spouseRole = d.spRelation === 'wife' ? 'wife' : 'husband';
      const partnerWord = spouseRole === 'husband' ? 'my wife' : 'my husband';
      subject = `Subject: Spouse No Objection Certificate (NOC) for Visa Application — ${d.applicantName} (Passport No: ${d.applicantPassport})`;
      paragraphs.push(
        `I, ${d.issuerName}, holder of Passport/ID Number ${d.spIdNo} and residing at ${d.issuerAddress}, hereby confirm that I am the legally wedded ${spouseRole} of ${d.applicantName}, holder of Passport Number ${d.applicantPassport}.`
      );
      paragraphs.push(
        `I am fully aware of ${partnerWord}'s travel plans to ${d.destCountry} for ${d.visaPurpose} from ${d.leaveStart} to ${d.leaveEnd}${durationText}. I confirm that I have no objection whatsoever to ${partnerWord} applying for a visa and undertaking this international journey.`
      );
      bullets = [
        `Planned Travel Window: ${d.leaveStart} to ${d.leaveEnd}${durationText}.`,
        `Return Commitment: ${d.applicantName} maintains strong family and residential ties in ${d.homeCountry} and will return on or before ${d.returnDate}.`,
        `Financial Arrangements: ${buildFundingSentence(d)}`
      ];
      if (d.extraNote) paragraphs.push(d.extraNote);
      paragraphs.push(
        `Please do not hesitate to contact me at ${d.issuerPhone} or ${d.issuerEmail} if any additional verification is required.`
      );
    } else {
      // landlord
      subject = `Subject: Landlord No Objection Certificate (NOC) for Accommodation — ${d.applicantName} (Passport No: ${d.applicantPassport})`;
      paragraphs.push(
        `I, ${d.issuerName}, am the legal owner and landlord of the residential property situated at ${d.llProperty} (${d.llRooms}), currently let to my tenant, ${d.llTenant}.`
      );
      paragraphs.push(
        `I hereby confirm that I have no objection to ${d.applicantName}, holder of Passport Number ${d.applicantPassport}, residing at the above-mentioned property with ${d.llTenant} during their stay in ${d.destCountry} for ${d.visaPurpose}, commencing ${d.leaveStart}${d.leaveEndRaw ? ` through ${d.leaveEnd}` : ''}.`
      );
      bullets = [
        `Property Address: ${d.llProperty} (${d.llRooms}).`,
        `Authorized Tenant / Host: ${d.llTenant} (rent payments and tenancy are in good standing).`,
        `Occupancy Confirmation: The property has adequate living and sleeping space and will not be overcrowded.`
      ];
      if (d.extraNote) paragraphs.push(d.extraNote);
      paragraphs.push(
        `Should the Visa Officer or Entry Clearance Officer require confirmation of property ownership or tenancy details, please contact me directly at ${d.issuerPhone} or ${d.issuerEmail}.`
      );
    }

    return { subject, paragraphs, bullets };
  }

  function updatePresetVisibility() {
    const groups = ['employer', 'student', 'selfemployed', 'parents', 'spouse', 'landlord'];
    groups.forEach((g) => {
      const el = $(`group-${g}`);
      if (el) el.classList.toggle('is-hidden', g !== state.preset);
    });

    const sec1 = $('sec1-title');
    const sec2 = $('sec2-title');
    const lblIssuer = $('lbl-issuer-name');
    const lblAddr = $('lbl-issuer-address');
    const lblReturn = $('lbl-return-date');
    const fieldReturn = $('field-return-date');
    const lblLeaveStart = $('lbl-leave-start');
    const lblLeaveEnd = $('lbl-leave-end');

    if (state.preset === 'employer') {
      sec1.textContent = 'Company / HR & Embassy Details';
      sec2.textContent = 'Employee & Role Details';
      lblIssuer.textContent = 'Company / Organization Name';
      lblAddr.textContent = 'Company Registered Address';
      lblLeaveStart.textContent = 'Leave Start Date';
      lblLeaveEnd.textContent = 'Leave End Date';
      lblReturn.textContent = 'Return-to-Work Date';
      fieldReturn.classList.remove('is-hidden');
    } else if (state.preset === 'student') {
      sec1.textContent = 'University / School & Embassy Details';
      sec2.textContent = 'Student & Enrollment Details';
      lblIssuer.textContent = 'University / College / School Name';
      lblAddr.textContent = 'Institution Address';
      lblLeaveStart.textContent = 'Approved Break Start';
      lblLeaveEnd.textContent = 'Approved Break End';
      lblReturn.textContent = 'Return-to-Class Date';
      fieldReturn.classList.remove('is-hidden');
    } else if (state.preset === 'selfemployed') {
      sec1.textContent = 'Business / Company & Embassy Details';
      sec2.textContent = 'Owner & Business Registration Details';
      lblIssuer.textContent = 'Business / Company Name';
      lblAddr.textContent = 'Business Office Address';
      lblLeaveStart.textContent = 'Travel Start Date';
      lblLeaveEnd.textContent = 'Travel End Date';
      lblReturn.textContent = 'Return-to-Business Date';
      fieldReturn.classList.remove('is-hidden');
    } else if (state.preset === 'parents') {
      sec1.textContent = 'Authorizing Parent & Embassy Details';
      sec2.textContent = 'Minor Child & Guardian Details';
      lblIssuer.textContent = 'Authorizing Parent Full Name';
      lblAddr.textContent = 'Parent Residential Address';
      lblLeaveStart.textContent = 'Travel Start Date';
      lblLeaveEnd.textContent = 'Travel End Date';
      lblReturn.textContent = 'Expected Return Date';
      fieldReturn.classList.remove('is-hidden');
    } else if (state.preset === 'spouse') {
      sec1.textContent = 'Authorizing Spouse & Embassy Details';
      sec2.textContent = 'Traveler & Relationship Details';
      lblIssuer.textContent = 'Authorizing Spouse Full Name';
      lblAddr.textContent = 'Residential Address';
      lblLeaveStart.textContent = 'Travel Start Date';
      lblLeaveEnd.textContent = 'Travel End Date';
      lblReturn.textContent = 'Expected Return Date';
      fieldReturn.classList.remove('is-hidden');
    } else {
      sec1.textContent = 'Landlord / Owner & Embassy Details';
      sec2.textContent = 'Applicant & Rental Property Details';
      lblIssuer.textContent = 'Landlord / Property Owner Name';
      lblAddr.textContent = 'Landlord Correspondence Address';
      lblLeaveStart.textContent = 'Stay Start Date';
      lblLeaveEnd.textContent = 'Stay End Date (Optional)';
      fieldReturn.classList.add('is-hidden');
    }
  }

  function updateStatusBanner(d) {
    const banner = $('noc-status-banner');
    const textEl = $('noc-status-text');
    const metaEl = $('noc-status-meta');
    if (!banner || !textEl || !metaEl) return;

    const sizeLabel = d.pageSize === 'letter' ? 'US Letter' : 'A4';
    const lhLabel = d.letterhead === 'preprinted' ? 'Pre-Printed Letterhead (1.8" top margin)' : 'Digital Header';
    metaEl.textContent = `${sizeLabel} · ${lhLabel}`;

    banner.classList.remove('is-warn', 'is-error');

    const leaveDays = daysBetween(d.leaveStartRaw, d.leaveEndRaw);
    if (d.leaveStartRaw && d.leaveEndRaw && leaveDays !== null && leaveDays <= 0) {
      banner.classList.add('is-error');
      textEl.textContent = 'Date Error: Leave/Travel End Date must be on or after the Start Date.';
      return;
    }

    if (d.preset !== 'landlord' && d.leaveEndRaw && d.returnDateRaw) {
      const gap = daysBetween(d.leaveEndRaw, d.returnDateRaw);
      if (gap !== null && gap < 2) {
        banner.classList.add('is-error');
        textEl.textContent = 'Date Error: Return-to-Work / Return Date should be after your Leave End Date.';
        return;
      }
    }

    if (d.issueDateRaw) {
      const ageDays = daysBetween(d.issueDateRaw, todayISO());
      if (ageDays !== null && ageDays > 31) {
        banner.classList.add('is-warn');
        textEl.textContent = 'Freshness Tip: Issue date is over 30 days old. Most embassies require an NOC dated within 30 days.';
        return;
      }
    }

    if (leaveDays && leaveDays > 0) {
      const label = d.preset === 'landlord' ? 'stay duration' : 'approved leave';
      textEl.textContent = `Embassy Ready · ${leaveDays} days ${label} · Dates verified`;
    } else {
      textEl.textContent = 'Fill in your details or click "Fill Sample Data" to preview your embassy-ready NOC.';
    }
  }

  function buildFilename(d) {
    const raw = d.applicantName.replace(/\[.*?\]/g, '').trim();
    const parts = raw ? raw.split(/\s+/) : [];
    const last = parts.length ? parts[parts.length - 1].replace(/[^A-Za-z0-9_-]/g, '') : '';
    return last ? `NOC-Letter-for-Visa-${last}.pdf` : 'NOC-Letter-for-Visa.pdf';
  }

  function renderPreview() {
    const d = getFormData();
    const docModel = buildDocumentModel(d);
    const paper = $('noc-paper');
    if (!paper) return;

    updateStatusBanner(d);
    const fnEl = $('preview-filename');
    if (fnEl) fnEl.textContent = buildFilename(d);

    let html = '';

    if (d.letterhead === 'preprinted') {
      html += `<div class="noc-letterhead-spacer">Reserved 1.8" Blank Top Margin for Your Pre-Printed Company / Institution Letterhead<br>(This guide box will NOT appear in your downloaded PDF or printout)</div>`;
    } else {
      html += `<div class="noc-digital-header">
        <p class="noc-digital-header-name">${escapeHtml(d.issuerName)}</p>
        <p class="noc-digital-header-meta">${escapeHtml(d.issuerAddress)}<br>Tel: ${escapeHtml(d.issuerPhone)} &nbsp;|&nbsp; Email: ${escapeHtml(d.issuerEmail)}</p>
      </div>`;
    }

    html += `<p class="noc-paper-date">Date: ${escapeHtml(d.issueDate)}</p>`;
    html += `<div class="noc-paper-to"><strong>To,</strong>\n${escapeHtml(d.embassyName)}\n${escapeHtml(d.embassyCity)}</div>`;
    html += `<p class="noc-paper-subject">${escapeHtml(docModel.subject)}</p>`;
    html += `<p>Dear Sir/Madam,</p>`;

    docModel.paragraphs.slice(0, 2).forEach((p) => {
      html += `<p>${escapeHtml(p)}</p>`;
    });

    if (docModel.bullets.length) {
      html += `<ul class="noc-paper-list">`;
      docModel.bullets.forEach((b) => {
        html += `<li>${escapeHtml(b)}</li>`;
      });
      html += `</ul>`;
    }

    docModel.paragraphs.slice(2).forEach((p) => {
      html += `<p>${escapeHtml(p)}</p>`;
    });

    html += `<p>Thank you for your time and kind consideration.</p>`;
    html += `<p>Yours sincerely,</p>`;

    html += `<div class="noc-paper-sign-row">
      <div class="noc-paper-sign-block">
        <div class="noc-paper-sign-line"></div>
        <strong>${escapeHtml(d.signName)}</strong><br>
        ${escapeHtml(d.signTitle)}<br>
        ${escapeHtml(d.issuerName)}<br>
        ${escapeHtml(d.issuerPhone)} | ${escapeHtml(d.issuerEmail)}
      </div>`;

    if (d.stamp) {
      html += `<div class="noc-paper-stamp-box">OFFICIAL COMPANY /<br>INSTITUTION STAMP<br>OR SEAL</div>`;
    }
    html += `</div>`;

    if (d.notary) {
      html += `<div class="noc-paper-notary">
        <p class="noc-paper-notary-title">Notary Public / Witness Verification (Optional)</p>
        Subscribed and signed before me on this ______ day of ________________, 20____, by <strong>${escapeHtml(d.signName)}</strong>, who proved identity to my satisfaction.<br><br>
        Notary / Witness Signature: ____________________________ &nbsp;&nbsp; Seal / Commission No.: ___________________
      </div>`;
    }

    html += `<div class="noc-paper-footer">
      <span>Page 1 of 1</span>
      <span>Generated locally via docqly.com</span>
    </div>`;

    paper.innerHTML = html;
  }

  function buildPlainText() {
    const d = getFormData();
    const m = buildDocumentModel(d);
    const lines = [];

    if (d.letterhead === 'digital') {
      lines.push(d.issuerName.toUpperCase());
      lines.push(d.issuerAddress);
      lines.push(`Tel: ${d.issuerPhone} | Email: ${d.issuerEmail}`);
      lines.push('------------------------------------------------------------');
      lines.push('');
    } else {
      lines.push('[Print on Official Pre-Printed Company / Institution Letterhead]');
      lines.push('');
    }

    lines.push(`Date: ${d.issueDate}`);
    lines.push('');
    lines.push('To,');
    lines.push(d.embassyName);
    lines.push(d.embassyCity);
    lines.push('');
    lines.push(m.subject);
    lines.push('');
    lines.push('Dear Sir/Madam,');
    lines.push('');
    m.paragraphs.slice(0, 2).forEach((p) => {
      lines.push(p);
      lines.push('');
    });
    if (m.bullets.length) {
      m.bullets.forEach((b) => lines.push(`- ${b}`));
      lines.push('');
    }
    m.paragraphs.slice(2).forEach((p) => {
      lines.push(p);
      lines.push('');
    });
    lines.push('Thank you for your time and kind consideration.');
    lines.push('');
    lines.push('Yours sincerely,');
    lines.push('');
    lines.push('_______________________________');
    lines.push(d.signName);
    lines.push(d.signTitle);
    lines.push(d.issuerName);
    lines.push(`${d.issuerPhone} | ${d.issuerEmail}`);
    if (d.stamp) {
      lines.push('');
      lines.push('[Official Company / Institution Stamp]');
    }
    if (d.notary) {
      lines.push('');
      lines.push('NOTARY PUBLIC / WITNESS VERIFICATION');
      lines.push(`Subscribed and signed before me on ____/____/20____ by ${d.signName}.`);
      lines.push('Signature: ______________________   Seal / Commission No.: _______________');
    }
    return lines.join('\n');
  }

  function buildHrRequestEmail() {
    const d = getFormData();
    const isStudent = d.preset === 'student';
    const recipient = isStudent ? 'Registrar / Academic Office' : 'HR Team / Manager';
    const roleLine = isStudent
      ? `Program / Student ID: ${d.stuProgram} (${d.stuId})`
      : `Designation: ${d.empTitle}`;

    return [
      `Subject: Request for No Objection Certificate (NOC) for ${d.destCountry} Visa Application — ${d.applicantName}`,
      '',
      `Dear ${recipient},`,
      '',
      `I am planning to travel to ${d.destCountry} for ${d.visaPurpose} from ${d.leaveStart} to ${d.leaveEnd} and will return to resume my regular ${isStudent ? 'classes' : 'duties'} on ${d.returnDate}.`,
      '',
      `As part of my visa application to ${d.embassyName}, I kindly request a signed No Objection Certificate (NOC) printed on official letterhead. For your convenience, here are my details:`,
      `- Full Name (as on Passport): ${d.applicantName}`,
      `- Passport Number: ${d.applicantPassport}`,
      `- ${roleLine}`,
      `- Approved Leave Dates: ${d.leaveStart} to ${d.leaveEnd}`,
      `- Return Date: ${d.returnDate}`,
      '',
      `I have also prepared a ready-to-print draft PDF to save time. Please let me know if you need any additional information.`,
      '',
      `Thank you very much for your support.`,
      '',
      `Best regards,`,
      d.applicantName
    ].join('\n');
  }

  function generatePDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      alert('PDF library is still loading. Please try again in a second.');
      return;
    }

    const d = getFormData();
    const m = buildDocumentModel(d);
    const { jsPDF } = window.jspdf;
    const format = d.pageSize === 'letter' ? 'letter' : 'a4';
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format });

    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const marginX = 64;
    const contentW = pageW - marginX * 2;
    const bottomLimit = pageH - 68;
    let y = d.letterhead === 'preprinted' ? 130 : 58;

    function ensureSpace(needed) {
      if (y + needed > bottomLimit) {
        doc.addPage();
        y = 64;
      }
    }

    function writeWrapped(text, fontStyle, fontSize, lineH, gapAfter) {
      doc.setFont('times', fontStyle);
      doc.setFontSize(fontSize);
      const lines = doc.splitTextToSize(text, contentW);
      const blockH = lines.length * lineH;
      ensureSpace(blockH);
      doc.text(lines, marginX, y);
      y += blockH + (gapAfter || 0);
    }

    // Header (Digital only; Pre-Printed intentionally stays blank at top)
    if (d.letterhead === 'digital') {
      doc.setFont('times', 'bold');
      doc.setFontSize(14);
      const nameLines = doc.splitTextToSize(d.issuerName.toUpperCase(), contentW);
      doc.text(nameLines, marginX, y);
      y += nameLines.length * 17;

      doc.setFont('times', 'normal');
      doc.setFontSize(10);
      const meta1 = doc.splitTextToSize(d.issuerAddress, contentW);
      doc.text(meta1, marginX, y);
      y += meta1.length * 13;

      const meta2 = doc.splitTextToSize(`Tel: ${d.issuerPhone}  |  Email: ${d.issuerEmail}`, contentW);
      doc.text(meta2, marginX, y);
      y += meta2.length * 13 + 4;

      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(1.2);
      doc.line(marginX, y, pageW - marginX, y);
      y += 20;
    }

    // Date
    writeWrapped(`Date: ${d.issueDate}`, 'bold', 11.5, 15, 12);

    // Recipient
    writeWrapped('To,', 'bold', 11.5, 15, 0);
    writeWrapped(d.embassyName, 'normal', 11.5, 15, 0);
    writeWrapped(d.embassyCity, 'normal', 11.5, 15, 12);

    // Subject
    writeWrapped(m.subject, 'bold', 11.5, 15, 12);

    // Salutation
    writeWrapped('Dear Sir/Madam,', 'normal', 11.5, 15.5, 10);

    // First 2 paragraphs
    m.paragraphs.slice(0, 2).forEach((p) => {
      writeWrapped(p, 'normal', 11.5, 15.5, 9);
    });

    // Bullet points
    if (m.bullets.length) {
      const bulletIndent = 14;
      m.bullets.forEach((b) => {
        doc.setFont('times', 'normal');
        doc.setFontSize(11.5);
        const lines = doc.splitTextToSize(`•  ${b}`, contentW - bulletIndent);
        ensureSpace(lines.length * 15.5 + 4);
        doc.text(lines, marginX + bulletIndent, y);
        y += lines.length * 15.5 + 4;
      });
      y += 6;
    }

    // Remaining paragraphs
    m.paragraphs.slice(2).forEach((p) => {
      writeWrapped(p, 'normal', 11.5, 15.5, 9);
    });

    // Keep Closing + Signatory + Stamp together cleanly
    const signBlockNeeded = 135;
    ensureSpace(signBlockNeeded);

    writeWrapped('Thank you for your time and kind consideration.', 'normal', 11.5, 15.5, 10);
    writeWrapped('Yours sincerely,', 'normal', 11.5, 15.5, 34);

    const signTopY = y;
    doc.setDrawColor(17, 24, 39);
    doc.setLineWidth(0.7);
    doc.line(marginX, y, marginX + 185, y);
    y += 14;

    doc.setFont('times', 'bold');
    doc.setFontSize(11.5);
    doc.text(d.signName, marginX, y);
    y += 14;

    doc.setFont('times', 'normal');
    doc.setFontSize(10.5);
    doc.text(d.signTitle, marginX, y);
    y += 13;
    doc.text(d.issuerName, marginX, y);
    y += 13;
    doc.text(`${d.issuerPhone} | ${d.issuerEmail}`, marginX, y);
    y += 14;

    if (d.stamp) {
      const boxW = 145;
      const boxH = 66;
      const boxX = pageW - marginX - boxW;
      const boxY = signTopY - 16;
      doc.setDrawColor(100, 116, 139);
      doc.setLineWidth(0.7);
      if (typeof doc.setLineDashPattern === 'function') {
        doc.setLineDashPattern([3, 3], 0);
      }
      doc.rect(boxX, boxY, boxW, boxH);
      if (typeof doc.setLineDashPattern === 'function') {
        doc.setLineDashPattern([], 0);
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('OFFICIAL COMPANY /', boxX + boxW / 2, boxY + 26, { align: 'center' });
      doc.text('INSTITUTION STAMP', boxX + boxW / 2, boxY + 37, { align: 'center' });
      doc.text('OR SEAL', boxX + boxW / 2, boxY + 48, { align: 'center' });
      doc.setTextColor(17, 24, 39);
    }

    // Optional Notary Block (setFont BEFORE splitTextToSize!)
    if (d.notary) {
      y += 14;
      const boxPadX = 14;
      const innerW = contentW - boxPadX * 2;
      doc.setFont('times', 'normal');
      doc.setFontSize(10);
      const notaryBody = `Subscribed and signed before me on this ______ day of ________________, 20____, by ${d.signName}, who proved identity to my satisfaction.`;
      const notaryLines = doc.splitTextToSize(notaryBody, innerW);
      const sigLine = 'Notary / Witness Signature: _________________________   Seal / Commission No.: _______________';
      const sigLines = doc.splitTextToSize(sigLine, innerW);
      const boxH = 26 + notaryLines.length * 13 + 12 + sigLines.length * 13 + 12;

      ensureSpace(boxH + 8);
      doc.setDrawColor(55, 65, 81);
      doc.setLineWidth(0.8);
      doc.rect(marginX, y, contentW, boxH);

      let ny = y + 16;
      doc.setFont('times', 'bold');
      doc.setFontSize(10);
      doc.text('NOTARY PUBLIC / WITNESS VERIFICATION', marginX + boxPadX, ny);
      ny += 14;

      doc.setFont('times', 'normal');
      doc.setFontSize(10);
      doc.text(notaryLines, marginX + boxPadX, ny);
      ny += notaryLines.length * 13 + 12;

      doc.text(sigLines, marginX + boxPadX, ny);
      y += boxH + 10;
    }

    // Add subtle footer to every page
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(107, 114, 128);
      doc.text(`Page ${i} of ${totalPages}`, marginX, pageH - 28);
      doc.text('Generated via docqly.com', pageW - marginX, pageH - 28, { align: 'right' });
    }

    doc.save(buildFilename(d));
  }

  function applySample(presetKey) {
    const s = SAMPLES[presetKey] || SAMPLES.employer;
    const map = {
      'issuer-name': s.issuerName,
      'issue-date': todayISO(),
      'issuer-address': s.issuerAddress,
      'issuer-phone': s.issuerPhone,
      'issuer-email': s.issuerEmail,
      'embassy-name': s.embassyName,
      'embassy-city': s.embassyCity,
      'applicant-name': s.applicantName,
      'applicant-passport': s.applicantPassport,
      'emp-title': s.empTitle || '',
      'emp-type': s.empType || 'permanent, full-time',
      'emp-join-date': s.empJoinDate || '',
      'emp-salary': s.empSalary || '',
      'stu-program': s.stuProgram || '',
      'stu-semester': s.stuSemester || '',
      'stu-id': s.stuId || '',
      'stu-enroll-date': s.stuEnrollDate || '',
      'se-role': s.seRole || '',
      'se-business-type': s.seBusinessType || '',
      'se-reg-no': s.seRegNo || '',
      'se-est-year': s.seEstYear || '',
      'par-child-dob': s.parChildDob || '',
      'par-relation': s.parRelation || 'Father',
      'par-id-no': s.parIdNo || '',
      'par-accompany': s.parAccompany || '',
      'sp-relation': s.spRelation || 'husband',
      'sp-id-no': s.spIdNo || '',
      'll-property': s.llProperty || '',
      'll-tenant': s.llTenant || '',
      'll-rooms': s.llRooms || '',
      'dest-country': s.destCountry,
      'visa-purpose': s.visaPurpose,
      'leave-start': s.leaveStart,
      'leave-end': s.leaveEnd,
      'return-date': s.returnDate || '',
      'funding-mode': s.fundingMode,
      'home-country': s.homeCountry,
      'extra-note': s.extraNote || '',
      'sign-name': s.signName,
      'sign-title': s.signTitle
    };

    Object.keys(map).forEach((id) => {
      const el = $(id);
      if (el) el.value = map[id];
    });

    if ($('toggle-stamp')) $('toggle-stamp').checked = Boolean(s.stamp);
    if ($('toggle-notary')) $('toggle-notary').checked = Boolean(s.notary);

    renderPreview();
  }

  function resetForm() {
    document.querySelectorAll('.noc-form-panel input[type="text"], .noc-form-panel input[type="email"], .noc-form-panel input[type="date"], .noc-form-panel textarea').forEach((el) => {
      el.value = '';
    });
    if ($('issue-date')) $('issue-date').value = todayISO();
    if ($('toggle-stamp')) $('toggle-stamp').checked = state.preset === 'employer' || state.preset === 'student' || state.preset === 'selfemployed';
    if ($('toggle-notary')) $('toggle-notary').checked = state.preset === 'parents';
    renderPreview();
  }

  async function copyToClipboard(text, btn, doneLabel) {
    const original = btn.textContent;
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    btn.textContent = doneLabel;
    setTimeout(() => {
      btn.textContent = original;
    }, 1800);
  }

  function init() {
    if ($('issue-date')) $('issue-date').value = todayISO();

    // Preset selector
    const presetSel = $('noc-preset');
    if (presetSel) {
      presetSel.addEventListener('change', () => {
        state.preset = presetSel.value;
        updatePresetVisibility();
        if ($('toggle-stamp')) $('toggle-stamp').checked = state.preset === 'employer' || state.preset === 'student' || state.preset === 'selfemployed';
        if ($('toggle-notary')) $('toggle-notary').checked = state.preset === 'parents';
        renderPreview();
      });
    }

    // Letterhead toggle buttons
    document.querySelectorAll('[data-letterhead]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.letterhead = btn.getAttribute('data-letterhead');
        document.querySelectorAll('[data-letterhead]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        renderPreview();
      });
    });

    // Paper size toggle buttons
    document.querySelectorAll('[data-pagesize]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.pageSize = btn.getAttribute('data-pagesize');
        document.querySelectorAll('[data-pagesize]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        renderPreview();
      });
    });

    // Form live bindings
    document.querySelectorAll('.noc-form-panel input, .noc-form-panel select, .noc-form-panel textarea').forEach((el) => {
      el.addEventListener('input', renderPreview);
      el.addEventListener('change', renderPreview);
    });

    // Action buttons
    if ($('btn-sample')) $('btn-sample').addEventListener('click', () => applySample(state.preset));
    if ($('btn-reset')) $('btn-reset').addEventListener('click', resetForm);
    if ($('btn-download-pdf')) $('btn-download-pdf').addEventListener('click', generatePDF);
    if ($('btn-copy-text')) {
      $('btn-copy-text').addEventListener('click', (e) => {
        copyToClipboard(buildPlainText(), e.currentTarget, 'Copied!');
      });
    }
    if ($('btn-copy-hr-email')) {
      $('btn-copy-hr-email').addEventListener('click', (e) => {
        copyToClipboard(buildHrRequestEmail(), e.currentTarget, 'HR Email Copied!');
      });
    }
    if ($('btn-print')) $('btn-print').addEventListener('click', () => window.print());

    updatePresetVisibility();
    renderPreview();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
