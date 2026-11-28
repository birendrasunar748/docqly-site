/* ==========================================================================
   Docqly.com — Shared Enterprise Client-Side PDF Pre-Flight, Compression &
   Flattening Engine (Powers T1 IRCC, T2 NVC CEAC, T3 USCIS, T4 Flatten)
   100% Browser RAM Processing | Zero Server Uploads | Works in Airplane Mode
   ========================================================================== */
(function () {
  'use strict';

  var PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var MAX_CANVAS_SIDE = 2200;

  var PRESET_DEFS = {
    // T1: Canada IRCC
    'ircc-4mb': {
      portalLabel: 'IRCC Secure / PR / Citizenship (4 MB Limit)',
      portalHardBytes: 4000000,
      targetBytes: 3850000,
      mode: 'compress',
      forceRebuild: false
    },
    'ircc-2mb': {
      portalLabel: 'IRCC Web Form / Strict (2 MB Limit)',
      portalHardBytes: 2000000,
      targetBytes: 1900000,
      mode: 'compress',
      forceRebuild: false
    },
    'ircc-5mb': {
      portalLabel: 'IRCC Portal New (5 MB Limit)',
      portalHardBytes: 5000000,
      targetBytes: 4800000,
      mode: 'compress',
      forceRebuild: false
    },
    // T2: NVC / CEAC
    'ceac-2mb': {
      portalLabel: 'NVC / CEAC Standard (2 MB Limit + Image Fix)',
      portalHardBytes: 2000000,
      targetBytes: 1900000,
      mode: 'compress',
      forceRebuild: true
    },
    'ceac-1mb': {
      portalLabel: 'NVC / CEAC Ultra-Safe (1 MB Target)',
      portalHardBytes: 1000000,
      targetBytes: 940000,
      mode: 'compress',
      forceRebuild: true
    },
    'ceac-500kb': {
      portalLabel: 'NVC Single-Page Compact (500 KB Target)',
      portalHardBytes: 500000,
      targetBytes: 470000,
      mode: 'compress',
      forceRebuild: true
    },
    // T3: USCIS Online Filing
    'uscis-6mb': {
      portalLabel: 'USCIS Form I-765 / OPT (6 MB Limit)',
      portalHardBytes: 6000000,
      targetBytes: 5750000,
      mode: 'compress',
      forceRebuild: false
    },
    'uscis-12mb': {
      portalLabel: 'USCIS Online Filing Max (12 MB Limit)',
      portalHardBytes: 12000000,
      targetBytes: 11500000,
      mode: 'compress',
      forceRebuild: false
    },
    'uscis-4mb': {
      portalLabel: 'USCIS Compact Packet (4 MB Target)',
      portalHardBytes: 4000000,
      targetBytes: 3850000,
      mode: 'compress',
      forceRebuild: false
    },
    // T4: Offline Fillable PDF Flattener
    'flatten-150': {
      portalLabel: 'Standard Flatten (150 DPI Crisp Text)',
      portalHardBytes: 12000000,
      targetBytes: 12000000,
      mode: 'flatten',
      fixedScale: 2.08, // ~150 DPI
      fixedQuality: 0.86,
      forceRebuild: true
    },
    'flatten-200': {
      portalLabel: 'High-Clarity Flatten (200 DPI Archival)',
      portalHardBytes: 20000000,
      targetBytes: 20000000,
      mode: 'flatten',
      fixedScale: 2.75, // ~198 DPI (clamped by MAX_CANVAS_SIDE on mobile)
      fixedQuality: 0.88,
      forceRebuild: true
    },
    'flatten-4mb': {
      portalLabel: 'Flatten + Compress Under 4 MB (IRCC)',
      portalHardBytes: 4000000,
      targetBytes: 3850000,
      mode: 'compress',
      forceRebuild: true
    },
    'flatten-2mb': {
      portalLabel: 'Flatten + Compress Under 2 MB (CEAC)',
      portalHardBytes: 2000000,
      targetBytes: 1900000,
      mode: 'compress',
      forceRebuild: true
    }
  };

  var state = {
    toolId: 'ircc',
    file: null,
    inputBytes: null,
    pageCount: 0,
    isEncrypted: false,
    isXfa: false,
    formFieldCount: 0,
    annotationCount: 0,
    filenameClean: true,
    sanitizedFilename: '',
    presetId: 'ircc-4mb',
    preset: PRESET_DEFS['ircc-4mb'],
    outputBytes: null,
    outputBlobUrl: null,
    outputFilename: '',
    previewPdfDoc: null,
    previewRenderTask: null,
    previewPageNum: 1,
    previewZoom2x: false,
    previewBaseCssWidth: 520,
    isProcessing: false,
    cancelRequested: false,
    totalLocalBytesProcessed: 0
  };

  function $(id) {
    return document.getElementById(id);
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1000000) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1000000).toFixed(2) + ' MB';
  }

  function formatMiB(bytes) {
    return (bytes / (1024 * 1024)).toFixed(2) + ' MiB';
  }

  function yieldToUi() {
    return new Promise(function (resolve) {
      setTimeout(resolve, 0);
    });
  }

  function sanitizeFilename(originalName) {
    var base = originalName.replace(/\.pdf$/i, '');
    var cleaned = base
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9 ._\-()]/g, '_')
      .replace(/\.\.+/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^[_.\s-]+|[_.\s-]+$/g, '');

    if (!cleaned) cleaned = 'document_portal_ready';
    if (cleaned.length > 82) {
      cleaned = cleaned.slice(0, 82).replace(/[_.\s-]+$/, '');
    }
    var suffix = state.toolId === 'flatten' ? '_flattened.pdf' : '_docqly.pdf';
    return cleaned + suffix;
  }

  function isPortalSafeFilename(name) {
    if (!name || name.length > 100) return false;
    if (name.indexOf('..') !== -1) return false;
    return /^[A-Za-z0-9 ._\-()]+$/.test(name);
  }

  function bytesContainAscii(bytes, needle) {
    var nLen = needle.length;
    var limit = bytes.length - nLen;
    if (limit < 0) return false;
    var first = needle.charCodeAt(0);
    for (var i = 0; i <= limit; i++) {
      if (bytes[i] !== first) continue;
      var match = true;
      for (var j = 1; j < nLen; j++) {
        if (bytes[i + j] !== needle.charCodeAt(j)) {
          match = false;
          break;
        }
      }
      if (match) return true;
    }
    return false;
  }

  function configurePdfJsWorker() {
    if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
    }
  }

  function updateLocalProofCounter(addedBytes) {
    state.totalLocalBytesProcessed += addedBytes;
    var el = $('dq-proof-bytes-local');
    if (el) {
      el.textContent = formatBytes(state.totalLocalBytesProcessed) + ' in RAM';
    }
  }

  function revokeOutputResources() {
    if (state.previewRenderTask) {
      try {
        state.previewRenderTask.cancel();
      } catch (e) {}
      state.previewRenderTask = null;
    }
    if (state.outputBlobUrl) {
      URL.revokeObjectURL(state.outputBlobUrl);
      state.outputBlobUrl = null;
    }
    if (state.previewPdfDoc) {
      try {
        state.previewPdfDoc.destroy();
      } catch (e) {}
      state.previewPdfDoc = null;
    }
  }

  function showError(msg) {
    var box = $('dq-error-box');
    if (!box) return;
    if (msg) {
      box.textContent = msg;
      box.classList.add('is-visible');
    } else {
      box.textContent = '';
      box.classList.remove('is-visible');
    }
  }

  function updateProgress(percent, label, detail) {
    var box = $('dq-progress-box');
    var fill = $('dq-progress-fill');
    var pct = $('dq-progress-pct');
    var txt = $('dq-progress-label');
    var sub = $('dq-progress-sub');
    if (!box) return;
    box.classList.add('is-visible');
    var clamped = Math.max(0, Math.min(100, Math.round(percent)));
    fill.style.width = clamped + '%';
    pct.textContent = clamped + '%';
    if (label) txt.textContent = label;
    if (detail !== undefined) sub.textContent = detail;
  }

  function hideProgress() {
    var box = $('dq-progress-box');
    if (box) box.classList.remove('is-visible');
  }

  // =========================================================================
  // Mobile Sticky Bottom Action Bar Sync
  // =========================================================================
  function syncStickyBar() {
    var bar = $('dq-sticky-bar');
    if (!bar) return;

    var statusEl = $('dq-sticky-status');
    var sizeEl = $('dq-sticky-size');
    var actionBtn = $('dq-sticky-action-btn');
    var dlLink = $('dq-sticky-download-btn');

    if (!state.file) {
      bar.classList.remove('is-visible');
      document.body.classList.remove('dq-has-sticky-bar');
      return;
    }

    bar.classList.add('is-visible');
    document.body.classList.add('dq-has-sticky-bar');

    if (state.outputBlobUrl && state.outputBytes) {
      statusEl.textContent = 'Ready to Download';
      sizeEl.textContent = formatBytes(state.outputBytes.length) + ' (' + formatMiB(state.outputBytes.length) + ')';
      actionBtn.style.display = 'none';
      dlLink.style.display = 'inline-flex';
      dlLink.href = state.outputBlobUrl;
      dlLink.download = state.outputFilename;
    } else {
      dlLink.style.display = 'none';
      actionBtn.style.display = 'inline-flex';
      statusEl.textContent = state.isProcessing ? 'Processing Locally...' : 'Loaded Locally';
      sizeEl.textContent = formatBytes(state.file.size) + (state.pageCount ? ' • ' + state.pageCount + 'p' : '');
      var mainBtn = $('dq-compress-btn');
      actionBtn.disabled = mainBtn ? mainBtn.disabled : true;
    }
  }

  function updateCompressButtonState() {
    var btn = $('dq-compress-btn');
    if (!btn) return;
    if (!state.file || state.isProcessing || state.isEncrypted) {
      btn.disabled = true;
      syncStickyBar();
      return;
    }
    if (state.isXfa) {
      var confirmBox = $('dq-xfa-confirm-checkbox');
      btn.disabled = !(confirmBox && confirmBox.checked);
      syncStickyBar();
      return;
    }
    btn.disabled = false;
    syncStickyBar();
  }

  // =========================================================================
  // 6-Point Pre-Flight Compliance Inspector (Portal-Aware)
  // =========================================================================
  function renderPreflightChecks() {
    var list = $('dq-preflight-list');
    var summaryBadge = $('dq-preflight-badge');
    if (!list || !state.file) return;

    var checks = [];
    var failCount = 0;
    var warnCount = 0;
    var sizeBytes = state.file.size;
    var hard = state.preset.portalHardBytes;
    var target = state.preset.targetBytes;

    // 1. File Size / Portal Limit Check
    if (state.preset.mode === 'flatten') {
      checks.push({
        status: 'info',
        label: 'FLATTEN',
        title: '1. Static Flatten Mode (' + state.preset.portalLabel + ')',
        detail: 'Input size: ' + formatBytes(sizeBytes) + ' (' + formatMiB(sizeBytes) + '). Every page will be locked into clean non-editable visual pages.'
      });
    } else if (sizeBytes <= target) {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '1. File Size vs Portal Ceiling (' + state.preset.portalLabel + ')',
        detail: formatBytes(sizeBytes) + ' (' + formatMiB(sizeBytes) + ') is safely under the ' + formatBytes(hard) + ' ceiling.'
      });
    } else if (sizeBytes <= hard) {
      warnCount++;
      checks.push({
        status: 'warn',
        label: 'WARN',
        title: '1. File Size Very Close to Portal Ceiling',
        detail: formatBytes(sizeBytes) + ' (' + formatMiB(sizeBytes) + ') sits near the ' + formatBytes(hard) + ' cap. Calibrating to ' + formatBytes(target) + ' prevents MiB/MB rounding errors.'
      });
    } else {
      failCount++;
      checks.push({
        status: 'fail',
        label: 'OVER',
        title: '1. File Size Exceeds Portal Limit',
        detail: formatBytes(sizeBytes) + ' (' + formatMiB(sizeBytes) + ') exceeds ' + formatBytes(hard) + ' by ' + formatBytes(sizeBytes - hard) + '. Target: ' + formatBytes(target) + '.'
      });
    }

    // 2. Adobe XFA Dynamic Form Detection
    var xfaAlert = $('dq-xfa-alert');
    if (state.isXfa) {
      failCount++;
      checks.push({
        status: 'fail',
        label: 'XFA',
        title: '2. Adobe XFA Dynamic Form Detected (IMM Protection)',
        detail: 'Official dynamic XFA forms (such as IRCC IMM5257/IMM1295/IMM5645) embed interactive XML and 2D validation barcodes. Review the red warning above before proceeding.'
      });
      if (xfaAlert) xfaAlert.classList.add('is-visible');
    } else {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '2. Adobe XFA Dynamic Form Check',
        detail: 'No dynamic Adobe XFA XML layer detected. Safe to compress and flatten.'
      });
      if (xfaAlert) xfaAlert.classList.remove('is-visible');
    }

    // 3. Encryption / Password Lock Check
    if (state.isEncrypted) {
      failCount++;
      checks.push({
        status: 'fail',
        label: 'LOCKED',
        title: '3. Encryption / Password Protection',
        detail: 'This PDF is encrypted or password-locked. Government portals strictly reject encrypted PDFs. Print to PDF without a password in Chrome/Edge, then re-select.'
      });
    } else {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '3. Encryption / Password Protection',
        detail: 'Unencrypted standard PDF — satisfies strict portal non-encryption rules.'
      });
    }

    // 4. Fillable AcroForm Fields & Image Layer Compatibility Check
    if (state.isEncrypted) {
      checks.push({
        status: 'info',
        label: 'SKIP',
        title: '4. Fillable Form Fields & Image Encoding',
        detail: 'Unlock the PDF first to inspect AcroForm fields.'
      });
    } else if (state.formFieldCount > 0) {
      warnCount++;
      var ceacNote = state.toolId === 'ceac'
        ? ' Unflattened Form I-864 fields frequently trigger NVC CEAC "Invalid Image Detected" rejections — our engine flattens & re-encodes them cleanly.'
        : ' Interactive form layers can render blank in portal viewers — our engine locks them into static visual pages.';
      checks.push({
        status: 'warn',
        label: 'FLATTEN',
        title: '4. Fillable Form Fields Detected (' + state.formFieldCount + ' field' + (state.formFieldCount === 1 ? '' : 's') + ')',
        detail: ceacNote.trim()
      });
    } else if (state.toolId === 'ceac') {
      checks.push({
        status: 'info',
        label: 'CEAC FIX',
        title: '4. CEAC Image & Layer Re-Encoding Ready',
        detail: 'Every page will be cleanly rebuilt as standard sRGB baseline JPEG inside a fresh PDF to eliminate "Invalid Image Detected" errors.'
      });
    } else {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '4. Fillable Form Fields & Annotations',
        detail: 'No interactive AcroForm fields detected' + (state.annotationCount > 0 ? ' (' + state.annotationCount + ' annotation(s) will be flattened).' : '.')
      });
    }

    // 5. Filename Compliance & Sanitizer Check (Strict USCIS / ASCII Rule)
    if (state.filenameClean) {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '5. Portal-Safe Filename Check (ASCII Rule)',
        detail: '"' + state.file.name + '" uses allowed English letters, numbers, spaces, and safe punctuation.'
      });
    } else {
      if (state.toolId === 'uscis') failCount++; else warnCount++;
      checks.push({
        status: state.toolId === 'uscis' ? 'fail' : 'warn',
        label: 'SANITIZE',
        title: '5. Restricted Characters in Filename',
        detail: 'Portals like USCIS reject characters outside [A-Za-z0-9 ._-()]. Auto-sanitized output name ready: ' + state.sanitizedFilename
      });
    }

    // 6. Page Count & Mobile RAM Safety Check
    if (state.isEncrypted) {
      checks.push({
        status: 'info',
        label: 'SKIP',
        title: '6. Page Count & Mobile RAM Guard',
        detail: 'Unlock the PDF first to count pages.'
      });
    } else if (state.pageCount > 45 || state.file.size > 35000000) {
      checks.push({
        status: 'info',
        label: 'SAFE',
        title: '6. Page Count & Mobile RAM Guard (' + state.pageCount + ' pages)',
        detail: 'Large scan detected. Mobile-Safe Sampling calibrates on 4 sample pages and frees canvas memory after every page.'
      });
    } else {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '6. Page Count & Mobile RAM Guard (' + state.pageCount + ' page' + (state.pageCount === 1 ? '' : 's') + ')',
        detail: 'Mobile-Safe Sampling engine ready with automatic per-page RAM cleanup.'
      });
    }

    list.textContent = '';
    checks.forEach(function (chk) {
      var li = document.createElement('li');
      li.className = 'dq-check-item';

      var pill = document.createElement('span');
      pill.className = 'dq-check-pill dq-check-' + chk.status;
      pill.textContent = chk.label;

      var body = document.createElement('div');
      var titleEl = document.createElement('div');
      titleEl.className = 'dq-check-title';
      titleEl.textContent = chk.title;

      var detailEl = document.createElement('div');
      detailEl.className = 'dq-check-detail';
      detailEl.textContent = chk.detail;

      body.appendChild(titleEl);
      body.appendChild(detailEl);
      li.appendChild(pill);
      li.appendChild(body);
      list.appendChild(li);
    });

    if (summaryBadge) {
      if (failCount > 0) {
        summaryBadge.className = 'dq-preflight-badge dq-badge-fail';
        summaryBadge.textContent = failCount + ' Issue' + (failCount > 1 ? 's' : '') + ' to Fix';
      } else if (warnCount > 0) {
        summaryBadge.className = 'dq-preflight-badge dq-badge-warn';
        summaryBadge.textContent = warnCount + ' Warning' + (warnCount > 1 ? 's' : '');
      } else {
        summaryBadge.className = 'dq-preflight-badge dq-badge-pass';
        summaryBadge.textContent = 'All 6 Checks Ready';
      }
    }

    updateCompressButtonState();
  }

  async function inspectFile(file) {
    showError('');
    revokeOutputResources();
    state.outputBytes = null;
    $('dq-result-panel').classList.remove('is-visible');
    hideProgress();

    if (!file) return;
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
      showError('Please select a valid PDF file (.pdf).');
      return;
    }

    if (!window.PDFLib || !window.pdfjsLib) {
      showError('PDF libraries are still loading. Please wait a second and try again.');
      return;
    }

    configurePdfJsWorker();

    var arrayBuffer;
    try {
      arrayBuffer = await file.arrayBuffer();
    } catch (err) {
      showError('Could not read the selected file from your device.');
      return;
    }

    var bytes = new Uint8Array(arrayBuffer);
    var headerStr = '';
    for (var i = 0; i < Math.min(bytes.length, 1024); i++) {
      headerStr += String.fromCharCode(bytes[i]);
    }
    if (headerStr.indexOf('%PDF-') === -1) {
      showError('The selected file does not appear to be a valid PDF document.');
      return;
    }

    updateLocalProofCounter(bytes.length);

    state.file = file;
    state.inputBytes = bytes;
    state.pageCount = 0;
    state.isEncrypted = false;
    state.isXfa = false;
    state.formFieldCount = 0;
    state.annotationCount = 0;
    state.filenameClean = isPortalSafeFilename(file.name);
    state.sanitizedFilename = sanitizeFilename(file.name);

    var xfaCheckbox = $('dq-xfa-confirm-checkbox');
    if (xfaCheckbox) xfaCheckbox.checked = false;

    var rawHasXfa = bytesContainAscii(bytes, '/XFA') ||
      (bytesContainAscii(bytes, 'xmlns:xfa') && bytesContainAscii(bytes, 'Please wait...'));

    try {
      var pdfDoc = await window.PDFLib.PDFDocument.load(bytes, {
        ignoreEncryption: false,
        updateMetadata: false
      });

      state.pageCount = pdfDoc.getPageCount();

      try {
        var acroFormRef = pdfDoc.catalog.get(window.PDFLib.PDFName.of('AcroForm'));
        if (acroFormRef) {
          var acroFormDict = pdfDoc.context.lookup(acroFormRef);
          if (acroFormDict && typeof acroFormDict.has === 'function') {
            if (acroFormDict.has(window.PDFLib.PDFName.of('XFA'))) {
              state.isXfa = true;
            }
          }
        }
      } catch (e) {}

      if (rawHasXfa) state.isXfa = true;

      try {
        var form = pdfDoc.getForm();
        state.formFieldCount = form.getFields().length;
      } catch (e) {
        state.formFieldCount = 0;
      }

      try {
        var pages = pdfDoc.getPages();
        var annots = 0;
        for (var p = 0; p < Math.min(pages.length, 30); p++) {
          var aRef = pages[p].node.get(window.PDFLib.PDFName.of('Annots'));
          if (aRef) {
            var aObj = pdfDoc.context.lookup(aRef);
            if (aObj && typeof aObj.size === 'function') annots += aObj.size();
          }
        }
        state.annotationCount = annots;
      } catch (e) {
        state.annotationCount = 0;
      }
    } catch (loadErr) {
      var errMsg = String(loadErr && loadErr.message ? loadErr.message : loadErr).toLowerCase();
      if (errMsg.indexOf('encrypt') !== -1 || errMsg.indexOf('password') !== -1) {
        state.isEncrypted = true;
        state.isXfa = rawHasXfa;
      } else {
        try {
          var fallbackTask = window.pdfjsLib.getDocument({ data: bytes.slice(0) });
          var fallbackDoc = await fallbackTask.promise;
          state.pageCount = fallbackDoc.numPages;
          state.isXfa = rawHasXfa;
          fallbackDoc.destroy();
        } catch (pdfJsErr) {
          var jsMsg = String(pdfJsErr && pdfJsErr.message ? pdfJsErr.message : pdfJsErr).toLowerCase();
          if (jsMsg.indexOf('password') !== -1) {
            state.isEncrypted = true;
          } else {
            showError('Could not parse this PDF. The file may be corrupted or non-standard.');
            return;
          }
        }
      }
    }

    $('dq-file-name').textContent = file.name;
    $('dq-file-stats').textContent =
      formatBytes(file.size) + ' (' + formatMiB(file.size) + ')' +
      (state.pageCount ? ' • ' + state.pageCount + ' page' + (state.pageCount === 1 ? '' : 's') : '');

    $('dq-workspace').classList.add('is-visible');
    renderPreflightChecks();
    $('dq-workspace').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // =========================================================================
  // In-Browser "Try With Sample PDF" Generator (Zero Upload, Works Offline!)
  // =========================================================================
  function createScannedPagePngBytes(pageIndex, totalPages, docTitle, metaLines, heavyScan) {
    return new Promise(function (resolve, reject) {
      var w = heavyScan ? 860 : 612;
      var h = heavyScan ? 1110 : 792;
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d', { alpha: false });

      if (heavyScan) {
        // Fill with realistic subtle paper grain noise so PNG simulates a 300 DPI color scan (>1.5 MB/page)
        var img = ctx.createImageData(w, h);
        var data = img.data;
        var seed = (pageIndex + 1) * 2654435761;
        for (var i = 0; i < data.length; i += 4) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          var grain = (seed >>> 24) & 31;
          data[i] = 224 + grain;
          data[i + 1] = 226 + ((seed >>> 18) & 27);
          data[i + 2] = 228 + ((seed >>> 12) & 25);
          data[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
      }

      // Draw crisp realistic document layout for 2x Zoom verification
      var pad = Math.round(w * 0.08);
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(pad, pad, w - pad * 2, Math.round(h * 0.075));

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold ' + Math.round(w * 0.032) + 'px sans-serif';
      ctx.fillText(docTitle, pad + 18, pad + Math.round(h * 0.048));

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold ' + Math.round(w * 0.025) + 'px sans-serif';
      ctx.fillText('DEMO SAMPLE ONLY — GENERATED LOCALLY IN YOUR BROWSER', pad, pad + Math.round(h * 0.125));

      ctx.fillStyle = '#334155';
      ctx.font = Math.round(w * 0.021) + 'px monospace';
      var y = pad + Math.round(h * 0.18);
      metaLines.forEach(function (line) {
        ctx.fillText(line, pad, y);
        y += Math.round(h * 0.042);
      });

      // Simulated Verification Stamp Box
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 3;
      ctx.strokeRect(pad, y + 16, w - pad * 2, Math.round(h * 0.14));
      ctx.fillStyle = '#0F766E';
      ctx.font = 'bold ' + Math.round(w * 0.024) + 'px sans-serif';
      ctx.fillText('2X ZOOM LEGIBILITY CHECK TARGET', pad + 18, y + 54);
      ctx.fillStyle = '#0F172A';
      ctx.font = Math.round(w * 0.02) + 'px monospace';
      ctx.fillText('ID: DOCQLY-2026-00' + (pageIndex + 1) + '  |  DOB: 1994-08-19  |  REF: 8849201', pad + 18, y + 92);

      // Footer
      ctx.fillStyle = '#64748B';
      ctx.font = Math.round(w * 0.018) + 'px sans-serif';
      ctx.fillText('Page ' + (pageIndex + 1) + ' of ' + totalPages + ' • Zero-Upload Sample Document • docqly.com', pad, h - pad);

      canvas.toBlob(function (blob) {
        disposeCanvas(canvas);
        if (!blob) {
          reject(new Error('Sample PNG failed'));
          return;
        }
        blob.arrayBuffer().then(function (buf) {
          resolve(new Uint8Array(buf));
        }).catch(reject);
      }, 'image/png');
    });
  }

  async function loadSamplePdf() {
    if (!window.PDFLib || !window.pdfjsLib) {
      showError('PDF libraries are still loading. Please wait a moment and try again.');
      return;
    }

    var sampleBtn = $('dq-sample-btn');
    if (sampleBtn) {
      sampleBtn.disabled = true;
      sampleBtn.textContent = 'Generating Local Sample PDF...';
    }
    showError('');

    try {
      var doc = await window.PDFLib.PDFDocument.create();
      var tool = state.toolId;
      var filename = 'Sample_IRCC_Passport & Bank #1 (é).pdf';
      var pagesNeeded = 3;
      var heavyScan = true;
      var addFormFields = false;
      var title = 'SAMPLE IRCC SUPPORTING SCAN (DEMO)';
      var lines = [
        'DOCUMENT TYPE : Passport Biographic & Bank Statement Demo',
        'PORTAL LIMIT  : Canada IRCC 4 MB Secure / PR Ceiling',
        'PASSPORT NO   : P04928174 (Verify sharpness at 2x Zoom)',
        'ISSUE DATE    : 14 MAR 2024   |   EXPIRY: 13 MAR 2034',
        'NOTES         : Generated 100% locally with 0 bytes uploaded.'
      ];

      if (tool === 'ceac') {
        filename = 'Sample_I-864_Affidavit & Tax #1.pdf';
        pagesNeeded = 2;
        heavyScan = true;
        addFormFields = true;
        title = 'SAMPLE NVC / CEAC FORM I-864 PACKET (DEMO)';
        lines = [
          'DOCUMENT TYPE : Affidavit of Support (Form I-864 Demo)',
          'PORTAL LIMIT  : NVC / CEAC 2 MB Strict Cap + Clean Image',
          'CASE NUMBER   : NVC2026849102 (Check sharpness at 2x Zoom)',
          'ERROR TARGET  : Eliminates "Invalid Image Detected" uploads',
          'NOTES         : Contains interactive form fields to flatten.'
        ];
      } else if (tool === 'uscis') {
        filename = 'I-765_OPT_Evidence & Receipt #2 (é).pdf';
        pagesNeeded = 4;
        heavyScan = true;
        addFormFields = true;
        title = 'SAMPLE USCIS I-765 / OPT EVIDENCE PACKET';
        lines = [
          'DOCUMENT TYPE : Form I-765 OPT Evidence & I-20 Scan Demo',
          'PORTAL LIMIT  : USCIS 6 MB (I-765) / 12 MB Online Filing',
          'FILENAME TEST : Contains &, #, and é to test Auto-Sanitizer',
          'RECEIPT REF   : IOE0928471625 (Check sharpness at 2x Zoom)',
          'NOTES         : Generated locally — zero server upload.'
        ];
      } else if (tool === 'flatten') {
        filename = 'Sample_Fillable_Application_Form.pdf';
        pagesNeeded = 2;
        heavyScan = false;
        addFormFields = true;
        title = 'SAMPLE FILLABLE GOVERNMENT FORM (DEMO)';
        lines = [
          'DOCUMENT TYPE : Interactive Fillable AcroForm Demo PDF',
          'FLATTEN GOAL  : Lock editable text & checkboxes permanently',
          'APPLICANT REF : APP-2026-77319 (Verify at 2x Zoom)',
          'SECURITY      : 100% offline browser flattening in RAM'
        ];
      }

      for (var i = 0; i < pagesNeeded; i++) {
        var pngBytes = await createScannedPagePngBytes(i, pagesNeeded, title, lines, heavyScan);
        var embedded = await doc.embedPng(pngBytes);
        var pg = doc.addPage([612, 792]);
        pg.drawImage(embedded, { x: 0, y: 0, width: 612, height: 792 });
        await yieldToUi();
      }

      if (addFormFields) {
        var form = doc.getForm();
        var firstPage = doc.getPages()[0];
        var f1 = form.createTextField('Applicant_Full_Name');
        f1.setText('SAMPLE APPLICANT (EDITABLE FIELD)');
        f1.addToPage(firstPage, { x: 52, y: 185, width: 320, height: 24 });

        var f2 = form.createTextField('Case_Reference_ID');
        f2.setText('REF-2026-99412');
        f2.addToPage(firstPage, { x: 52, y: 150, width: 220, height: 24 });

        if (tool === 'flatten') {
          var f3 = form.createTextField('Declaration_Date');
          f3.setText('2026-11-27');
          f3.addToPage(firstPage, { x: 300, y: 150, width: 140, height: 24 });

          var cb = form.createCheckBox('Applicant_Declaration');
          cb.check();
          cb.addToPage(firstPage, { x: 52, y: 118, width: 18, height: 18 });
        }
      }

      var pdfBytes = await doc.save();
      var sampleFile = new File([pdfBytes], filename, { type: 'application/pdf' });
      await inspectFile(sampleFile);
    } catch (err) {
      showError('Could not generate the local sample PDF: ' + (err && err.message ? err.message : 'Unknown error'));
    } finally {
      if (sampleBtn) {
        sampleBtn.disabled = false;
        sampleBtn.textContent = 'Try With Sample PDF';
      }
    }
  }

  // =========================================================================
  // Canvas Rendering, Grayscale & Mobile-Safe Sampling Engine
  // =========================================================================
  function canvasToJpegBytes(canvas, quality) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) {
            reject(new Error('Canvas JPEG encoding failed'));
            return;
          }
          blob.arrayBuffer().then(function (buf) {
            resolve(new Uint8Array(buf));
          }).catch(reject);
        }, 'image/jpeg', quality);
      } else {
        try {
          var dataUrl = canvas.toDataURL('image/jpeg', quality);
          var base64 = dataUrl.split(',')[1];
          var bin = atob(base64);
          var out = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
          resolve(out);
        } catch (e) {
          reject(e);
        }
      }
    });
  }

  function applyGrayscale(ctx, width, height) {
    var imgData = ctx.getImageData(0, 0, width, height);
    var d = imgData.data;
    for (var i = 0; i < d.length; i += 4) {
      var lum = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      d[i] = lum;
      d[i + 1] = lum;
      d[i + 2] = lum;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  function disposeCanvas(canvas) {
    if (!canvas) return;
    canvas.width = 0;
    canvas.height = 0;
  }

  async function renderPdfPageToCanvas(pdfJsDoc, pageNum, scale, grayscale) {
    var page = await pdfJsDoc.getPage(pageNum);
    var baseVp = page.getViewport({ scale: 1.0 });
    var origWidthPt = baseVp.width;
    var origHeightPt = baseVp.height;

    var maxDim = Math.max(origWidthPt * scale, origHeightPt * scale);
    var safeScale = scale;
    if (maxDim > MAX_CANVAS_SIDE) {
      safeScale = MAX_CANVAS_SIDE / Math.max(origWidthPt, origHeightPt);
    }

    var vp = page.getViewport({ scale: safeScale });
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));

    var ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport: vp,
      intent: 'print'
    }).promise;

    if (grayscale) {
      applyGrayscale(ctx, canvas.width, canvas.height);
    }

    if (typeof page.cleanup === 'function') page.cleanup();

    return {
      canvas: canvas,
      origWidthPt: origWidthPt,
      origHeightPt: origHeightPt
    };
  }

  function pickSamplePages(totalPages) {
    if (totalPages <= 4) {
      var all = [];
      for (var i = 1; i <= totalPages; i++) all.push(i);
      return all;
    }
    var raw = [
      1,
      Math.max(2, Math.round(totalPages * 0.34)),
      Math.min(totalPages - 1, Math.round(totalPages * 0.67)),
      totalPages
    ];
    var uniq = [];
    raw.forEach(function (n) {
      if (uniq.indexOf(n) === -1) uniq.push(n);
    });
    return uniq;
  }

  async function calibrateWithSampling(pdfJsDoc, pageCount, targetBytes, grayscale) {
    var samplePages = pickSamplePages(pageCount);
    var calibrationBudget = Math.floor(targetBytes * 0.93);
    var scaleTiers = [2.0, 1.65, 1.35, 1.1, 0.88, 0.7];
    var minQ = 0.36;
    var maxQ = 0.88;

    var chosenScale = scaleTiers[scaleTiers.length - 1];
    var chosenQuality = minQ;

    function estimateTotalBytes(sampleJpegSum) {
      var avgPageBytes = sampleJpegSum / samplePages.length;
      return Math.round(avgPageBytes * pageCount + pageCount * 1600 + 10000);
    }

    for (var t = 0; t < scaleTiers.length; t++) {
      if (state.cancelRequested) throw new Error('CANCELLED');
      var scale = scaleTiers[t];
      var approxDpi = Math.round(scale * 72);

      updateProgress(
        6 + (t * 4),
        'Calibrating quality via mobile-safe sampling...',
        'Testing ' + samplePages.length + ' sample page' + (samplePages.length > 1 ? 's' : '') + ' at ~' + approxDpi + ' DPI'
      );

      var renderedSamples = [];
      try {
        for (var s = 0; s < samplePages.length; s++) {
          if (state.cancelRequested) throw new Error('CANCELLED');
          var r = await renderPdfPageToCanvas(pdfJsDoc, samplePages[s], scale, grayscale);
          renderedSamples.push(r);
          await yieldToUi();
        }

        var floorSum = 0;
        for (var a = 0; a < renderedSamples.length; a++) {
          var jBytes = await canvasToJpegBytes(renderedSamples[a].canvas, minQ);
          floorSum += jBytes.length;
        }

        if (estimateTotalBytes(floorSum) > calibrationBudget && t < scaleTiers.length - 1) {
          continue;
        }

        chosenScale = scale;
        var low = minQ;
        var high = maxQ;
        var bestQ = minQ;

        for (var iter = 0; iter < 5; iter++) {
          if (state.cancelRequested) throw new Error('CANCELLED');
          var mid = (low + high) / 2;
          var sumBytes = 0;
          for (var b = 0; b < renderedSamples.length; b++) {
            var midJpg = await canvasToJpegBytes(renderedSamples[b].canvas, mid);
            sumBytes += midJpg.length;
          }
          if (estimateTotalBytes(sumBytes) <= calibrationBudget) {
            bestQ = mid;
            low = mid;
          } else {
            high = mid;
          }
          await yieldToUi();
        }

        chosenQuality = Math.round(bestQ * 100) / 100;
        break;
      } finally {
        renderedSamples.forEach(function (item) {
          disposeCanvas(item.canvas);
        });
      }
    }

    return { scale: chosenScale, quality: chosenQuality };
  }

  async function buildPdfPass(pdfJsDoc, pageCount, scale, quality, grayscale, stripMetadata, progressBase, progressSpan) {
    var outDoc = await window.PDFLib.PDFDocument.create();
    var approxDpi = Math.round(scale * 72);
    var qualityPct = Math.round(quality * 100);
    var verb = state.preset.mode === 'flatten' ? 'Flattening' : 'Processing';

    for (var p = 1; p <= pageCount; p++) {
      if (state.cancelRequested) throw new Error('CANCELLED');
      var pct = progressBase + ((p - 1) / pageCount) * progressSpan;
      updateProgress(
        pct,
        verb + ' page ' + p + ' of ' + pageCount + '...',
        '~' + approxDpi + ' DPI @ ' + qualityPct + '% clean sRGB JPEG' + (grayscale ? ' • Grayscale' : ' • Color')
      );

      var rendered = await renderPdfPageToCanvas(pdfJsDoc, p, scale, grayscale);
      try {
        var jpgBytes = await canvasToJpegBytes(rendered.canvas, quality);
        var embeddedImg = await outDoc.embedJpg(jpgBytes);
        var page = outDoc.addPage([rendered.origWidthPt, rendered.origHeightPt]);
        page.drawImage(embeddedImg, {
          x: 0,
          y: 0,
          width: rendered.origWidthPt,
          height: rendered.origHeightPt
        });
      } finally {
        disposeCanvas(rendered.canvas);
      }

      await yieldToUi();
    }

    if (stripMetadata) {
      outDoc.setTitle('');
      outDoc.setAuthor('');
      outDoc.setSubject('');
      outDoc.setKeywords([]);
      outDoc.setProducer('Docqly Client-Side PDF Engine');
      outDoc.setCreator('');
    }

    return await outDoc.save({ useObjectStreams: true });
  }

  async function runProcess() {
    if (!state.file || !state.inputBytes || state.isProcessing || state.isEncrypted) return;

    state.isProcessing = true;
    state.cancelRequested = false;
    state.outputBytes = null;
    showError('');
    $('dq-result-panel').classList.remove('is-visible');
    $('dq-compress-btn').disabled = true;
    $('dq-cancel-btn').style.display = 'inline-flex';
    syncStickyBar();

    var grayscale = $('dq-opt-grayscale') ? $('dq-opt-grayscale').checked : false;
    var stripMetadata = $('dq-opt-metadata') ? $('dq-opt-metadata').checked : true;
    var useSanitizedName = $('dq-opt-sanitize') ? $('dq-opt-sanitize').checked : true;

    var pdfJsDoc = null;
    try {
      configurePdfJsWorker();
      updateProgress(3, 'Loading PDF in browser RAM...', '0 bytes uploaded — running locally');

      var loadingTask = window.pdfjsLib.getDocument({ data: state.inputBytes.slice(0) });
      pdfJsDoc = await loadingTask.promise;
      var pageCount = pdfJsDoc.numPages;

      var currentScale, currentQuality, outputBytes;

      if (state.preset.mode === 'flatten') {
        currentScale = state.preset.fixedScale || 2.08;
        currentQuality = state.preset.fixedQuality || 0.86;
        outputBytes = await buildPdfPass(
          pdfJsDoc,
          pageCount,
          currentScale,
          currentQuality,
          grayscale,
          stripMetadata,
          10,
          85
        );
      } else {
        var params = await calibrateWithSampling(pdfJsDoc, pageCount, state.preset.targetBytes, grayscale);
        currentScale = params.scale;
        currentQuality = params.quality;

        outputBytes = await buildPdfPass(
          pdfJsDoc,
          pageCount,
          currentScale,
          currentQuality,
          grayscale,
          stripMetadata,
          28,
          62
        );

        var attempts = 0;
        while (outputBytes.length > state.preset.targetBytes && attempts < 2) {
          if (state.cancelRequested) throw new Error('CANCELLED');
          attempts++;
          var ratio = (state.preset.targetBytes * 0.90) / outputBytes.length;
          if (currentQuality > 0.36) {
            currentQuality = Math.max(0.30, Math.round(currentQuality * Math.min(0.82, ratio) * 100) / 100);
          }
          if (ratio < 0.78 || currentQuality <= 0.36) {
            currentScale = Math.max(0.58, Math.round(currentScale * Math.sqrt(Math.min(0.85, ratio)) * 100) / 100);
          }
          updateProgress(91, 'Fine-tuning to guarantee portal ceiling...', 'Precision adjustment pass #' + attempts);
          outputBytes = await buildPdfPass(
            pdfJsDoc,
            pageCount,
            currentScale,
            currentQuality,
            grayscale,
            stripMetadata,
            91,
            7
          );
        }
      }

      // Mandatory Never-Bigger-File Guard (applies to pure size compression, never blocks explicit Flatten or CEAC Image Re-Encode)
      var guardTriggered = false;
      var finalBytes = outputBytes;
      var needsStructuralRebuild = state.preset.forceRebuild || grayscale || state.formFieldCount > 0;

      if (outputBytes.length >= state.inputBytes.length && !needsStructuralRebuild) {
        guardTriggered = true;
        finalBytes = state.inputBytes;
      }

      updateProgress(100, 'Preparing 2x Zoom legibility preview...', 'Verifying output PDF in local RAM');

      revokeOutputResources();
      state.outputBytes = finalBytes;
      state.outputFilename = useSanitizedName ? state.sanitizedFilename : state.file.name;
      var blob = new Blob([finalBytes], { type: 'application/pdf' });
      state.outputBlobUrl = URL.createObjectURL(blob);

      renderResults({
        originalSize: state.inputBytes.length,
        outputSize: finalBytes.length,
        guardTriggered: guardTriggered,
        filename: state.outputFilename,
        flattened: !guardTriggered,
        meetsPortalLimit: state.preset.mode === 'flatten' ? true : finalBytes.length <= state.preset.portalHardBytes
      });

      await initLegibilityPreview(finalBytes);
      hideProgress();
    } catch (err) {
      hideProgress();
      if (err && err.message === 'CANCELLED') {
        showError('Processing was cancelled. Your original file remains untouched.');
      } else {
        showError('Processing encountered an error: ' + (err && err.message ? err.message : 'Unexpected browser error.'));
      }
    } finally {
      if (pdfJsDoc) {
        try { pdfJsDoc.destroy(); } catch (e) {}
      }
      state.isProcessing = false;
      $('dq-cancel-btn').style.display = 'none';
      updateCompressButtonState();
    }
  }

  // =========================================================================
  // Results & 2x Zoom Actual-Output Legibility Inspector
  // =========================================================================
  function renderResults(info) {
    var panel = $('dq-result-panel');
    var banner = $('dq-result-banner');
    var titleEl = $('dq-result-title');
    var msgEl = $('dq-result-msg');

    var deltaBytes = info.originalSize - info.outputSize;
    var savedPct = info.originalSize > 0 ? (deltaBytes / info.originalSize) * 100 : 0;

    if (info.guardTriggered) {
      banner.className = 'dq-result-banner is-guard';
      titleEl.textContent = 'Never-Bigger-File Guard Activated';
      msgEl.textContent = 'Your original PDF (' + formatBytes(info.originalSize) + ') is already more compact than rasterized re-compression. Returning your crisp original file untouched.';
    } else if (state.preset.mode === 'flatten') {
      banner.className = 'dq-result-banner';
      titleEl.textContent = 'PDF Flattened Offline — All Interactive Fields Locked';
      msgEl.textContent = 'Rebuilt cleanly into static visual pages (' + formatBytes(info.outputSize) + ') with metadata stripped. Inspect the 2x Zoom preview below before saving.';
    } else if (info.meetsPortalLimit) {
      banner.className = 'dq-result-banner';
      var toolHeadline = state.toolId === 'ceac'
        ? 'CEAC-Ready PDF Created — Clean sRGB Image & Under ' + formatBytes(state.preset.portalHardBytes)
        : 'Portal-Ready PDF Created — Safely Under ' + formatBytes(state.preset.portalHardBytes);
      titleEl.textContent = toolHeadline;
      msgEl.textContent = 'Original: ' + formatBytes(info.originalSize) + ' → Final: ' + formatBytes(info.outputSize) +
        (savedPct > 0 ? ' (-' + savedPct.toFixed(1) + '%)' : ' (Re-encoded & Flattened)') +
        '. Use 2x Zoom below to inspect small passport digits, dates, and stamps.';
    } else {
      banner.className = 'dq-result-banner is-guard';
      titleEl.textContent = 'Compressed as Small as Legibly Possible (' + formatBytes(info.outputSize) + ')';
      msgEl.textContent = 'This multi-page document is dense for ' + formatBytes(state.preset.portalHardBytes) + '. Try enabling Grayscale Scan Mode or splitting blank pages.';
    }

    $('dq-stat-original').textContent = formatBytes(info.originalSize);
    $('dq-stat-output').textContent = formatBytes(info.outputSize) + ' (' + formatMiB(info.outputSize) + ')';
    if (info.guardTriggered) {
      $('dq-stat-saved').textContent = '0% (Original Kept)';
    } else if (savedPct >= 0.1) {
      $('dq-stat-saved').textContent = '-' + savedPct.toFixed(1) + '%';
    } else {
      $('dq-stat-saved').textContent = 'Flattened';
    }
    $('dq-stat-portal').textContent = state.preset.mode === 'flatten'
      ? 'Flattened Static PDF'
      : (info.meetsPortalLimit ? 'PASS (Under Limit)' : 'Above Limit');

    $('dq-output-filename').textContent = info.filename;
    var dlLink = $('dq-download-btn');
    dlLink.href = state.outputBlobUrl;
    dlLink.download = info.filename;

    panel.classList.add('is-visible');
    syncStickyBar();
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function initLegibilityPreview(pdfBytes) {
    state.previewPageNum = 1;
    state.previewZoom2x = false;
    $('dq-preview-viewport').classList.remove('is-zoomed');
    $('dq-zoom-1x-btn').classList.add('is-active');
    $('dq-zoom-2x-btn').classList.remove('is-active');

    var task = window.pdfjsLib.getDocument({ data: pdfBytes.slice(0) });
    state.previewPdfDoc = await task.promise;
    await renderPreviewPage(1);
  }

  async function renderPreviewPage(pageNum) {
    if (!state.previewPdfDoc) return;
    var activeDoc = state.previewPdfDoc;
    var total = activeDoc.numPages;
    state.previewPageNum = Math.max(1, Math.min(total, pageNum));

    $('dq-preview-page-info').textContent = 'Page ' + state.previewPageNum + ' of ' + total;
    $('dq-prev-page-btn').disabled = state.previewPageNum <= 1;
    $('dq-next-page-btn').disabled = state.previewPageNum >= total;

    if (state.previewRenderTask) {
      try { state.previewRenderTask.cancel(); } catch (e) {}
      state.previewRenderTask = null;
    }

    var canvas = $('dq-preview-canvas');
    canvas.setAttribute('data-preview-ready', 'false');

    try {
      var page = await activeDoc.getPage(state.previewPageNum);
      if (state.previewPdfDoc !== activeDoc) return;

      var baseVp = page.getViewport({ scale: 1.0 });
      var backingScale = Math.min(2.2, 1600 / Math.max(baseVp.width, baseVp.height));
      var vp = page.getViewport({ scale: backingScale });

      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);

      var ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      var renderTask = page.render({ canvasContext: ctx, viewport: vp });
      state.previewRenderTask = renderTask;
      await renderTask.promise;
      if (state.previewRenderTask === renderTask) {
        state.previewRenderTask = null;
      }

      if (typeof page.cleanup === 'function') page.cleanup();

      var viewportBox = $('dq-preview-viewport');
      var availWidth = Math.max(240, Math.min(540, viewportBox.clientWidth - 28));
      state.previewBaseCssWidth = availWidth;
      applyPreviewZoomStyle();
      canvas.setAttribute('data-preview-ready', 'true');
    } catch (err) {
      if (err && (err.name === 'RenderingCancelledException' || String(err).indexOf('RenderingCancelled') !== -1)) {
        return;
      }
    }
  }

  function applyPreviewZoomStyle() {
    var canvas = $('dq-preview-canvas');
    var viewportBox = $('dq-preview-viewport');
    if (state.previewZoom2x) {
      viewportBox.classList.add('is-zoomed');
      canvas.style.width = (state.previewBaseCssWidth * 2) + 'px';
      $('dq-zoom-1x-btn').classList.remove('is-active');
      $('dq-zoom-2x-btn').classList.add('is-active');
    } else {
      viewportBox.classList.remove('is-zoomed');
      canvas.style.width = state.previewBaseCssWidth + 'px';
      $('dq-zoom-1x-btn').classList.add('is-active');
      $('dq-zoom-2x-btn').classList.remove('is-active');
    }
  }

  // =========================================================================
  // Preset Selection & Event Wiring
  // =========================================================================
  function applyPreset(presetId) {
    state.presetId = presetId;
    document.querySelectorAll('.dq-preset-btn').forEach(function (b) {
      var active = b.getAttribute('data-preset') === presetId;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    var customWrap = $('dq-custom-target');
    if (presetId === 'custom') {
      if (customWrap) customWrap.classList.add('is-visible');
      updateCustomTargetFromInput();
      return;
    }

    if (customWrap) customWrap.classList.remove('is-visible');
    if (PRESET_DEFS[presetId]) {
      state.preset = PRESET_DEFS[presetId];
    }

    if (state.file) {
      renderPreflightChecks();
    }
  }

  function updateCustomTargetFromInput() {
    var valEl = $('dq-custom-value');
    var unitEl = $('dq-custom-unit');
    if (!valEl || !unitEl) return;
    var val = parseFloat(valEl.value);
    var unit = unitEl.value;
    if (isNaN(val) || val <= 0) val = 3.5;
    var bytes = unit === 'KB' ? Math.round(val * 1000) : Math.round(val * 1000000);
    bytes = Math.max(100000, bytes);
    state.preset = {
      portalLabel: 'Custom Target (' + val + ' ' + unit + ')',
      portalHardBytes: bytes,
      targetBytes: Math.round(bytes * 0.96),
      mode: 'compress',
      forceRebuild: state.toolId === 'ceac' || state.toolId === 'flatten'
    };
    if (state.file) renderPreflightChecks();
  }

  function resetAll() {
    revokeOutputResources();
    state.file = null;
    state.inputBytes = null;
    state.outputBytes = null;
    state.pageCount = 0;
    state.isEncrypted = false;
    state.isXfa = false;
    $('dq-file-input').value = '';
    $('dq-workspace').classList.remove('is-visible');
    $('dq-result-panel').classList.remove('is-visible');
    $('dq-xfa-alert').classList.remove('is-visible');
    hideProgress();
    showError('');
    syncStickyBar();
  }

  function init() {
    var root = $('dq-tool-root');
    var dropzone = $('dq-dropzone');
    var fileInput = $('dq-file-input');
    if (!root || !dropzone || !fileInput) return;

    state.toolId = root.getAttribute('data-tool') || 'ircc';
    var defaultPreset = root.getAttribute('data-default-preset') || 'ircc-4mb';
    applyPreset(defaultPreset);

    // Preset clicks
    document.querySelectorAll('.dq-preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyPreset(btn.getAttribute('data-preset'));
      });
    });

    var customVal = $('dq-custom-value');
    var customUnit = $('dq-custom-unit');
    if (customVal) customVal.addEventListener('input', updateCustomTargetFromInput);
    if (customUnit) customUnit.addEventListener('change', updateCustomTargetFromInput);

    // Dropzone & Sample PDF button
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
        loadSamplePdf();
      });
    }

    dropzone.addEventListener('click', function () {
      fileInput.click();
    });

    dropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });

    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files[0]) {
        inspectFile(fileInput.files[0]);
      }
    });

    ['dragenter', 'dragover'].forEach(function (evtName) {
      dropzone.addEventListener(evtName, function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add('is-dragover');
      });
    });

    ['dragleave', 'drop'].forEach(function (evtName) {
      dropzone.addEventListener(evtName, function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('is-dragover');
      });
    });

    dropzone.addEventListener('drop', function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files[0]) inspectFile(files[0]);
    });

    var xfaCheck = $('dq-xfa-confirm-checkbox');
    if (xfaCheck) xfaCheck.addEventListener('change', updateCompressButtonState);

    $('dq-compress-btn').addEventListener('click', runProcess);
    var stickyActionBtn = $('dq-sticky-action-btn');
    if (stickyActionBtn) stickyActionBtn.addEventListener('click', runProcess);

    $('dq-cancel-btn').addEventListener('click', function () {
      state.cancelRequested = true;
    });
    $('dq-change-file-btn').addEventListener('click', function () {
      fileInput.value = '';
      fileInput.click();
    });
    $('dq-reset-btn').addEventListener('click', resetAll);

    // 2x Zoom Preview controls
    $('dq-zoom-1x-btn').addEventListener('click', function () {
      state.previewZoom2x = false;
      applyPreviewZoomStyle();
    });
    $('dq-zoom-2x-btn').addEventListener('click', function () {
      state.previewZoom2x = true;
      applyPreviewZoomStyle();
    });
    $('dq-prev-page-btn').addEventListener('click', function () {
      renderPreviewPage(state.previewPageNum - 1);
    });
    $('dq-next-page-btn').addEventListener('click', function () {
      renderPreviewPage(state.previewPageNum + 1);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
