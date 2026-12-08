/* ==========================================================================
   Docqly.com — Simple, Calm Client-Side PDF Engine (v5.0)
   100% On-Device Processing • Progressive Disclosure • On-Demand Preview
   ========================================================================== */
(function () {
  'use strict';

  var PDFLIB_URL = 'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js';
  var PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var MAX_CANVAS_SIDE = 2200;

  var TOOL_DEFAULTS = {
    ircc: { preset: 'ircc-4mb', cta: 'Compress PDF Now', stickyCta: 'Compress Now', shortTarget: 'Safe under 4 MB' },
    ceac: { preset: 'ceac-2mb', cta: 'Fix PDF Now', stickyCta: 'Fix Now', shortTarget: 'Safe under 2 MB' },
    uscis: { preset: 'uscis-6mb', cta: 'Prepare PDF Now', stickyCta: 'Prepare Now', shortTarget: 'Safe under 6 MB' },
    flatten: { preset: 'flatten-150', cta: 'Flatten PDF Now', stickyCta: 'Flatten Now', shortTarget: 'Locked Static PDF' }
  };

  var PRESET_DEFS = {
    'ircc-4mb': { label: 'Safe under 4 MB', portalHardBytes: 4000000, targetBytes: 3850000, mode: 'compress', forceRebuild: false },
    'ircc-2mb': { label: 'Safe under 2 MB (2000 KB)', portalHardBytes: 2000000, targetBytes: 1900000, mode: 'compress', forceRebuild: false },
    'ircc-5mb': { label: 'Safe under 5 MB', portalHardBytes: 5000000, targetBytes: 4800000, mode: 'compress', forceRebuild: false },
    'pdf-400kb': { label: 'Under 400 KB', portalHardBytes: 400000, targetBytes: 384000, mode: 'compress', forceRebuild: false },
    'pdf-300kb': { label: 'Under 300 KB', portalHardBytes: 300000, targetBytes: 288000, mode: 'compress', forceRebuild: false },
    'pdf-200kb': { label: 'Under 200 KB (100 DPI)', portalHardBytes: 200000, targetBytes: 192000, mode: 'compress', forceRebuild: false, defaultDpi: '100' },
    'pdf-100kb': { label: 'Under 100 KB (100 DPI)', portalHardBytes: 100000, targetBytes: 96000, mode: 'compress', forceRebuild: false, defaultDpi: '100' },
    'ceac-2mb': { label: 'Safe under 2 MB + Image Fix', portalHardBytes: 2000000, targetBytes: 1900000, mode: 'compress', forceRebuild: true },
    'ceac-1mb': { label: 'Safe under 1 MB + Image Fix', portalHardBytes: 1000000, targetBytes: 940000, mode: 'compress', forceRebuild: true },
    'ceac-500kb': { label: 'Under 500 KB (Single Page)', portalHardBytes: 500000, targetBytes: 470000, mode: 'compress', forceRebuild: true },
    'uscis-6mb': { label: 'Safe under 6 MB (OPT)', portalHardBytes: 6000000, targetBytes: 5750000, mode: 'compress', forceRebuild: false },
    'uscis-12mb': { label: 'Safe under 12 MB', portalHardBytes: 12000000, targetBytes: 11500000, mode: 'compress', forceRebuild: false },
    'uscis-4mb': { label: 'Safe under 4 MB', portalHardBytes: 4000000, targetBytes: 3850000, mode: 'compress', forceRebuild: false },
    'flatten-150': { label: 'Standard Quality (150 DPI)', portalHardBytes: 12000000, targetBytes: 12000000, mode: 'flatten', fixedScale: 2.08, fixedQuality: 0.86, forceRebuild: true },
    'flatten-200': { label: 'High Quality (200 DPI)', portalHardBytes: 20000000, targetBytes: 20000000, mode: 'flatten', fixedScale: 2.75, fixedQuality: 0.88, forceRebuild: true },
    'flatten-4mb': { label: 'Flatten under 4 MB', portalHardBytes: 4000000, targetBytes: 3850000, mode: 'compress', forceRebuild: true },
    'flatten-2mb': { label: 'Flatten under 2 MB', portalHardBytes: 2000000, targetBytes: 1900000, mode: 'compress', forceRebuild: true }
  };

  var libsPromise = null;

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
    originalPdfDoc: null,
    liveRenderTask: null,
    livePageNum: 1,
    previewPdfDoc: null,
    beforeRenderTask: null,
    afterRenderTask: null,
    previewPageNum: 1,
    previewZoom2x: false,
    previewBaseCssWidth: 280,
    previewLoaded: false,
    isProcessing: false,
    cancelRequested: false,
    totalLocalBytes: 0,
    batchFiles: [],
    batchResults: []
  };

  function $(id) {
    return document.getElementById(id);
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1000000) return (bytes / 1024).toFixed(0) + ' KB';
    return (bytes / 1000000).toFixed(1) + ' MB';
  }

  function formatBytesExact(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1000000) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1000000).toFixed(2) + ' MB';
  }

  function yieldToUi() {
    return new Promise(function (resolve) {
      setTimeout(resolve, 0);
    });
  }

  function loadExternalScript(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[src="' + src + '"]');
      if (existing && existing.getAttribute('data-loaded') === '1') {
        resolve();
        return;
      }
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () {
        s.setAttribute('data-loaded', '1');
        resolve();
      };
      s.onerror = function () {
        reject(new Error('Could not load PDF engine script. Please check your connection once to cache it.'));
      };
      document.head.appendChild(s);
    });
  }

  function ensurePdfLibsLoaded() {
    if (window.PDFLib && window.pdfjsLib) {
      configurePdfJsWorker();
      return Promise.resolve();
    }
    if (!libsPromise) {
      libsPromise = Promise.all([
        window.PDFLib ? Promise.resolve() : loadExternalScript(PDFLIB_URL),
        window.pdfjsLib ? Promise.resolve() : loadExternalScript(PDFJS_URL)
      ]).then(function () {
        configurePdfJsWorker();
      }).catch(function (err) {
        libsPromise = null;
        throw err;
      });
    }
    return libsPromise;
  }

  function configurePdfJsWorker() {
    if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
    }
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

    if (!cleaned) cleaned = 'document_ready';
    if (cleaned.length > 80) cleaned = cleaned.slice(0, 80).replace(/[_.\s-]+$/, '');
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

  function disposeCanvas(canvas) {
    if (!canvas) return;
    canvas.width = 0;
    canvas.height = 0;
  }

  function revokeOriginalDoc() {
    if (state.liveRenderTask) {
      try { state.liveRenderTask.cancel(); } catch (e) {}
      state.liveRenderTask = null;
    }
    if (state.beforeRenderTask) {
      try { state.beforeRenderTask.cancel(); } catch (e) {}
      state.beforeRenderTask = null;
    }
    if (state.originalPdfDoc) {
      try { state.originalPdfDoc.destroy(); } catch (e) {}
      state.originalPdfDoc = null;
    }
    state.livePageNum = 1;
  }

  function revokeOutputResources() {
    if (state.beforeRenderTask) {
      try { state.beforeRenderTask.cancel(); } catch (e) {}
      state.beforeRenderTask = null;
    }
    if (state.afterRenderTask) {
      try { state.afterRenderTask.cancel(); } catch (e) {}
      state.afterRenderTask = null;
    }
    if (state.outputBlobUrl) {
      URL.revokeObjectURL(state.outputBlobUrl);
      state.outputBlobUrl = null;
    }
    if (state.batchResults && state.batchResults.length) {
      state.batchResults.forEach(function (item) {
        if (item && item.url) URL.revokeObjectURL(item.url);
      });
      state.batchResults = [];
    }
    var batchBox = $('dq-batch-results');
    if (batchBox) batchBox.remove();
    if (state.previewPdfDoc) {
      try { state.previewPdfDoc.destroy(); } catch (e) {}
      state.previewPdfDoc = null;
    }
    state.previewLoaded = false;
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

  function updateProgress(percent, label) {
    var box = $('dq-progress-box');
    var fill = $('dq-progress-fill');
    var pct = $('dq-progress-pct');
    var txt = $('dq-progress-label');
    if (!box) return;
    box.classList.add('is-visible');
    var clamped = Math.max(0, Math.min(100, Math.round(percent)));
    var stepTag = clamped < 20 ? 'Step 1/3 · ' : (clamped < 90 ? 'Step 2/3 · ' : 'Step 3/3 · ');
    fill.style.width = clamped + '%';
    if (pct) pct.textContent = clamped + '%';
    if (txt && label) txt.textContent = stepTag + label;
  }

  function hideProgress() {
    var box = $('dq-progress-box');
    if (box) box.classList.remove('is-visible');
  }

  function syncStickyBar() {
    var bar = $('dq-sticky-bar');
    if (!bar) return;

    var statusEl = $('dq-sticky-status');
    var sizeEl = $('dq-sticky-size');
    var actionBtn = $('dq-sticky-action-btn');
    var dlLink = $('dq-sticky-download-btn');

    if (!state.file && (!state.batchFiles || state.batchFiles.length < 2)) {
      bar.classList.remove('is-visible');
      document.body.classList.remove('dq-has-sticky-bar');
      return;
    }

    bar.classList.add('is-visible');
    document.body.classList.add('dq-has-sticky-bar');

    if (state.batchResults && state.batchResults.length > 0) {
      statusEl.textContent = 'Batch ready (' + state.batchResults.length + ' PDFs)';
      var batchOutBytes = state.batchResults.reduce(function (acc, item) { return acc + (item.outputSize || 0); }, 0);
      sizeEl.textContent = formatBytesExact(batchOutBytes);
      actionBtn.style.display = 'none';
      dlLink.style.display = 'inline-flex';
      dlLink.href = '#dq-batch-results';
      dlLink.removeAttribute('download');
      dlLink.textContent = 'View Downloads';
      return;
    }

    if (state.outputBlobUrl && state.outputBytes) {
      statusEl.textContent = 'Ready to save';
      sizeEl.textContent = formatBytesExact(state.outputBytes.length);
      actionBtn.style.display = 'none';
      dlLink.style.display = 'inline-flex';
      dlLink.textContent = 'Download PDF';
      dlLink.href = state.outputBlobUrl;
      dlLink.download = state.outputFilename;
    } else {
      dlLink.style.display = 'none';
      actionBtn.style.display = 'inline-flex';
      var toolDef = TOOL_DEFAULTS[state.toolId] || TOOL_DEFAULTS.ircc;
      actionBtn.textContent = state.batchFiles.length > 1 ? 'Flatten All (' + state.batchFiles.length + ')' : toolDef.stickyCta;
      statusEl.textContent = state.isProcessing ? 'Working on your device...' : state.preset.label;
      if (state.batchFiles.length > 1) {
        var bTotal = state.batchFiles.reduce(function (acc, f) { return acc + f.size; }, 0);
        sizeEl.textContent = state.batchFiles.length + ' PDFs • ' + formatBytes(bTotal);
      } else {
        sizeEl.textContent = formatBytes(state.file.size) + (state.pageCount ? ' • ' + state.pageCount + 'p' : '');
      }
      var mainBtn = $('dq-compress-btn');
      actionBtn.disabled = mainBtn ? mainBtn.disabled : true;
    }
  }

  function updatePrimaryButtonState() {
    var btn = $('dq-compress-btn');
    if (!btn) return;
    var toolDef = TOOL_DEFAULTS[state.toolId] || TOOL_DEFAULTS.ircc;
    if (state.batchFiles && state.batchFiles.length > 1) {
      btn.textContent = state.isProcessing ? 'Working...' : ('Flatten ' + state.batchFiles.length + ' PDFs Now');
      btn.disabled = state.isProcessing;
      syncStickyBar();
      return;
    }
    btn.textContent = state.isProcessing ? 'Working...' : toolDef.cta;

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
  // Plain-English Summary + Detailed File Check (Inside Advanced Settings)
  // =========================================================================
  function renderFileStatus() {
    if (!state.file) return;

    // 1. Clean 1-line File Summary: "passport.pdf • 5.1 MB → Safe under 4 MB"
    var nameEl = $('dq-file-name');
    var statsEl = $('dq-file-stats');
    if (nameEl) nameEl.textContent = state.file.name;
    if (statsEl) {
      statsEl.textContent = formatBytes(state.file.size) +
        (state.pageCount ? ' (' + state.pageCount + ' page' + (state.pageCount === 1 ? '' : 's') + ')' : '') +
        ' → ' + state.preset.label;
    }

    // 2. Critical Alerts (Shown in Normal View ONLY if Encrypted or XFA)
    var xfaAlert = $('dq-xfa-alert');
    var lockAlert = $('dq-lock-alert');
    var readyLine = $('dq-ready-status');

    if (xfaAlert) xfaAlert.classList.toggle('is-visible', state.isXfa);
    if (lockAlert) lockAlert.classList.toggle('is-visible', state.isEncrypted);

    if (readyLine) {
      if (state.isEncrypted || state.isXfa) {
        readyLine.style.display = 'none';
      } else {
        readyLine.style.display = 'inline-flex';
        if (!state.filenameClean) {
          readyLine.textContent = '✓ Ready to optimize • Filename will be cleaned';
        } else if (state.formFieldCount > 0) {
          readyLine.textContent = '✓ Ready to optimize • Fillable form fields will be locked';
        } else {
          readyLine.textContent = '✓ Ready to optimize';
        }
      }
    }

    // 3. Detailed 6-Point File Check inside collapsed "Advanced Settings"
    var list = $('dq-preflight-list');
    if (list) {
      var checks = [];
      var sizeBytes = state.file.size;
      var hard = state.preset.portalHardBytes;

      if (state.preset.mode === 'flatten') {
        checks.push({ status: 'info', label: 'FLATTEN', title: 'File Size', detail: formatBytesExact(sizeBytes) + ' — pages will be locked as static pages.' });
      } else if (sizeBytes <= state.preset.targetBytes) {
        checks.push({ status: 'pass', label: 'OK', title: 'File Size', detail: formatBytesExact(sizeBytes) + ' is already under ' + formatBytes(hard) + '.' });
      } else {
        checks.push({ status: 'warn', label: 'SHRINK', title: 'File Size', detail: formatBytesExact(sizeBytes) + ' is over ' + formatBytes(hard) + ' — will be reduced safely.' });
      }

      var xfaLabel = state.toolId === 'ircc' ? 'Official IRCC Form Check' : 'XFA / Dynamic Form Check';
      checks.push(state.isXfa
        ? { status: 'fail', label: 'XFA', title: xfaLabel, detail: 'Dynamic XFA interactive form detected. See warning above.' }
        : { status: 'pass', label: 'OK', title: xfaLabel, detail: 'Standard PDF — safe to process.' });

      checks.push(state.isEncrypted
        ? { status: 'fail', label: 'LOCKED', title: 'Password Lock', detail: 'Password-protected PDF. Unlock by printing to PDF in Chrome, then select again.' }
        : { status: 'pass', label: 'OK', title: 'Password Lock', detail: 'Unlocked PDF — accepted by portals.' });

      checks.push(state.formFieldCount > 0
        ? { status: 'warn', label: 'LOCK', title: 'Fillable Form Fields', detail: state.formFieldCount + ' editable field(s) found — will be locked so answers stay visible.' }
        : { status: 'pass', label: 'OK', title: 'Fillable Form Fields', detail: 'No editable form fields found.' });

      checks.push(state.filenameClean
        ? { status: 'pass', label: 'OK', title: 'Filename Check', detail: 'Clean filename accepted by immigration portals.' }
        : { status: 'warn', label: 'CLEAN', title: 'Filename Check', detail: 'Special symbols found — will save as: ' + state.sanitizedFilename });

      checks.push({ status: 'pass', label: 'OK', title: 'Pages & Speed', detail: (state.pageCount || '?') + ' page(s) — mobile-safe processing ready.' });

      list.textContent = '';
      checks.forEach(function (chk) {
        var li = document.createElement('li');
        li.className = 'dq-check-item';
        var pill = document.createElement('span');
        pill.className = 'dq-check-pill dq-check-' + chk.status;
        pill.textContent = chk.label;
        var body = document.createElement('div');
        var t = document.createElement('div');
        t.className = 'dq-check-title';
        t.textContent = chk.title;
        var d = document.createElement('div');
        d.className = 'dq-check-detail';
        d.textContent = chk.detail;
        body.appendChild(t);
        body.appendChild(d);
        li.appendChild(pill);
        li.appendChild(body);
        list.appendChild(li);
      });
    }

    var localBytesEl = $('dq-proof-bytes-local');
    if (localBytesEl) localBytesEl.textContent = formatBytesExact(state.totalLocalBytes) + ' on your device';

    updatePrimaryButtonState();
  }

  async function inspectBatchFiles(fileList) {
    showError('');
    revokeOutputResources();
    revokeOriginalDoc();
    state.file = null;
    state.inputBytes = null;
    state.outputBytes = null;
    state.isEncrypted = false;
    state.isXfa = false;
    state.batchFiles = [];
    if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
    if ($('dq-preview-box')) $('dq-preview-box').setAttribute('hidden', '');
    if ($('dq-live-preview')) $('dq-live-preview').setAttribute('hidden', '');
    if ($('dq-xfa-alert')) $('dq-xfa-alert').classList.remove('is-visible');
    if ($('dq-lock-alert')) $('dq-lock-alert').classList.remove('is-visible');
    hideProgress();

    var pdfs = [];
    for (var i = 0; i < fileList.length; i++) {
      var f = fileList[i];
      if (f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name))) {
        pdfs.push(f);
      }
    }
    if (!pdfs.length) {
      showError('Please choose PDF files (.pdf).');
      return;
    }
    if (pdfs.length === 1) {
      await inspectFile(pdfs[0]);
      return;
    }

    try {
      await ensurePdfLibsLoaded();
    } catch (libErr) {
      showError(libErr.message);
      return;
    }

    state.batchFiles = pdfs;
    var totalBytes = pdfs.reduce(function (acc, item) { return acc + item.size; }, 0);
    state.totalLocalBytes += totalBytes;

    var nameEl = $('dq-file-name');
    var statsEl = $('dq-file-stats');
    var readyLine = $('dq-ready-status');
    var localBytesEl = $('dq-proof-bytes-local');
    if (nameEl) nameEl.textContent = pdfs.length + ' PDFs selected (Batch Flatten)';
    if (statsEl) statsEl.textContent = formatBytes(totalBytes) + ' total → ' + state.preset.label;
    if (readyLine) {
      readyLine.style.display = 'inline-flex';
      readyLine.textContent = '✓ Ready to batch flatten ' + pdfs.length + ' PDFs offline';
    }
    if (localBytesEl) localBytesEl.textContent = formatBytesExact(state.totalLocalBytes) + ' on your device';

    $('dq-workspace').classList.add('is-visible');
    updatePrimaryButtonState();
  }

  async function inspectFile(file) {
    state.batchFiles = [];
    showError('');
    revokeOutputResources();
    revokeOriginalDoc();
    state.outputBytes = null;
    if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
    if ($('dq-preview-box')) $('dq-preview-box').setAttribute('hidden', '');
    if ($('dq-live-preview')) $('dq-live-preview').setAttribute('hidden', '');
    hideProgress();

    if (!file) return;
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
      showError('Please choose a PDF file (.pdf).');
      return;
    }

    try {
      await ensurePdfLibsLoaded();
    } catch (libErr) {
      showError(libErr.message);
      return;
    }

    var arrayBuffer;
    try {
      arrayBuffer = await file.arrayBuffer();
    } catch (err) {
      showError('Could not read that file from your device.');
      return;
    }

    var bytes = new Uint8Array(arrayBuffer);
    var headerStr = '';
    for (var i = 0; i < Math.min(bytes.length, 1024); i++) headerStr += String.fromCharCode(bytes[i]);
    if (headerStr.indexOf('%PDF-') === -1) {
      showError('That file is not a valid PDF document.');
      return;
    }

    state.totalLocalBytes += bytes.length;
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
          if (acroFormDict && typeof acroFormDict.has === 'function' && acroFormDict.has(window.PDFLib.PDFName.of('XFA'))) {
            state.isXfa = true;
          }
        }
      } catch (e) {}

      if (rawHasXfa) state.isXfa = true;

      try {
        state.formFieldCount = pdfDoc.getForm().getFields().length;
      } catch (e) {
        state.formFieldCount = 0;
      }
    } catch (loadErr) {
      var errMsg = String(loadErr && loadErr.message ? loadErr.message : loadErr).toLowerCase();
      if (errMsg.indexOf('encrypt') !== -1 || errMsg.indexOf('password') !== -1) {
        state.isEncrypted = true;
        state.isXfa = rawHasXfa;
      } else {
        try {
          var fallbackDoc = await window.pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
          state.pageCount = fallbackDoc.numPages;
          state.isXfa = rawHasXfa;
          fallbackDoc.destroy();
        } catch (pdfJsErr) {
          var jsMsg = String(pdfJsErr && pdfJsErr.message ? pdfJsErr.message : pdfJsErr).toLowerCase();
          if (jsMsg.indexOf('password') !== -1) {
            state.isEncrypted = true;
          } else {
            showError('Could not open this PDF. It may be damaged.');
            return;
          }
        }
      }
    }

    $('dq-workspace').classList.add('is-visible');
    renderFileStatus();
    if (!state.isEncrypted) {
      loadLivePreview();
    }
  }

  // =========================================================================
  // Demo File Generator (100% On-Device)
  // =========================================================================
  function createDemoPagePng(pageIndex, totalPages, title, lines, heavyScan) {
    return new Promise(function (resolve, reject) {
      var w = heavyScan ? 860 : 612;
      var h = heavyScan ? 1110 : 792;
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d', { alpha: false });

      if (heavyScan) {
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

      var pad = Math.round(w * 0.08);
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(pad, pad, w - pad * 2, Math.round(h * 0.075));
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold ' + Math.round(w * 0.032) + 'px sans-serif';
      ctx.fillText(title, pad + 18, pad + Math.round(h * 0.048));

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold ' + Math.round(w * 0.025) + 'px sans-serif';
      ctx.fillText('DEMO DOCUMENT — CREATED ON YOUR DEVICE', pad, pad + Math.round(h * 0.125));

      ctx.fillStyle = '#334155';
      ctx.font = Math.round(w * 0.021) + 'px monospace';
      var y = pad + Math.round(h * 0.18);
      lines.forEach(function (line) {
        ctx.fillText(line, pad, y);
        y += Math.round(h * 0.042);
      });

      ctx.strokeStyle = '#047857';
      ctx.lineWidth = 3;
      ctx.strokeRect(pad, y + 16, w - pad * 2, Math.round(h * 0.14));
      ctx.fillStyle = '#047857';
      ctx.font = 'bold ' + Math.round(w * 0.024) + 'px sans-serif';
      ctx.fillText('ZOOM PREVIEW CHECK AREA', pad + 18, y + 54);
      ctx.fillStyle = '#0F172A';
      ctx.font = Math.round(w * 0.02) + 'px monospace';
      ctx.fillText('ID: DOCQLY-2026-00' + (pageIndex + 1) + '  |  DOB: 1994-08-19  |  REF: 8849201', pad + 18, y + 92);

      ctx.fillStyle = '#64748B';
      ctx.font = Math.round(w * 0.018) + 'px sans-serif';
      ctx.fillText('Page ' + (pageIndex + 1) + ' of ' + totalPages + ' • Demo PDF • docqly.com', pad, h - pad);

      canvas.toBlob(function (blob) {
        disposeCanvas(canvas);
        if (!blob) { reject(new Error('Demo creation failed')); return; }
        blob.arrayBuffer().then(function (buf) { resolve(new Uint8Array(buf)); }).catch(reject);
      }, 'image/png');
    });
  }

  async function loadDemoPdf() {
    resetAll();
    var sampleBtn = $('dq-sample-btn');
    if (sampleBtn) {
      sampleBtn.disabled = true;
      sampleBtn.textContent = 'Creating Demo File...';
    }
    showError('');

    try {
      await ensurePdfLibsLoaded();
      var doc = await window.PDFLib.PDFDocument.create();
      var tool = state.toolId;
      var filename = 'Demo_IRCC_Passport & Bank #1.pdf';
      var pagesNeeded = 3;
      var heavyScan = true;
      var addFormFields = false;
      var title = 'DEMO IRCC DOCUMENT SCAN';
      var lines = [
        'DOCUMENT : Passport & Bank Statement Demo',
        'LIMIT    : Canada IRCC Safe Under 4 MB',
        'ID NO    : P04928174 (Check at 2x Zoom)',
        'DATE     : 14 MAR 2024 | EXP: 13 MAR 2034'
      ];

      if (tool === 'ceac') {
        filename = 'Demo_I-864_Sponsor & Tax.pdf';
        pagesNeeded = 2;
        addFormFields = true;
        title = 'DEMO NVC FORM I-864 PACKET';
        lines = [
          'DOCUMENT : Form I-864 Affidavit Demo',
          'LIMIT    : NVC / CEAC Safe Under 2 MB',
          'CASE NO  : NVC2026849102',
          'PURPOSE  : Fixes Invalid Image upload error'
        ];
      } else if (tool === 'uscis') {
        filename = 'Demo_I-765_OPT & I-20 #2 (é).pdf';
        pagesNeeded = 4;
        addFormFields = true;
        title = 'DEMO USCIS I-765 OPT PACKET';
        lines = [
          'DOCUMENT : Form I-765 OPT & I-20 Demo',
          'LIMIT    : USCIS Safe Under 6 MB',
          'FILENAME : Auto-cleans &, #, and é',
          'RECEIPT  : IOE0928471625'
        ];
      } else if (tool === 'flatten') {
        filename = 'Demo_Fillable_Form.pdf';
        pagesNeeded = 2;
        heavyScan = false;
        addFormFields = true;
        title = 'DEMO FILLABLE FORM';
        lines = [
          'DOCUMENT : Interactive Fillable PDF Demo',
          'GOAL     : Lock editable answers permanently',
          'REF ID   : APP-2026-77319'
        ];
      }

      for (var i = 0; i < pagesNeeded; i++) {
        var pngBytes = await createDemoPagePng(i, pagesNeeded, title, lines, heavyScan);
        var embedded = await doc.embedPng(pngBytes);
        var pg = doc.addPage([612, 792]);
        pg.drawImage(embedded, { x: 0, y: 0, width: 612, height: 792 });
        await yieldToUi();
      }

      if (addFormFields) {
        var form = doc.getForm();
        var firstPage = doc.getPages()[0];
        var f1 = form.createTextField('Applicant_Name');
        f1.setText('DEMO APPLICANT');
        f1.addToPage(firstPage, { x: 52, y: 185, width: 280, height: 24 });
        var f2 = form.createTextField('Reference_ID');
        f2.setText('REF-2026-99412');
        f2.addToPage(firstPage, { x: 52, y: 150, width: 220, height: 24 });
      }

      var pdfBytes = await doc.save();
      var demoFile = new File([pdfBytes], filename, { type: 'application/pdf' });
      await inspectFile(demoFile);
    } catch (err) {
      showError('Could not create demo file: ' + (err && err.message ? err.message : 'Please try again.'));
    } finally {
      if (sampleBtn) {
        sampleBtn.disabled = false;
        sampleBtn.textContent = 'Try Demo File';
      }
    }
  }

  // =========================================================================
  // Mobile-Safe Compression & Flattening Engine
  // =========================================================================
  function canvasToJpegBytes(canvas, quality) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (!blob) { reject(new Error('Image encoding failed')); return; }
          blob.arrayBuffer().then(function (buf) { resolve(new Uint8Array(buf)); }).catch(reject);
        }, 'image/jpeg', quality);
      } else {
        try {
          var base64 = canvas.toDataURL('image/jpeg', quality).split(',')[1];
          var bin = atob(base64);
          var out = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
          resolve(out);
        } catch (e) { reject(e); }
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

  async function renderPdfPageToCanvas(pdfJsDoc, pageNum, scale, grayscale) {
    var page = await pdfJsDoc.getPage(pageNum);
    var baseVp = page.getViewport({ scale: 1.0 });
    var origWidthPt = baseVp.width;
    var origHeightPt = baseVp.height;

    var maxDim = Math.max(origWidthPt * scale, origHeightPt * scale);
    var safeScale = maxDim > MAX_CANVAS_SIDE ? (MAX_CANVAS_SIDE / Math.max(origWidthPt, origHeightPt)) : scale;

    var vp = page.getViewport({ scale: safeScale });
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));

    var ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport: vp, intent: 'print' }).promise;
    if (grayscale) applyGrayscale(ctx, canvas.width, canvas.height);
    if (typeof page.cleanup === 'function') page.cleanup();

    return { canvas: canvas, origWidthPt: origWidthPt, origHeightPt: origHeightPt };
  }

  function pickSamplePages(totalPages) {
    if (totalPages <= 4) {
      var all = [];
      for (var i = 1; i <= totalPages; i++) all.push(i);
      return all;
    }
    var uniq = [];
    [1, Math.max(2, Math.round(totalPages * 0.34)), Math.min(totalPages - 1, Math.round(totalPages * 0.67)), totalPages].forEach(function (n) {
      if (uniq.indexOf(n) === -1) uniq.push(n);
    });
    return uniq;
  }

  async function calibrateWithSampling(pdfJsDoc, pageCount, targetBytes, grayscale, dpiMode) {
    var samplePages = pickSamplePages(pageCount);
    var calibrationBudget = Math.floor(targetBytes * 0.93);
    var scaleTiers = [2.0, 1.65, 1.35, 1.1, 0.88, 0.7];
    var minQ = 0.36;
    if (dpiMode === '100') {
      scaleTiers = [1.39, 1.15, 0.95, 0.78, 0.62, 0.50];
      minQ = 0.26;
    } else if (dpiMode === '150') {
      scaleTiers = [2.08, 1.65, 1.35, 1.1, 0.88, 0.7];
      minQ = 0.34;
    } else if (targetBytes <= 400000) {
      scaleTiers = [1.55, 1.35, 1.1, 0.88, 0.7, 0.55];
      minQ = 0.26;
    }
    var maxQ = 0.88;
    var chosenScale = scaleTiers[scaleTiers.length - 1];
    var chosenQuality = minQ;

    function estimateTotalBytes(sampleJpegSum) {
      return Math.round((sampleJpegSum / samplePages.length) * pageCount + pageCount * 1600 + 10000);
    }

    for (var t = 0; t < scaleTiers.length; t++) {
      if (state.cancelRequested) throw new Error('CANCELLED');
      var scale = scaleTiers[t];
      updateProgress(8 + t * 4, 'Finding best quality for your file...');

      var renderedSamples = [];
      try {
        for (var s = 0; s < samplePages.length; s++) {
          if (state.cancelRequested) throw new Error('CANCELLED');
          renderedSamples.push(await renderPdfPageToCanvas(pdfJsDoc, samplePages[s], scale, grayscale));
          await yieldToUi();
        }
        var floorSum = 0;
        for (var a = 0; a < renderedSamples.length; a++) {
          floorSum += (await canvasToJpegBytes(renderedSamples[a].canvas, minQ)).length;
        }
        if (estimateTotalBytes(floorSum) > calibrationBudget && t < scaleTiers.length - 1) continue;

        chosenScale = scale;
        var low = minQ, high = maxQ, bestQ = minQ;
        for (var iter = 0; iter < 5; iter++) {
          if (state.cancelRequested) throw new Error('CANCELLED');
          var mid = (low + high) / 2;
          var sumBytes = 0;
          for (var b = 0; b < renderedSamples.length; b++) {
            sumBytes += (await canvasToJpegBytes(renderedSamples[b].canvas, mid)).length;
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
        renderedSamples.forEach(function (item) { disposeCanvas(item.canvas); });
      }
    }
    return { scale: chosenScale, quality: chosenQuality };
  }

  async function buildPdfPass(pdfJsDoc, pageCount, scale, quality, grayscale, stripMetadata, progressBase, progressSpan) {
    var outDoc = await window.PDFLib.PDFDocument.create();
    for (var p = 1; p <= pageCount; p++) {
      if (state.cancelRequested) throw new Error('CANCELLED');
      updateProgress(progressBase + ((p - 1) / pageCount) * progressSpan, 'Processing page ' + p + ' of ' + pageCount + '...');
      var rendered = await renderPdfPageToCanvas(pdfJsDoc, p, scale, grayscale);
      try {
        var jpgBytes = await canvasToJpegBytes(rendered.canvas, quality);
        var embeddedImg = await outDoc.embedJpg(jpgBytes);
        var page = outDoc.addPage([rendered.origWidthPt, rendered.origHeightPt]);
        page.drawImage(embeddedImg, { x: 0, y: 0, width: rendered.origWidthPt, height: rendered.origHeightPt });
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
      outDoc.setProducer('Docqly');
      outDoc.setCreator('');
    }
    return await outDoc.save({ useObjectStreams: true });
  }

  async function runBatchFlatten() {
    if (!state.batchFiles || state.batchFiles.length < 2 || state.isProcessing) return;

    state.isProcessing = true;
    state.cancelRequested = false;
    revokeOutputResources();
    showError('');
    if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
    if ($('dq-preview-box')) $('dq-preview-box').setAttribute('hidden', '');
    $('dq-compress-btn').disabled = true;
    if ($('dq-cancel-btn')) $('dq-cancel-btn').style.display = 'inline-flex';
    updatePrimaryButtonState();

    var grayscale = $('dq-opt-grayscale') ? $('dq-opt-grayscale').checked : false;
    var stripMetadata = $('dq-opt-metadata') ? $('dq-opt-metadata').checked : true;
    var useSanitizedName = $('dq-opt-sanitize') ? $('dq-opt-sanitize').checked : true;
    var dpiMode = $('dq-opt-dpi') ? $('dq-opt-dpi').value : 'auto';
    var results = [];
    var skipped = [];

    try {
      await ensurePdfLibsLoaded();
      var totalFiles = state.batchFiles.length;
      for (var idx = 0; idx < totalFiles; idx++) {
        if (state.cancelRequested) throw new Error('CANCELLED');
        var file = state.batchFiles[idx];
        var basePct = Math.round((idx / totalFiles) * 95);
        var spanPct = Math.max(5, Math.round(95 / totalFiles));
        updateProgress(basePct, 'Flattening file ' + (idx + 1) + ' of ' + totalFiles + ': ' + file.name);

        var pdfJsDoc = null;
        try {
          var buf = await file.arrayBuffer();
          var inBytes = new Uint8Array(buf);
          pdfJsDoc = await window.pdfjsLib.getDocument({ data: inBytes.slice(0) }).promise;
          var pageCount = pdfJsDoc.numPages;
          var outBytes;

          if (state.preset.mode === 'flatten') {
            var fixedScale = state.preset.fixedScale || 2.08;
            var fixedQuality = state.preset.fixedQuality || 0.86;
            outBytes = await buildPdfPass(pdfJsDoc, pageCount, fixedScale, fixedQuality, grayscale, stripMetadata, basePct, spanPct);
          } else {
            var params = await calibrateWithSampling(pdfJsDoc, pageCount, state.preset.targetBytes, grayscale, dpiMode);
            outBytes = await buildPdfPass(pdfJsDoc, pageCount, params.scale, params.quality, grayscale, stripMetadata, basePct, spanPct);
          }

          var outName = useSanitizedName ? sanitizeFilename(file.name) : file.name.replace(/\.pdf$/i, '') + '_flattened.pdf';
          var blobUrl = URL.createObjectURL(new Blob([outBytes], { type: 'application/pdf' }));
          results.push({
            originalName: file.name,
            outputName: outName,
            originalSize: inBytes.length,
            outputSize: outBytes.length,
            pageCount: pageCount,
            url: blobUrl
          });
        } catch (fileErr) {
          if (fileErr && fileErr.message === 'CANCELLED') throw fileErr;
          skipped.push(file.name);
        } finally {
          if (pdfJsDoc) { try { pdfJsDoc.destroy(); } catch (e) {} }
        }
        await yieldToUi();
      }

      if (!results.length) {
        showError('Could not flatten the selected PDFs. Password-locked or damaged files cannot be processed.');
        hideProgress();
        return;
      }

      state.batchResults = results;
      var panel = $('dq-result-panel');
      var headline = $('dq-result-headline');
      var sub = $('dq-result-sub');
      var dlBtn = $('dq-download-btn');
      var previewToggle = $('dq-toggle-preview-btn');
      var nameTag = $('dq-output-filename');

      if (headline) headline.textContent = results.length + ' PDF' + (results.length === 1 ? '' : 's') + ' Flattened & Ready!';
      if (sub) {
        sub.textContent = skipped.length
          ? ('Locked ' + results.length + ' file(s) offline. Skipped ' + skipped.length + ' locked/unreadable file(s).')
          : 'All form fields and signatures are permanently locked offline. Save each file below or tap Download All.';
      }
      if (previewToggle) previewToggle.style.display = 'none';
      if (nameTag) nameTag.textContent = results.length + ' flattened files ready on your device';

      if (dlBtn) {
        dlBtn.textContent = 'Download All ' + results.length + ' PDFs';
        dlBtn.href = '#dq-batch-results';
        dlBtn.removeAttribute('download');
        dlBtn.onclick = function (e) {
          e.preventDefault();
          results.forEach(function (item, i) {
            setTimeout(function () {
              var a = document.createElement('a');
              a.href = item.url;
              a.download = item.outputName;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
            }, i * 250);
          });
        };
      }

      var batchBox = $('dq-batch-results');
      if (batchBox) batchBox.remove();
      batchBox = document.createElement('div');
      batchBox.id = 'dq-batch-results';
      batchBox.className = 'dq-preflight';
      batchBox.style.marginTop = '14px';
      var listEl = document.createElement('ul');
      listEl.className = 'dq-preflight-list';
      results.forEach(function (item) {
        var li = document.createElement('li');
        li.className = 'dq-check-item';
        li.style.justifyContent = 'space-between';
        li.style.alignItems = 'center';
        var infoDiv = document.createElement('div');
        var titleEl = document.createElement('div');
        titleEl.className = 'dq-check-title';
        titleEl.textContent = item.outputName;
        var detailEl = document.createElement('div');
        detailEl.className = 'dq-check-detail';
        detailEl.textContent = item.pageCount + ' page(s) • ' + formatBytes(item.originalSize) + ' → ' + formatBytes(item.outputSize);
        infoDiv.appendChild(titleEl);
        infoDiv.appendChild(detailEl);
        var aLink = document.createElement('a');
        aLink.className = 'dq-btn dq-btn-secondary dq-btn-compact';
        aLink.href = item.url;
        aLink.download = item.outputName;
        aLink.textContent = 'Download';
        li.appendChild(infoDiv);
        li.appendChild(aLink);
        listEl.appendChild(li);
      });
      batchBox.appendChild(listEl);
      if (panel) {
        panel.appendChild(batchBox);
        panel.classList.add('is-visible');
      }
      syncStickyBar();
      hideProgress();
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (err) {
      hideProgress();
      if (err && err.message === 'CANCELLED') {
        showError('Batch flattening cancelled. Your original files were not changed.');
      } else {
        showError('Something went wrong: ' + (err && err.message ? err.message : 'Please try again.'));
      }
    } finally {
      state.isProcessing = false;
      if ($('dq-cancel-btn')) $('dq-cancel-btn').style.display = 'none';
      updatePrimaryButtonState();
    }
  }

  async function runProcess() {
    if (state.batchFiles && state.batchFiles.length > 1) {
      return runBatchFlatten();
    }
    if (!state.file || !state.inputBytes || state.isProcessing || state.isEncrypted) return;

    state.isProcessing = true;
    state.cancelRequested = false;
    state.outputBytes = null;
    showError('');
    if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
    if ($('dq-preview-box')) $('dq-preview-box').setAttribute('hidden', '');
    $('dq-compress-btn').disabled = true;
    if ($('dq-cancel-btn')) $('dq-cancel-btn').style.display = 'inline-flex';
    updatePrimaryButtonState();

    var grayscale = $('dq-opt-grayscale') ? $('dq-opt-grayscale').checked : false;
    var stripMetadata = $('dq-opt-metadata') ? $('dq-opt-metadata').checked : true;
    var useSanitizedName = $('dq-opt-sanitize') ? $('dq-opt-sanitize').checked : true;
    var dpiMode = $('dq-opt-dpi') ? $('dq-opt-dpi').value : 'auto';

    var pdfJsDoc = null;
    try {
      await ensurePdfLibsLoaded();
      updateProgress(4, 'Opening PDF on your device...');
      pdfJsDoc = await window.pdfjsLib.getDocument({ data: state.inputBytes.slice(0) }).promise;
      var pageCount = pdfJsDoc.numPages;

      var currentScale, currentQuality, outputBytes;
      if (state.preset.mode === 'flatten') {
        currentScale = state.preset.fixedScale || 2.08;
        currentQuality = state.preset.fixedQuality || 0.86;
        outputBytes = await buildPdfPass(pdfJsDoc, pageCount, currentScale, currentQuality, grayscale, stripMetadata, 12, 84);
      } else {
        var params = await calibrateWithSampling(pdfJsDoc, pageCount, state.preset.targetBytes, grayscale, dpiMode);
        currentScale = params.scale;
        currentQuality = params.quality;
        outputBytes = await buildPdfPass(pdfJsDoc, pageCount, currentScale, currentQuality, grayscale, stripMetadata, 28, 62);

        var attempts = 0;
        var minQualityFloor = (dpiMode === '100' || state.preset.targetBytes <= 400000) ? 0.24 : 0.30;
        var minScaleFloor = (dpiMode === '100' || state.preset.targetBytes <= 400000) ? 0.45 : 0.58;
        while (outputBytes.length > state.preset.targetBytes && attempts < 2) {
          if (state.cancelRequested) throw new Error('CANCELLED');
          attempts++;
          var ratio = (state.preset.targetBytes * 0.90) / outputBytes.length;
          if (currentQuality > minQualityFloor + 0.04) currentQuality = Math.max(minQualityFloor, Math.round(currentQuality * Math.min(0.82, ratio) * 100) / 100);
          if (ratio < 0.78 || currentQuality <= minQualityFloor + 0.04) currentScale = Math.max(minScaleFloor, Math.round(currentScale * Math.sqrt(Math.min(0.85, ratio)) * 100) / 100);
          updateProgress(91, 'Fine-tuning file size...');
          outputBytes = await buildPdfPass(pdfJsDoc, pageCount, currentScale, currentQuality, grayscale, stripMetadata, 91, 7);
        }
      }

      var guardTriggered = false;
      var finalBytes = outputBytes;
      var needsStructuralRebuild = state.preset.forceRebuild || grayscale || state.formFieldCount > 0 || dpiMode === '100' || dpiMode === '150';
      if (outputBytes.length >= state.inputBytes.length && !needsStructuralRebuild) {
        guardTriggered = true;
        finalBytes = state.inputBytes;
      }

      revokeOutputResources();
      state.outputBytes = finalBytes;
      state.outputFilename = useSanitizedName ? state.sanitizedFilename : state.file.name;
      state.outputBlobUrl = URL.createObjectURL(new Blob([finalBytes], { type: 'application/pdf' }));

      renderResultPanel({
        originalSize: state.inputBytes.length,
        outputSize: finalBytes.length,
        guardTriggered: guardTriggered,
        filename: state.outputFilename,
        meetsLimit: state.preset.mode === 'flatten' ? true : finalBytes.length <= state.preset.portalHardBytes
      });

      hideProgress();
    } catch (err) {
      hideProgress();
      if (err && err.message === 'CANCELLED') {
        showError('Cancelled. Your original file was not changed.');
      } else {
        showError('Something went wrong: ' + (err && err.message ? err.message : 'Please try again.'));
      }
    } finally {
      if (pdfJsDoc) { try { pdfJsDoc.destroy(); } catch (e) {} }
      state.isProcessing = false;
      if ($('dq-cancel-btn')) $('dq-cancel-btn').style.display = 'none';
      updatePrimaryButtonState();
    }
  }

  // =========================================================================
  // Real-Time Live Preview (Immediately Renders Original PDF on File Load)
  // =========================================================================
  function syncLiveGrayscalePreview() {
    var canvas = $('dq-live-canvas');
    var badge = $('dq-live-badge');
    var grayOpt = $('dq-opt-grayscale');
    var isGray = !!(grayOpt && grayOpt.checked);
    if (canvas) canvas.classList.toggle('is-grayscale', isGray);
    if (badge && state.file) {
      badge.textContent = formatBytes(state.file.size) + (isGray ? ' • B&W Preview' : ' • Original');
    }
  }

  async function loadLivePreview() {
    var box = $('dq-live-preview');
    var canvas = $('dq-live-canvas');
    var vpBox = $('dq-live-viewport');
    var pageInfo = $('dq-live-page-info');
    if (!box || !canvas || !state.inputBytes || state.isEncrypted) return;

    box.removeAttribute('hidden');
    canvas.setAttribute('data-live-ready', 'false');
    if (vpBox) vpBox.classList.add('is-loading');
    if (pageInfo) pageInfo.textContent = 'Loading...';
    if ($('dq-live-prev-btn')) $('dq-live-prev-btn').disabled = true;
    if ($('dq-live-next-btn')) $('dq-live-next-btn').disabled = true;
    syncLiveGrayscalePreview();

    try {
      var doc = await window.pdfjsLib.getDocument({ data: state.inputBytes.slice(0) }).promise;
      if (!state.inputBytes) {
        try { doc.destroy(); } catch (e) {}
        return;
      }
      if (state.originalPdfDoc && state.originalPdfDoc !== doc) {
        try { state.originalPdfDoc.destroy(); } catch (e) {}
      }
      state.originalPdfDoc = doc;
      state.livePageNum = 1;
      if (pageInfo) pageInfo.textContent = '1 / ' + doc.numPages;
      if ($('dq-live-next-btn')) $('dq-live-next-btn').disabled = doc.numPages <= 1;
      await renderLivePreviewPage(1);
    } catch (err) {
      if (vpBox) vpBox.classList.remove('is-loading');
      box.setAttribute('hidden', '');
    }
  }

  async function renderLivePreviewPage(pageNum) {
    if (!state.originalPdfDoc) return;
    var activeDoc = state.originalPdfDoc;
    var total = activeDoc.numPages;
    state.livePageNum = Math.max(1, Math.min(total, pageNum));

    if ($('dq-live-page-info')) $('dq-live-page-info').textContent = state.livePageNum + ' / ' + total;
    if ($('dq-live-prev-btn')) $('dq-live-prev-btn').disabled = state.livePageNum <= 1;
    if ($('dq-live-next-btn')) $('dq-live-next-btn').disabled = state.livePageNum >= total;

    if (state.liveRenderTask) {
      try { state.liveRenderTask.cancel(); } catch (e) {}
      state.liveRenderTask = null;
    }

    var canvas = $('dq-live-canvas');
    var vpBox = $('dq-live-viewport');
    if (!canvas) return;
    canvas.setAttribute('data-live-ready', 'false');
    if (vpBox) vpBox.classList.add('is-loading');

    try {
      var page = await activeDoc.getPage(state.livePageNum);
      if (state.originalPdfDoc !== activeDoc) return;
      var baseVp = page.getViewport({ scale: 1.0 });
      var backingScale = Math.min(1.6, 1100 / Math.max(baseVp.width, baseVp.height));
      var vp = page.getViewport({ scale: backingScale });

      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      var ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      var renderTask = page.render({ canvasContext: ctx, viewport: vp });
      state.liveRenderTask = renderTask;
      await renderTask.promise;
      if (state.liveRenderTask === renderTask) state.liveRenderTask = null;
      if (typeof page.cleanup === 'function') page.cleanup();

      syncLiveGrayscalePreview();
      canvas.setAttribute('data-live-ready', 'true');
      if (vpBox) vpBox.classList.remove('is-loading');
    } catch (err) {
      if (err && (err.name === 'RenderingCancelledException' || String(err).indexOf('RenderingCancelled') !== -1)) return;
      if (vpBox) vpBox.classList.remove('is-loading');
    }
  }

  // =========================================================================
  // Result Panel + Automatic Before & After Side-by-Side Visual Compare
  // =========================================================================
  function renderResultPanel(info) {
    var panel = $('dq-result-panel');
    var headline = $('dq-result-headline');
    var sub = $('dq-result-sub');
    var dlBtn = $('dq-download-btn');
    var previewToggle = $('dq-toggle-preview-btn');
    var nameTag = $('dq-output-filename');

    var origStr = formatBytes(info.originalSize);
    var outStr = formatBytes(info.outputSize);
    var savedPct = info.originalSize > 0
      ? Math.round((1 - info.outputSize / info.originalSize) * 100)
      : 0;

    if (info.guardTriggered) {
      headline.textContent = origStr + ' (Already Optimal) • Ready!';
      sub.textContent = 'Your original file is already smaller, so we kept it untouched.';
    } else if (state.preset.mode === 'flatten') {
      headline.textContent = outStr + ' • Flattened & Ready!';
      sub.textContent = 'All form answers are permanently locked for portal upload.';
    } else if (info.meetsLimit) {
      headline.textContent = origStr + ' → ' + outStr + ' • Ready!';
      sub.textContent = 'Safely under the portal limit. Tap Download PDF to save.';
    } else {
      headline.textContent = origStr + ' → ' + outStr + ' (Try Grayscale)';
      sub.textContent = 'Open Advanced Settings and turn on Black & White mode for a smaller file.';
    }

    // Crisp visual reduction badge ("Saved XX%") above headline
    var pill = panel.querySelector('.dq-saved-pill');
    if (!pill && headline && headline.parentNode) {
      pill = document.createElement('div');
      pill.className = 'dq-saved-pill';
      headline.parentNode.insertBefore(pill, headline);
    }
    if (pill) {
      pill.classList.remove('is-neutral', 'is-warn');
      if (info.guardTriggered) {
        pill.classList.add('is-neutral');
        pill.textContent = '✓ Already Optimal · Original Kept';
      } else if (state.preset.mode === 'flatten') {
        pill.textContent = savedPct > 0 ? '✓ Flattened & Saved ' + savedPct + '%' : '✓ Locked Static Pages';
      } else if (!info.meetsLimit) {
        pill.classList.add('is-warn');
        pill.textContent = savedPct > 0 ? 'Reduced ' + savedPct + '% · Try Black & White Mode' : 'Try Black & White Mode';
      } else if (savedPct > 0) {
        pill.textContent = '✓ Saved ' + savedPct + '% · Safe Under Limit';
      } else {
        pill.classList.add('is-neutral');
        pill.textContent = '✓ Portal-Ready PDF';
      }
    }

    dlBtn.onclick = null;
    dlBtn.textContent = 'Download PDF';
    dlBtn.href = state.outputBlobUrl;
    dlBtn.download = info.filename;
    if (previewToggle) previewToggle.style.display = '';
    if (nameTag) nameTag.textContent = info.filename;

    // Update Before & After size badges
    if ($('dq-before-size')) $('dq-before-size').textContent = origStr;
    if ($('dq-after-size')) {
      $('dq-after-size').textContent = savedPct > 0
        ? outStr + ' (−' + savedPct + '%)'
        : outStr;
    }

    // Hide single Live Preview since Before & After Compare shows BOTH side-by-side
    if ($('dq-live-preview')) $('dq-live-preview').setAttribute('hidden', '');

    panel.classList.add('is-visible');
    syncStickyBar();

    // Automatically open and render side-by-side Before & After Compare
    openCompareBox();
    if (previewToggle) {
      previewToggle.textContent = 'Hide Compare';
      previewToggle.setAttribute('aria-expanded', 'true');
    }

    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function openCompareBox() {
    var box = $('dq-preview-box');
    var vpBefore = $('dq-before-viewport');
    var vpAfter = $('dq-after-viewport');
    var pageInfo = $('dq-preview-page-info');
    if (!box || !state.outputBytes) return;
    box.removeAttribute('hidden');

    if (!state.previewLoaded) {
      state.previewPageNum = 1;
      state.previewZoom2x = false;
      if (vpBefore) {
        vpBefore.classList.remove('is-zoomed');
        vpBefore.classList.add('is-loading');
      }
      if (vpAfter) {
        vpAfter.classList.remove('is-zoomed');
        vpAfter.classList.add('is-loading');
      }
      if (pageInfo) pageInfo.textContent = 'Loading...';
      if ($('dq-prev-page-btn')) $('dq-prev-page-btn').disabled = true;
      if ($('dq-next-page-btn')) $('dq-next-page-btn').disabled = true;
      if ($('dq-zoom-1x-btn')) $('dq-zoom-1x-btn').classList.add('is-active');
      if ($('dq-zoom-2x-btn')) $('dq-zoom-2x-btn').classList.remove('is-active');

      try {
        if (!state.originalPdfDoc && state.inputBytes && !state.isEncrypted) {
          state.originalPdfDoc = await window.pdfjsLib.getDocument({ data: state.inputBytes.slice(0) }).promise;
        }
        var outDoc = await window.pdfjsLib.getDocument({ data: state.outputBytes.slice(0) }).promise;
        state.previewPdfDoc = outDoc;
        state.previewLoaded = true;
        if (pageInfo) pageInfo.textContent = '1 / ' + outDoc.numPages;
        if ($('dq-next-page-btn')) $('dq-next-page-btn').disabled = outDoc.numPages <= 1;
        await renderComparePages(1);
      } catch (err) {
        if (vpBefore) vpBefore.classList.remove('is-loading');
        if (vpAfter) vpAfter.classList.remove('is-loading');
      }
    }
  }

  async function togglePreview() {
    var box = $('dq-preview-box');
    var btn = $('dq-toggle-preview-btn');
    if (!box || !state.outputBytes) return;

    var isHidden = box.hasAttribute('hidden');
    if (!isHidden) {
      box.setAttribute('hidden', '');
      if (btn) {
        btn.textContent = 'Compare Before & After';
        btn.setAttribute('aria-expanded', 'false');
      }
      return;
    }

    if (btn) {
      btn.textContent = 'Hide Compare';
      btn.setAttribute('aria-expanded', 'true');
    }
    await openCompareBox();
  }

  async function renderSingleDocToCanvas(doc, pageNum, canvas, taskKey) {
    if (!doc || !canvas) return;
    if (state[taskKey]) {
      try { state[taskKey].cancel(); } catch (e) {}
      state[taskKey] = null;
    }
    canvas.setAttribute('data-preview-ready', 'false');
    try {
      var clampedPage = Math.max(1, Math.min(doc.numPages, pageNum));
      var page = await doc.getPage(clampedPage);
      var baseVp = page.getViewport({ scale: 1.0 });
      var backingScale = Math.min(2.0, 1200 / Math.max(baseVp.width, baseVp.height));
      var vp = page.getViewport({ scale: backingScale });

      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      var ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      var renderTask = page.render({ canvasContext: ctx, viewport: vp });
      state[taskKey] = renderTask;
      await renderTask.promise;
      if (state[taskKey] === renderTask) state[taskKey] = null;
      if (typeof page.cleanup === 'function') page.cleanup();

      canvas.setAttribute('data-preview-ready', 'true');
    } catch (err) {
      if (err && (err.name === 'RenderingCancelledException' || String(err).indexOf('RenderingCancelled') !== -1)) return;
    }
  }

  async function renderComparePages(pageNum) {
    if (!state.previewPdfDoc) return;
    var total = state.previewPdfDoc.numPages;
    state.previewPageNum = Math.max(1, Math.min(total, pageNum));

    if ($('dq-preview-page-info')) $('dq-preview-page-info').textContent = state.previewPageNum + ' / ' + total;
    if ($('dq-prev-page-btn')) $('dq-prev-page-btn').disabled = state.previewPageNum <= 1;
    if ($('dq-next-page-btn')) $('dq-next-page-btn').disabled = state.previewPageNum >= total;

    var vpBefore = $('dq-before-viewport');
    var vpAfter = $('dq-after-viewport');
    if (vpBefore) vpBefore.classList.add('is-loading');
    if (vpAfter) vpAfter.classList.add('is-loading');

    await Promise.all([
      renderSingleDocToCanvas(state.originalPdfDoc || state.previewPdfDoc, state.previewPageNum, $('dq-before-canvas'), 'beforeRenderTask'),
      renderSingleDocToCanvas(state.previewPdfDoc, state.previewPageNum, $('dq-after-canvas'), 'afterRenderTask')
    ]);

    var availW = vpAfter ? Math.max(120, vpAfter.clientWidth - 16) : 240;
    state.previewBaseCssWidth = availW;
    applyPreviewZoomStyle();
    if (vpBefore) vpBefore.classList.remove('is-loading');
    if (vpAfter) vpAfter.classList.remove('is-loading');
  }

  function applyPreviewZoomStyle() {
    var beforeCanvas = $('dq-before-canvas');
    var afterCanvas = $('dq-after-canvas');
    var beforeVp = $('dq-before-viewport');
    var afterVp = $('dq-after-viewport');
    var targetW = state.previewZoom2x ? (state.previewBaseCssWidth * 2) : state.previewBaseCssWidth;

    [beforeVp, afterVp].forEach(function (vp) {
      if (vp) vp.classList.toggle('is-zoomed', state.previewZoom2x);
    });
    [beforeCanvas, afterCanvas].forEach(function (cv) {
      if (cv) cv.style.width = targetW + 'px';
    });

    if ($('dq-zoom-1x-btn')) $('dq-zoom-1x-btn').classList.toggle('is-active', !state.previewZoom2x);
    if ($('dq-zoom-2x-btn')) $('dq-zoom-2x-btn').classList.toggle('is-active', state.previewZoom2x);
  }

  function wireScrollSync(vpA, vpB) {
    if (!vpA || !vpB) return;
    var syncing = false;
    function sync(src, dst) {
      if (syncing) return;
      syncing = true;
      dst.scrollLeft = src.scrollLeft;
      dst.scrollTop = src.scrollTop;
      requestAnimationFrame(function () { syncing = false; });
    }
    vpA.addEventListener('scroll', function () { sync(vpA, vpB); }, { passive: true });
    vpB.addEventListener('scroll', function () { sync(vpB, vpA); }, { passive: true });
  }

  // =========================================================================
  // Mode / Preset Switching & Event Wiring
  // =========================================================================
  function switchToolMode(toolId) {
    if (!TOOL_DEFAULTS[toolId]) return;
    state.toolId = toolId;
    document.querySelectorAll('.dq-portal-tab').forEach(function (tab) {
      var active = tab.getAttribute('data-switch-tool') === toolId;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    applyPreset(TOOL_DEFAULTS[toolId].preset);
    updatePrimaryButtonState();
    if (state.file) {
      state.sanitizedFilename = sanitizeFilename(state.file.name);
      renderFileStatus();
    }
  }

  function applyPreset(presetId) {
    state.presetId = presetId;
    document.querySelectorAll('.dq-preset-btn').forEach(function (b) {
      var active = b.getAttribute('data-preset') === presetId;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (presetId === 'custom') {
      updateCustomTarget();
      return;
    }

    if (PRESET_DEFS[presetId]) {
      state.preset = PRESET_DEFS[presetId];
      var dpiSel = $('dq-opt-dpi');
      if (dpiSel) {
        dpiSel.value = state.preset.defaultDpi || 'auto';
      }
    }

    if (state.batchFiles && state.batchFiles.length > 1) {
      var statsEl = $('dq-file-stats');
      var bTotal = state.batchFiles.reduce(function (acc, f) { return acc + f.size; }, 0);
      if (statsEl) statsEl.textContent = formatBytes(bTotal) + ' total → ' + state.preset.label;
      syncStickyBar();
    } else if (state.file) {
      renderFileStatus();
    }
  }

  function updateCustomTarget() {
    var valEl = $('dq-custom-value');
    var unitEl = $('dq-custom-unit');
    if (!valEl || !unitEl) return;
    var val = parseFloat(valEl.value);
    var unit = unitEl.value;
    if (isNaN(val) || val <= 0) return;
    var bytes = unit === 'KB' ? Math.round(val * 1000) : Math.round(val * 1000000);
    bytes = Math.max(50000, bytes);
    state.preset = {
      label: 'Custom under ' + val + ' ' + unit,
      portalHardBytes: bytes,
      targetBytes: Math.round(bytes * 0.96),
      mode: 'compress',
      forceRebuild: state.toolId === 'ceac' || state.toolId === 'flatten'
    };
    if (state.file) renderFileStatus();
  }

  function resetAll() {
    revokeOutputResources();
    revokeOriginalDoc();
    state.file = null;
    state.batchFiles = [];
    state.inputBytes = null;
    state.outputBytes = null;
    state.pageCount = 0;
    state.isEncrypted = false;
    state.isXfa = false;
    $('dq-file-input').value = '';
    $('dq-workspace').classList.remove('is-visible');
    if ($('dq-live-preview')) $('dq-live-preview').setAttribute('hidden', '');
    if ($('dq-live-page-info')) $('dq-live-page-info').textContent = 'Loading...';
    if ($('dq-preview-page-info')) $('dq-preview-page-info').textContent = 'Loading...';
    if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
    if ($('dq-preview-box')) $('dq-preview-box').setAttribute('hidden', '');
    if ($('dq-xfa-alert')) $('dq-xfa-alert').classList.remove('is-visible');
    if ($('dq-lock-alert')) $('dq-lock-alert').classList.remove('is-visible');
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
    var defaultPreset = root.getAttribute('data-default-preset') || TOOL_DEFAULTS[state.toolId].preset;
    applyPreset(defaultPreset);
    updatePrimaryButtonState();

    // Homepage 4-Tab Switcher
    document.querySelectorAll('.dq-portal-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        switchToolMode(tab.getAttribute('data-switch-tool'));
      });
    });

    // Preset Chips
    document.querySelectorAll('.dq-preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyPreset(btn.getAttribute('data-preset'));
      });
    });

    // Real-time Grayscale Preview Toggle
    if ($('dq-opt-grayscale')) {
      $('dq-opt-grayscale').addEventListener('change', syncLiveGrayscalePreview);
    }

    // Custom Target inside Advanced Settings
    var customVal = $('dq-custom-value');
    var customUnit = $('dq-custom-unit');
    if (customVal) {
      customVal.addEventListener('input', function () {
        state.presetId = 'custom';
        document.querySelectorAll('.dq-preset-btn').forEach(function (b) { b.classList.remove('is-active'); });
        updateCustomTarget();
      });
    }
    if (customUnit) {
      customUnit.addEventListener('change', function () {
        if ($('dq-custom-value') && $('dq-custom-value').value) updateCustomTarget();
      });
    }

    // File Selection & Demo Button
    if ($('dq-select-file-btn')) {
      $('dq-select-file-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        fileInput.click();
      });
    }
    if ($('dq-sample-btn')) {
      $('dq-sample-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        loadDemoPdf();
      });
    }
    dropzone.addEventListener('click', function () { fileInput.click(); });
    dropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
    });
    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files.length > 1 && state.toolId === 'flatten') {
        inspectBatchFiles(fileInput.files);
      } else if (fileInput.files && fileInput.files[0]) {
        inspectFile(fileInput.files[0]);
      }
    });

    ['dragenter', 'dragover'].forEach(function (evtName) {
      dropzone.addEventListener(evtName, function (e) {
        e.preventDefault(); e.stopPropagation(); dropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'drop'].forEach(function (evtName) {
      dropzone.addEventListener(evtName, function (e) {
        e.preventDefault(); e.stopPropagation(); dropzone.classList.remove('is-dragover');
      });
    });
    dropzone.addEventListener('drop', function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length > 1 && state.toolId === 'flatten') {
        inspectBatchFiles(files);
      } else if (files && files[0]) {
        inspectFile(files[0]);
      }
    });

    if ($('dq-xfa-confirm-checkbox')) {
      $('dq-xfa-confirm-checkbox').addEventListener('change', updatePrimaryButtonState);
    }

    $('dq-compress-btn').addEventListener('click', runProcess);
    if ($('dq-sticky-action-btn')) $('dq-sticky-action-btn').addEventListener('click', runProcess);
    if ($('dq-cancel-btn')) $('dq-cancel-btn').addEventListener('click', function () { state.cancelRequested = true; });
    if ($('dq-change-file-btn')) $('dq-change-file-btn').addEventListener('click', function () { resetAll(); fileInput.click(); });
    if ($('dq-reset-btn')) $('dq-reset-btn').addEventListener('click', resetAll);

    // Live Preview Page Navigation
    if ($('dq-live-prev-btn')) $('dq-live-prev-btn').addEventListener('click', function () { renderLivePreviewPage(state.livePageNum - 1); });
    if ($('dq-live-next-btn')) $('dq-live-next-btn').addEventListener('click', function () { renderLivePreviewPage(state.livePageNum + 1); });

    // Before & After Compare Controls + Scroll Sync
    if ($('dq-toggle-preview-btn')) $('dq-toggle-preview-btn').addEventListener('click', togglePreview);
    if ($('dq-zoom-1x-btn')) $('dq-zoom-1x-btn').addEventListener('click', function () { state.previewZoom2x = false; applyPreviewZoomStyle(); });
    if ($('dq-zoom-2x-btn')) $('dq-zoom-2x-btn').addEventListener('click', function () { state.previewZoom2x = true; applyPreviewZoomStyle(); });
    if ($('dq-prev-page-btn')) $('dq-prev-page-btn').addEventListener('click', function () { renderComparePages(state.previewPageNum - 1); });
    if ($('dq-next-page-btn')) $('dq-next-page-btn').addEventListener('click', function () { renderComparePages(state.previewPageNum + 1); });
    wireScrollSync($('dq-before-viewport'), $('dq-after-viewport'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
