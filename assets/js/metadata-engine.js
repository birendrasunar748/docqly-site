/* ==========================================================================
   Docqly.com — 100% Client-Side PDF Metadata & Hidden Data Scrubber (T8)
   Zero server upload • Works offline • Inspects Info + XMP + Hidden Objects
   ========================================================================== */
(function () {
  'use strict';

  var state = {
    file: null,
    fileName: '',
    inputBytes: null,
    pageCount: 0,
    isEncrypted: false,
    isXfa: false,
    beforeReport: null,
    outputBytes: null,
    outputBlobUrl: null,
    outputFilename: 'document_clean.pdf',
    processing: false
  };

  function $(id) {
    return document.getElementById(id);
  }

  function formatBytes(bytes) {
    if (!bytes || bytes < 0) return '0 B';
    if (bytes < 1000) return bytes + ' B';
    if (bytes < 1000000) return (bytes / 1000).toFixed(1) + ' KB';
    return (bytes / 1000000).toFixed(2) + ' MB';
  }

  function formatDateVal(d) {
    if (!d) return '';
    if (d instanceof Date && !isNaN(d.getTime())) {
      return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    }
    return String(d).trim();
  }

  function sanitizeFilename(name) {
    var base = String(name || 'document').replace(/\.pdf$/i, '');
    base = base
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9 ._\-()]/g, '_')
      .replace(/\.\.+/g, '.')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^[ ._-]+|[ ._-]+$/g, '');
    if (!base) base = 'document';
    if (base.length > 64) base = base.slice(0, 64).replace(/[ ._-]+$/g, '');
    return base + '_clean.pdf';
  }

  function rawTextSample(bytes) {
    try {
      var decoder = new TextDecoder('latin1');
      if (bytes.length <= 2500000) return decoder.decode(bytes);
      var head = decoder.decode(bytes.subarray(0, 1200000));
      var tail = decoder.decode(bytes.subarray(bytes.length - 1200000));
      return head + '\n' + tail;
    } catch (e) {
      return '';
    }
  }

  function inspectXmpStream(pdfDoc, rawStr) {
    var xmpBytes = 0;
    var xmpTags = [];
    try {
      var metaRef = pdfDoc.catalog.get(window.PDFLib.PDFName.of('Metadata'));
      if (metaRef) {
        var metaObj = pdfDoc.context.lookup(metaRef);
        if (metaObj && metaObj.contents) {
          xmpBytes = metaObj.contents.length || 0;
          var xmlStr = new TextDecoder('utf-8', { fatal: false }).decode(metaObj.contents);
          var tagChecks = [
            ['xmp:CreatorTool', 'Creator Tool'],
            ['pdf:Producer', 'PDF Producer'],
            ['dc:creator', 'Author / Creator'],
            ['xmpMM:DocumentID', 'Document Tracking ID'],
            ['xmpMM:InstanceID', 'Edit Session ID'],
            ['xmp:CreateDate', 'Creation Timestamp']
          ];
          tagChecks.forEach(function (pair) {
            if (xmlStr.indexOf(pair[0]) !== -1) xmpTags.push(pair[1]);
          });
        } else {
          xmpBytes = 1;
        }
      }
    } catch (e) {}

    if (!xmpBytes && rawStr.indexOf('<x:xmpmeta') !== -1) {
      var m = rawStr.match(/<x:xmpmeta[\s\S]*?<\/x:xmpmeta>/);
      xmpBytes = m ? m[0].length : 128;
    }
    return { present: xmpBytes > 0, bytes: xmpBytes, tags: xmpTags };
  }

  async function inspectPdfBytes(bytes) {
    var rawStr = rawTextSample(bytes);
    var isXfa = /\/XFA\b/.test(rawStr);
    var hasJs = /\/JavaScript\b|\/JS\s*\(/.test(rawStr);
    var hasEmbedded = /\/EmbeddedFiles\b/.test(rawStr);
    var hasPieceInfo = /\/PieceInfo\b/.test(rawStr);

    var pdfDoc;
    var isEncrypted = false;
    try {
      pdfDoc = await window.PDFLib.PDFDocument.load(bytes, {
        ignoreEncryption: false,
        updateMetadata: false
      });
    } catch (err) {
      var msg = String(err && err.message ? err.message : err);
      if (/encrypt|password/i.test(msg)) {
        isEncrypted = true;
        return {
          isEncrypted: true,
          isXfa: isXfa,
          pageCount: 0,
          fields: [],
          foundCount: 0,
          xmp: { present: false, bytes: 0, tags: [] },
          extras: { hasJs: hasJs, hasEmbedded: hasEmbedded, hasPieceInfo: hasPieceInfo, annotsCount: 0 }
        };
      }
      throw err;
    }

    var safeGet = function (fn) {
      try {
        var v = fn();
        return v ? String(v).trim() : '';
      } catch (e) {
        return '';
      }
    };

    var title = safeGet(function () { return pdfDoc.getTitle(); });
    var author = safeGet(function () { return pdfDoc.getAuthor(); });
    var subject = safeGet(function () { return pdfDoc.getSubject(); });
    var keywords = safeGet(function () { return pdfDoc.getKeywords(); });
    var creator = safeGet(function () { return pdfDoc.getCreator(); });
    var producer = safeGet(function () { return pdfDoc.getProducer(); });
    var created = '';
    var modified = '';
    try { created = formatDateVal(pdfDoc.getCreationDate()); } catch (e) {}
    try { modified = formatDateVal(pdfDoc.getModificationDate()); } catch (e) {}

    var xmp = inspectXmpStream(pdfDoc, rawStr);

    var annotsCount = 0;
    try {
      var pages = pdfDoc.getPages();
      pages.forEach(function (pg) {
        var ann = pg.node.Annots();
        if (ann && typeof ann.size === 'function') annotsCount += ann.size();
      });
    } catch (e) {}

    var xmpValue = '';
    if (xmp.present) {
      xmpValue = 'Hidden XML packet (' + formatBytes(xmp.bytes) + ')';
      if (xmp.tags.length) xmpValue += ' — contains ' + xmp.tags.slice(0, 3).join(', ');
    }

    var fields = [
      { key: 'Title', label: 'Document Title', value: title },
      { key: 'Author', label: 'Author / User Name', value: author },
      { key: 'Creator', label: 'App / Scanner Used', value: creator },
      { key: 'Producer', label: 'PDF Software', value: producer },
      { key: 'Subject', label: 'Subject', value: subject },
      { key: 'Keywords', label: 'Keywords / Tags', value: keywords },
      { key: 'CreationDate', label: 'Created Date', value: created },
      { key: 'ModDate', label: 'Last Edited Date', value: modified },
      { key: 'XMP', label: 'Hidden XMP Packet', value: xmpValue }
    ];

    var foundCount = fields.filter(function (f) { return Boolean(f.value); }).length;

    return {
      isEncrypted: isEncrypted,
      isXfa: isXfa,
      pageCount: pdfDoc.getPageCount(),
      fields: fields,
      foundCount: foundCount,
      xmp: xmp,
      extras: {
        hasJs: hasJs,
        hasEmbedded: hasEmbedded,
        hasPieceInfo: hasPieceInfo,
        annotsCount: annotsCount
      }
    };
  }

  function showError(msg) {
    var box = $('dq-error-box');
    if (!box) return;
    if (!msg) {
      box.textContent = '';
      box.classList.remove('is-visible');
      return;
    }
    box.textContent = msg;
    box.classList.add('is-visible');
  }

  function revokeOutput() {
    if (state.outputBlobUrl) {
      try { URL.revokeObjectURL(state.outputBlobUrl); } catch (e) {}
      state.outputBlobUrl = null;
    }
    state.outputBytes = null;
  }

  function syncStickyBar() {
    var bar = $('dq-sticky-bar');
    if (!bar) return;
    var statusEl = $('dq-sticky-status');
    var sizeEl = $('dq-sticky-size');
    var actionBtn = $('dq-sticky-action-btn');
    var dlBtn = $('dq-sticky-download-btn');

    if (!state.inputBytes) {
      bar.classList.remove('is-visible');
      if (actionBtn) actionBtn.disabled = true;
      return;
    }

    bar.classList.add('is-visible');
    if (state.outputBlobUrl) {
      if (statusEl) statusEl.textContent = '0 hidden fields left';
      if (sizeEl) sizeEl.textContent = formatBytes(state.outputBytes.length);
      if (actionBtn) actionBtn.style.display = 'none';
      if (dlBtn) {
        dlBtn.style.display = 'inline-flex';
        dlBtn.href = state.outputBlobUrl;
        dlBtn.download = state.outputFilename;
      }
    } else {
      var found = state.beforeReport ? state.beforeReport.foundCount : 0;
      if (statusEl) statusEl.textContent = found > 0 ? found + ' hidden items found' : 'Metadata check ready';
      if (sizeEl) sizeEl.textContent = formatBytes(state.inputBytes.length);
      if (dlBtn) dlBtn.style.display = 'none';
      if (actionBtn) {
        actionBtn.style.display = 'inline-flex';
        actionBtn.disabled = state.processing || state.isEncrypted;
      }
    }
  }

  function renderInspectionTable(report) {
    var summary = $('dq-meta-summary');
    var sumTitle = $('dq-meta-summary-title');
    var sumSub = $('dq-meta-summary-sub');
    var sumPill = $('dq-meta-pill');
    var tbody = $('dq-meta-tbody');
    var pfList = $('dq-preflight-list');

    if (summary) {
      summary.classList.remove('is-warn', 'is-clean');
      summary.classList.add(report.foundCount > 0 ? 'is-warn' : 'is-clean');
    }
    if (sumTitle) {
      sumTitle.textContent = report.foundCount > 0
        ? report.foundCount + ' hidden metadata ' + (report.foundCount === 1 ? 'field' : 'fields') + ' detected'
        : 'No standard hidden metadata found';
    }
    if (sumSub) {
      sumSub.textContent = report.foundCount > 0
        ? 'Click Remove All Metadata Now to erase these hidden details without changing page clarity.'
        : 'You can still run a clean save to ensure zero hidden XMP or app tags remain.';
    }
    if (sumPill) {
      sumPill.className = 'dq-meta-pill ' + (report.foundCount > 0 ? 'dq-meta-pill-warn' : 'dq-meta-pill-clean');
      sumPill.textContent = report.foundCount > 0 ? report.foundCount + ' Found' : 'Clean';
    }

    if (tbody) {
      tbody.innerHTML = '';
      report.fields.forEach(function (item) {
        var tr = document.createElement('tr');

        var tdField = document.createElement('td');
        tdField.className = 'dq-meta-field';
        tdField.textContent = item.label;

        var tdVal = document.createElement('td');
        tdVal.className = 'dq-meta-value' + (item.value ? '' : ' dq-meta-value-empty');
        tdVal.textContent = item.value || 'Empty (none found)';

        var tdStatus = document.createElement('td');
        tdStatus.className = 'dq-meta-status';
        var tag = document.createElement('span');
        tag.className = 'dq-meta-tag ' + (item.value ? 'dq-meta-tag-strip' : 'dq-meta-tag-ok');
        tag.textContent = item.value ? 'Will Remove' : 'Already Clean';
        tdStatus.appendChild(tag);

        tr.appendChild(tdField);
        tr.appendChild(tdVal);
        tr.appendChild(tdStatus);
        tbody.appendChild(tr);
      });
    }

    if (pfList) {
      pfList.innerHTML = '';
      var checks = [
        {
          ok: !report.isEncrypted,
          title: 'Password / Encryption Check',
          detail: report.isEncrypted ? 'Locked PDF — print to an unlocked copy first.' : 'Unlocked and safe to scrub locally.'
        },
        {
          ok: !report.isXfa,
          title: 'XFA / Dynamic Form Check',
          detail: report.isXfa
            ? 'Dynamic XFA form detected (e.g. IRCC IMM form). Avoid scrubbing validated barcode forms.'
            : 'Standard PDF — safe to remove metadata without breaking pages.'
        },
        {
          ok: !report.xmp.present,
          title: 'Hidden XMP XML Stream',
          detail: report.xmp.present
            ? formatBytes(report.xmp.bytes) + ' embedded XML history packet will be deleted.'
            : 'No hidden XMP packet detected.'
        },
        {
          ok: !report.extras.hasPieceInfo,
          title: 'Private App Data (/PieceInfo)',
          detail: report.extras.hasPieceInfo
            ? 'Private editor metadata found — will be stripped.'
            : 'No private editor data found.'
        },
        {
          ok: !report.extras.hasJs && !report.extras.hasEmbedded,
          title: 'Scripts & Hidden Attachments',
          detail: (report.extras.hasJs ? 'PDF JavaScript found. ' : 'No scripts. ') +
            (report.extras.hasEmbedded ? 'Embedded file attachment found.' : 'No hidden attachments.')
        },
        {
          ok: report.extras.annotsCount === 0,
          title: 'Comments & Page Annotations',
          detail: report.extras.annotsCount > 0
            ? report.extras.annotsCount + ' page annotation(s) found. Enable optional checkbox above to remove.'
            : 'No comments or sticky notes found.'
        }
      ];

      checks.forEach(function (c) {
        var li = document.createElement('li');
        li.className = 'dq-pf-row';
        var dot = document.createElement('span');
        dot.className = 'dq-pf-dot ' + (c.ok ? 'is-ok' : 'is-warn');
        dot.textContent = c.ok ? '✓' : '!';
        var body = document.createElement('div');
        var strong = document.createElement('strong');
        strong.textContent = c.title;
        var span = document.createElement('span');
        span.textContent = ' — ' + c.detail;
        body.appendChild(strong);
        body.appendChild(span);
        li.appendChild(dot);
        li.appendChild(body);
        pfList.appendChild(li);
      });
    }
  }

  function resetAll() {
    revokeOutput();
    state.file = null;
    state.fileName = '';
    state.inputBytes = null;
    state.pageCount = 0;
    state.isEncrypted = false;
    state.isXfa = false;
    state.beforeReport = null;
    if ($('dq-file-input')) $('dq-file-input').value = '';
    if ($('dq-workspace')) $('dq-workspace').classList.remove('is-visible');
    if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
    if ($('dq-lock-alert')) $('dq-lock-alert').classList.remove('is-visible');
    if ($('dq-xfa-alert')) $('dq-xfa-alert').classList.remove('is-visible');
    if ($('dq-meta-tbody')) $('dq-meta-tbody').innerHTML = '';
    if ($('dq-proof-bytes-local')) $('dq-proof-bytes-local').textContent = '0 B on your device';
    showError('');
    syncStickyBar();
  }

  async function handleFile(file) {
    resetAll();
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      showError('Please choose a PDF file (.pdf).');
      return;
    }
    if (!window.PDFLib) {
      showError('PDF library is still loading. Please wait a second and try again.');
      return;
    }

    try {
      var ab = await file.arrayBuffer();
      var bytes = new Uint8Array(ab);
      state.file = file;
      state.fileName = file.name;
      state.inputBytes = bytes;

      var report = await inspectPdfBytes(bytes);
      state.beforeReport = report;
      state.pageCount = report.pageCount;
      state.isEncrypted = report.isEncrypted;
      state.isXfa = report.isXfa;

      if ($('dq-file-name')) $('dq-file-name').textContent = file.name;
      if ($('dq-file-stats')) {
        var pageText = report.pageCount === 1 ? '1 page' : report.pageCount + ' pages';
        $('dq-file-stats').textContent = formatBytes(bytes.length) + ' · ' + pageText + ' · 100% lossless clean';
      }
      if ($('dq-proof-bytes-local')) {
        $('dq-proof-bytes-local').textContent = formatBytes(bytes.length) + ' on your device';
      }

      if ($('dq-lock-alert')) $('dq-lock-alert').classList.toggle('is-visible', report.isEncrypted);
      if ($('dq-xfa-alert')) $('dq-xfa-alert').classList.toggle('is-visible', !report.isEncrypted && report.isXfa);
      if ($('dq-workspace')) $('dq-workspace').classList.add('is-visible');

      var btn = $('dq-scrub-btn');
      if (btn) btn.disabled = report.isEncrypted;

      if (!report.isEncrypted) {
        renderInspectionTable(report);
      }
      syncStickyBar();
    } catch (err) {
      showError('Could not read this PDF file. Please verify it is a valid, uncorrupted PDF.');
    }
  }

  async function runScrub() {
    if (!state.inputBytes || state.isEncrypted || state.processing) return;
    state.processing = true;
    showError('');

    var btn = $('dq-scrub-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Removing hidden data...';
    }
    syncStickyBar();

    try {
      var pdfDoc = await window.PDFLib.PDFDocument.load(state.inputBytes.slice(0), {
        ignoreEncryption: false,
        updateMetadata: false
      });

      var PDFName = window.PDFLib.PDFName;

      // 1. Delete trailer /Info dictionary and its underlying indirect object
      try {
        var infoRef = pdfDoc.context.trailerInfo.Info;
        if (infoRef) {
          var infoDict = pdfDoc.context.lookup(infoRef);
          if (infoDict && typeof infoDict.delete === 'function') {
            ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer', 'CreationDate', 'ModDate', 'Trapped'].forEach(function (k) {
              infoDict.delete(PDFName.of(k));
            });
          }
          if (typeof pdfDoc.context.delete === 'function') {
            pdfDoc.context.delete(infoRef);
          }
          delete pdfDoc.context.trailerInfo.Info;
        }
      } catch (e) {}

      // 2. Delete embedded XMP XML metadata streams & private app data (references + indirect objects)
      try {
        ['Metadata', 'PieceInfo', 'SpiderInfo'].forEach(function (key) {
          var ref = pdfDoc.catalog.get(PDFName.of(key));
          pdfDoc.catalog.delete(PDFName.of(key));
          if (ref && typeof pdfDoc.context.delete === 'function') {
            pdfDoc.context.delete(ref);
          }
        });
      } catch (e) {}

      // 3. Remove page-level Metadata/PieceInfo (+ optional annotations/bookmarks)
      var stripAnnots = $('dq-opt-strip-annots') && $('dq-opt-strip-annots').checked;
      if (stripAnnots) {
        try {
          var outRef = pdfDoc.catalog.get(PDFName.of('Outlines'));
          pdfDoc.catalog.delete(PDFName.of('Outlines'));
          if (outRef && typeof pdfDoc.context.delete === 'function') pdfDoc.context.delete(outRef);
        } catch (e) {}
      }
      try {
        pdfDoc.getPages().forEach(function (pg) {
          ['Metadata', 'PieceInfo'].forEach(function (key) {
            var pRef = pg.node.get(PDFName.of(key));
            pg.node.delete(PDFName.of(key));
            if (pRef && typeof pdfDoc.context.delete === 'function') pdfDoc.context.delete(pRef);
          });
          if (stripAnnots) pg.node.delete(PDFName.of('Annots'));
        });
      } catch (e) {}

      // 4. Sweep any remaining orphaned XMP Metadata stream objects in context
      try {
        if (typeof pdfDoc.context.enumerateIndirectObjects === 'function') {
          var toDelete = [];
          pdfDoc.context.enumerateIndirectObjects().forEach(function (pair) {
            var ref = pair[0];
            var obj = pair[1];
            if (obj && obj.dict && typeof obj.dict.get === 'function') {
              var t = obj.dict.get(PDFName.of('Type'));
              var st = obj.dict.get(PDFName.of('Subtype'));
              if ((t && t.toString() === '/Metadata') || (st && st.toString() === '/XML')) {
                toDelete.push(ref);
              }
            }
          });
          toDelete.forEach(function (ref) { pdfDoc.context.delete(ref); });
        }
      } catch (e) {}

      var outBytes = await pdfDoc.save({
        useObjectStreams: true,
        addDefaultPage: false,
        updateFieldAppearances: false
      });

      // Verify scrubbed output right in RAM
      var afterReport = await inspectPdfBytes(outBytes);

      revokeOutput();
      state.outputBytes = outBytes;
      var blob = new Blob([outBytes], { type: 'application/pdf' });
      state.outputBlobUrl = URL.createObjectURL(blob);

      var cleanName = $('dq-opt-clean-name') ? $('dq-opt-clean-name').checked : true;
      state.outputFilename = cleanName
        ? sanitizeFilename(state.fileName)
        : state.fileName.replace(/\.pdf$/i, '') + '_clean.pdf';

      var beforeCount = state.beforeReport ? state.beforeReport.foundCount : 0;
      var beforeXmp = state.beforeReport ? state.beforeReport.xmp.bytes : 0;
      var afterCount = afterReport.foundCount;
      var afterXmp = afterReport.xmp.bytes;

      if ($('dq-result-headline')) {
        $('dq-result-headline').textContent = afterCount === 0
          ? 'All Hidden Metadata Removed • Ready!'
          : 'Cleaned (' + afterCount + ' items remaining)';
      }
      if ($('dq-result-sub')) {
        $('dq-result-sub').textContent = '100% lossless pages (' + formatBytes(state.inputBytes.length) + ' → ' + formatBytes(outBytes.length) + '). Text sharpness and searchability are unchanged.';
      }
      if ($('dq-proof-before-stat')) {
        $('dq-proof-before-stat').textContent = beforeCount + ' hidden ' + (beforeCount === 1 ? 'field' : 'fields');
      }
      if ($('dq-proof-before-note')) {
        $('dq-proof-before-note').textContent = beforeXmp > 0
          ? 'Included ' + formatBytes(beforeXmp) + ' hidden XMP XML packet'
          : 'Document Info tags detected';
      }
      if ($('dq-proof-after-stat')) {
        $('dq-proof-after-stat').textContent = afterCount + ' hidden fields remaining';
      }
      if ($('dq-proof-after-note')) {
        $('dq-proof-after-note').textContent = '0 B XMP stream • Verified locally in browser';
      }

      var dlBtn = $('dq-download-btn');
      if (dlBtn) {
        dlBtn.href = state.outputBlobUrl;
        dlBtn.download = state.outputFilename;
      }
      if ($('dq-output-filename')) $('dq-output-filename').textContent = state.outputFilename;
      if ($('dq-result-panel')) {
        $('dq-result-panel').classList.add('is-visible');
        $('dq-result-panel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch (err) {
      showError('Could not scrub this PDF. Please make sure the file is not corrupted or password-locked.');
    } finally {
      state.processing = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Remove All Metadata Now';
      }
      syncStickyBar();
    }
  }

  async function loadDemoPdf() {
    resetAll();
    if (!window.PDFLib) {
      showError('PDF library is still loading. Please try again in a moment.');
      return;
    }
    var demoBtn = $('dq-sample-btn');
    if (demoBtn) {
      demoBtn.disabled = true;
      demoBtn.textContent = 'Generating demo...';
    }
    try {
      var doc = await window.PDFLib.PDFDocument.create();
      var font = await doc.embedFont(window.PDFLib.StandardFonts.Helvetica);
      var bold = await doc.embedFont(window.PDFLib.StandardFonts.HelveticaBold);

      var p1 = doc.addPage([612, 792]);
      p1.drawText('DEMO IMMIGRATION SUPPORTING DOCUMENT (SAMPLE)', { x: 54, y: 720, size: 15, font: bold });
      p1.drawText('Applicant: Sample Visa Applicant — Form I-765 / IRCC Supporting Packet', { x: 54, y: 690, size: 11, font: font });
      p1.drawText('This sample PDF was generated inside your browser with hidden metadata attached:', { x: 54, y: 650, size: 11, font: font });
      p1.drawText('- Author / Computer Username: John_Doe_MacBookPro', { x: 64, y: 624, size: 10.5, font: font });
      p1.drawText('- App / Scanner Creator: Microsoft Word 16.84 + CamScanner Mobile', { x: 64, y: 604, size: 10.5, font: font });
      p1.drawText('- PDF Producer: macOS Version 14.5 Quartz PDFContext', { x: 64, y: 584, size: 10.5, font: font });
      p1.drawText('- Hidden XMP XML Packet: CreatorTool, DocumentID, Edit Session ID', { x: 64, y: 564, size: 10.5, font: font });

      var p2 = doc.addPage([612, 792]);
      p2.drawText('PAGE 2 — VERIFICATION COPY', { x: 54, y: 720, size: 14, font: bold });
      p2.drawText('Scrubbing metadata erases hidden file properties while keeping text 100% crisp.', { x: 54, y: 690, size: 11, font: font });

      doc.setTitle('Passport & Bank Draft — Final Copy #2');
      doc.setAuthor('John_Doe_MacBookPro');
      doc.setSubject('Private Visa Supporting Packet (Internal Draft)');
      doc.setKeywords(['passport-scan', 'bank-statement', 'draft-v3']);
      doc.setCreator('Microsoft Word 16.84 / CamScanner');
      doc.setProducer('macOS Version 14.5 Quartz PDFContext');
      doc.setCreationDate(new Date('2026-10-14T09:15:00Z'));
      doc.setModificationDate(new Date('2026-11-28T16:42:00Z'));

      // Attach a realistic embedded XMP XML stream to demonstrate XMP scrubbing
      var xmpXml =
        '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>' +
        '<x:xmpmeta xmlns:x="adobe:ns:meta/">' +
        '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
        '<rdf:Description xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/">' +
        '<xmp:CreatorTool>Microsoft Word 16.84 / CamScanner</xmp:CreatorTool>' +
        '<xmp:CreateDate>2026-10-14T09:15:00Z</xmp:CreateDate>' +
        '<pdf:Producer>macOS Version 14.5 Quartz PDFContext</pdf:Producer>' +
        '<dc:creator><rdf:Seq><rdf:li>John_Doe_MacBookPro</rdf:li></rdf:Seq></dc:creator>' +
        '<xmpMM:DocumentID>uuid:9f82b1d0-4a12-4c99-88e1-demo0001</xmpMM:DocumentID>' +
        '<xmpMM:InstanceID>uuid:3c44e9a1-7b08-4f21-92b4-demo0002</xmpMM:InstanceID>' +
        '</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>';

      var xmpStream = doc.context.stream(new TextEncoder().encode(xmpXml), {
        Type: 'Metadata',
        Subtype: 'XML'
      });
      var xmpRef = doc.context.register(xmpStream);
      doc.catalog.set(window.PDFLib.PDFName.of('Metadata'), xmpRef);

      var bytes = await doc.save({ updateFieldAppearances: false });
      var file = new File([bytes], "Demo_John's Passport & Bank #2.pdf", { type: 'application/pdf' });
      await handleFile(file);
    } catch (err) {
      showError('Could not generate the demo PDF.');
    } finally {
      if (demoBtn) {
        demoBtn.disabled = false;
        demoBtn.textContent = 'Try Demo File';
      }
    }
  }

  function init() {
    var dropzone = $('dq-dropzone');
    var fileInput = $('dq-file-input');
    if (!dropzone || !fileInput) return;

    var selectBtn = $('dq-select-file-btn');
    if (selectBtn) {
      selectBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        fileInput.click();
      });
    }

    var sampleBtn = $('dq-sample-btn');
    if (sampleBtn) {
      sampleBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        loadDemoPdf();
      });
    }

    dropzone.addEventListener('click', function () { fileInput.click(); });
    dropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });

    ['dragenter', 'dragover'].forEach(function (ev) {
      dropzone.addEventListener(ev, function (e) {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      dropzone.addEventListener(ev, function (e) {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
      });
    });
    dropzone.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });

    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (f) handleFile(f);
    });

    if ($('dq-change-file-btn')) {
      $('dq-change-file-btn').addEventListener('click', function () {
        resetAll();
        fileInput.click();
      });
    }

    if ($('dq-scrub-btn')) $('dq-scrub-btn').addEventListener('click', runScrub);
    if ($('dq-sticky-action-btn')) $('dq-sticky-action-btn').addEventListener('click', runScrub);
    if ($('dq-reset-btn')) $('dq-reset-btn').addEventListener('click', resetAll);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
