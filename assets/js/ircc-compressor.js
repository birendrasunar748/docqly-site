/* ==========================================================================
   Docqly.com — T1: IRCC 4MB/2MB Client-Side PDF Compressor & Pre-Flight Engine
   100% Browser RAM Processing | Zero Server Uploads
   Features:
   - 6-Point Pre-Flight Compliance Inspector
   - Adobe XFA Dynamic Form Detection & Safety Guard (IMM Forms)
   - Mobile-Safe Sampling Compression + Binary-Search Quality Tuning
   - Never-Bigger-File Safety Guard
   - 2x Zoom Actual-Output Legibility Inspector
   ========================================================================== */
(function () {
  'use strict';

  var PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var MAX_CANVAS_SIDE = 2200; // Prevents iOS Safari / mobile RAM canvas crashes

  // State
  var state = {
    file: null,
    inputBytes: null,
    pageCount: 0,
    isEncrypted: false,
    isXfa: false,
    formFieldCount: 0,
    annotationCount: 0,
    filenameClean: true,
    sanitizedFilename: '',
    // Portal preset target (bytes) — defaults to IRCC 4MB ceiling with safe margin (3.85 MB)
    presetId: 'ircc-4mb',
    portalLabel: 'IRCC Secure / PR / Citizenship (4 MB Limit)',
    portalHardBytes: 4 * 1000 * 1000, // Strict decimal 4.00 MB ceiling
    targetBytes: Math.round(3.85 * 1000 * 1000),
    // Output state
    outputBytes: null,
    outputBlobUrl: null,
    previewPdfDoc: null,
    previewRenderTask: null,
    previewPageNum: 1,
    previewZoom2x: false,
    previewBaseCssWidth: 520,
    isProcessing: false,
    cancelRequested: false
  };

  // DOM helpers
  function $(id) {
    return document.getElementById(id);
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1000 * 1000) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1000 * 1000)).toFixed(2) + ' MB';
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
    // Replace unsafe characters with underscore, collapse repeats
    var cleaned = base
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9 ._\-()]/g, '_')
      .replace(/\.\.+/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^[_.\s-]+|[_.\s-]+$/g, '');

    if (!cleaned) {
      cleaned = 'document_portal_ready';
    }
    if (cleaned.length > 84) {
      cleaned = cleaned.slice(0, 84).replace(/[_.\s-]+$/, '');
    }
    return cleaned + '_docqly.pdf';
  }

  function isPortalSafeFilename(name) {
    if (!name || name.length > 100) return false;
    if (name.indexOf('..') !== -1) return false;
    return /^[A-Za-z0-9 ._\-()]+$/.test(name);
  }

  // Fast raw-byte search for ASCII needle in Uint8Array (for XFA detection)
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

  function revokeOutputResources() {
    if (state.previewRenderTask) {
      try {
        state.previewRenderTask.cancel();
      } catch (e) {
        // Ignore
      }
      state.previewRenderTask = null;
    }
    if (state.outputBlobUrl) {
      URL.revokeObjectURL(state.outputBlobUrl);
      state.outputBlobUrl = null;
    }
    if (state.previewPdfDoc) {
      try {
        state.previewPdfDoc.destroy();
      } catch (e) {
        // Ignore cleanup errors
      }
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

  function updateCompressButtonState() {
    var btn = $('dq-compress-btn');
    if (!btn) return;
    if (!state.file || state.isProcessing || state.isEncrypted) {
      btn.disabled = true;
      return;
    }
    if (state.isXfa) {
      var confirmBox = $('dq-xfa-confirm-checkbox');
      btn.disabled = !(confirmBox && confirmBox.checked);
      return;
    }
    btn.disabled = false;
  }

  // =========================================================================
  // 6-Point Pre-Flight Compliance Check
  // =========================================================================
  function renderPreflightChecks() {
    var list = $('dq-preflight-list');
    var summaryBadge = $('dq-preflight-badge');
    if (!list || !state.file) return;

    var checks = [];
    var failCount = 0;
    var warnCount = 0;

    // 1. File Size vs Portal Limit
    var sizeBytes = state.file.size;
    if (sizeBytes <= state.targetBytes) {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '1. File Size vs Portal Ceiling (' + state.portalLabel + ')',
        detail: formatBytes(sizeBytes) + ' (' + formatMiB(sizeBytes) + ') is safely under the ' + formatBytes(state.portalHardBytes) + ' ceiling.'
      });
    } else if (sizeBytes <= state.portalHardBytes) {
      warnCount++;
      checks.push({
        status: 'warn',
        label: 'WARN',
        title: '1. File Size Very Close to Portal Ceiling',
        detail: formatBytes(sizeBytes) + ' (' + formatMiB(sizeBytes) + ') is right near the ' + formatBytes(state.portalHardBytes) + ' limit. Compressing to ' + formatBytes(state.targetBytes) + ' prevents binary/decimal rounding rejection.'
      });
    } else {
      failCount++;
      var delta = sizeBytes - state.portalHardBytes;
      checks.push({
        status: 'fail',
        label: 'OVER',
        title: '1. File Size Exceeds Portal Limit',
        detail: formatBytes(sizeBytes) + ' (' + formatMiB(sizeBytes) + ') exceeds the ' + formatBytes(state.portalHardBytes) + ' limit by ' + formatBytes(delta) + '. Target compression: ' + formatBytes(state.targetBytes) + '.'
      });
    }

    // 2. Adobe XFA Dynamic Form Detection (IRCC IMM Protection)
    var xfaAlert = $('dq-xfa-alert');
    if (state.isXfa) {
      failCount++;
      checks.push({
        status: 'fail',
        label: 'XFA',
        title: '2. Adobe XFA Dynamic Form Detected (IMM Protection)',
        detail: 'Official IRCC IMM forms (e.g., IMM5257, IMM1295, IMM5645) use XFA XML and 2D validation barcodes. Compressing or rasterizing removes XFA interactivity. Review the warning above before proceeding.'
      });
      if (xfaAlert) xfaAlert.classList.add('is-visible');
    } else {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '2. Adobe XFA Dynamic Form Check',
        detail: 'No dynamic Adobe XFA form layer detected. Safe to compress and flatten.'
      });
      if (xfaAlert) xfaAlert.classList.remove('is-visible');
    }

    // 3. Encryption / Password Protection Check
    if (state.isEncrypted) {
      failCount++;
      checks.push({
        status: 'fail',
        label: 'LOCKED',
        title: '3. Encryption / Password Protection',
        detail: 'This PDF is encrypted or password-protected. IRCC portals reject encrypted files. Open the file in Chrome/Edge, print to PDF without a password, then re-select it here.'
      });
    } else {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '3. Encryption / Password Protection',
        detail: 'Unencrypted standard PDF — passes IRCC non-encryption requirement.'
      });
    }

    // 4. Interactive Fillable Form Fields & Annotations Check
    if (state.isEncrypted) {
      checks.push({
        status: 'info',
        label: 'SKIP',
        title: '4. Fillable Form Fields & Annotations',
        detail: 'Unable to inspect form fields while the PDF is password-locked.'
      });
    } else if (state.formFieldCount > 0) {
      warnCount++;
      checks.push({
        status: 'warn',
        label: 'WARN',
        title: '4. Fillable Form Fields Detected (' + state.formFieldCount + ' field' + (state.formFieldCount === 1 ? '' : 's') + ')',
        detail: 'Unflattened fillable PDFs can appear blank to portal reviewers. Compression automatically flattens static visual layers cleanly.'
      });
    } else {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '4. Fillable Form Fields & Annotations',
        detail: 'No interactive AcroForm fields detected' + (state.annotationCount > 0 ? ' (' + state.annotationCount + ' annotation(s) will be flattened cleanly).' : '.')
      });
    }

    // 5. Filename Compliance & Sanitizer Check
    if (state.filenameClean) {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '5. Portal-Safe Filename Check',
        detail: 'Filename "' + state.file.name + '" uses clean ASCII characters accepted across government portals.'
      });
    } else {
      warnCount++;
      checks.push({
        status: 'warn',
        label: 'FIX',
        title: '5. Filename Contains Restricted Characters',
        detail: 'Special characters or accents detected. Auto-sanitized download name ready: ' + state.sanitizedFilename
      });
    }

    // 6. Page Count & Mobile RAM Safety Check
    if (state.isEncrypted) {
      checks.push({
        status: 'info',
        label: 'SKIP',
        title: '6. Page Count & Mobile RAM Guard',
        detail: 'Unlock the PDF first to analyze page count.'
      });
    } else if (state.pageCount > 45 || state.file.size > 35 * 1000 * 1000) {
      checks.push({
        status: 'info',
        label: 'SAFE',
        title: '6. Page Count & Mobile RAM Guard (' + state.pageCount + ' pages)',
        detail: 'Large document detected. Mobile-Safe Sampling Compression will calibrate quality on 4 sample pages first and flush canvas RAM after every page (~15–35s).'
      });
    } else {
      checks.push({
        status: 'pass',
        label: 'PASS',
        title: '6. Page Count & Mobile RAM Guard (' + state.pageCount + ' page' + (state.pageCount === 1 ? '' : 's') + ')',
        detail: 'Mobile-Safe Sampling engine ready with automatic per-page memory cleanup.'
      });
    }

    // Render list safely without innerHTML XSS risks on filenames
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
        summaryBadge.textContent = failCount + ' Action Needed';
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
    // Validate PDF magic header %PDF-
    var headerStr = '';
    for (var i = 0; i < Math.min(bytes.length, 1024); i++) {
      headerStr += String.fromCharCode(bytes[i]);
    }
    if (headerStr.indexOf('%PDF-') === -1) {
      showError('The selected file does not appear to be a valid PDF document.');
      return;
    }

    state.file = file;
    state.inputBytes = bytes;
    state.pageCount = 0;
    state.isEncrypted = false;
    state.isXfa = false;
    state.formFieldCount = 0;
    state.annotationCount = 0;
    state.filenameClean = isPortalSafeFilename(file.name);
    state.sanitizedFilename = sanitizeFilename(file.name);

    // Reset XFA checkbox
    var xfaCheckbox = $('dq-xfa-confirm-checkbox');
    if (xfaCheckbox) xfaCheckbox.checked = false;

    // Raw XFA heuristic check (catches XFA even in malformed/stubbed IRCC IMM forms)
    var rawHasXfa = bytesContainAscii(bytes, '/XFA') ||
      (bytesContainAscii(bytes, 'xmlns:xfa') && bytesContainAscii(bytes, 'Please wait...'));

    try {
      var pdfDoc = await window.PDFLib.PDFDocument.load(bytes, {
        ignoreEncryption: false,
        updateMetadata: false
      });

      state.pageCount = pdfDoc.getPageCount();

      // Check AcroForm dictionary for XFA entry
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
      } catch (e) {
        // Fallback to raw XFA detection
      }

      if (rawHasXfa) {
        state.isXfa = true;
      }

      // Inspect fillable form fields
      try {
        var form = pdfDoc.getForm();
        state.formFieldCount = form.getFields().length;
      } catch (e) {
        state.formFieldCount = 0;
      }

      // Count page annotations lightly
      try {
        var pages = pdfDoc.getPages();
        var annots = 0;
        for (var p = 0; p < Math.min(pages.length, 30); p++) {
          var aRef = pages[p].node.get(window.PDFLib.PDFName.of('Annots'));
          if (aRef) {
            var aObj = pdfDoc.context.lookup(aRef);
            if (aObj && typeof aObj.size === 'function') {
              annots += aObj.size();
            }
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
        // Fallback page count via pdf.js if pdf-lib struggled with minor syntax quirk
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

    // Update UI
    $('dq-file-name').textContent = file.name;
    $('dq-file-stats').textContent =
      formatBytes(file.size) + ' (' + formatMiB(file.size) + ')' +
      (state.pageCount ? ' • ' + state.pageCount + ' page' + (state.pageCount === 1 ? '' : 's') : '');

    $('dq-workspace').classList.add('is-visible');
    renderPreflightChecks();
  }

  // =========================================================================
  // Canvas Rendering & Grayscale Helper (with strict mobile RAM cleanup)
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

  async function renderPdfPageToCanvas(pdfJsDoc, pageNum, scale, grayscale) {
    var page = await pdfJsDoc.getPage(pageNum);
    var baseVp = page.getViewport({ scale: 1.0 });
    var origWidthPt = baseVp.width;
    var origHeightPt = baseVp.height;

    // Enforce max pixel side to prevent mobile Safari/Chrome canvas OOM crashes
    var maxDim = Math.max(origWidthPt * scale, origHeightPt * scale);
    var safeScale = scale;
    if (maxDim > MAX_CANVAS_SIDE) {
      safeScale = (MAX_CANVAS_SIDE / Math.max(origWidthPt, origHeightPt));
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

    if (typeof page.cleanup === 'function') {
      page.cleanup();
    }

    return {
      canvas: canvas,
      origWidthPt: origWidthPt,
      origHeightPt: origHeightPt
    };
  }

  function disposeCanvas(canvas) {
    if (!canvas) return;
    canvas.width = 0;
    canvas.height = 0;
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

  // =========================================================================
  // Mobile-Safe Sampling Compression + Binary-Search Calibration
  // =========================================================================
  async function calibrateWithSampling(pdfJsDoc, pageCount, targetBytes, grayscale) {
    var samplePages = pickSamplePages(pageCount);
    // Keep 7% headroom for PDF cross-reference/structure & variance across unsampled pages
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
        'Calibrating compression via smart sampling...',
        'Testing ' + samplePages.length + ' sample page' + (samplePages.length > 1 ? 's' : '') + ' at ~' + approxDpi + ' DPI (mobile-safe mode)'
      );

      // Render sample pages ONCE at this scale
      var renderedSamples = [];
      try {
        for (var s = 0; s < samplePages.length; s++) {
          if (state.cancelRequested) throw new Error('CANCELLED');
          var r = await renderPdfPageToCanvas(pdfJsDoc, samplePages[s], scale, grayscale);
          renderedSamples.push(r);
          await yieldToUi();
        }

        // First test floor quality at this scale
        var floorSum = 0;
        for (var a = 0; a < renderedSamples.length; a++) {
          var jBytes = await canvasToJpegBytes(renderedSamples[a].canvas, minQ);
          floorSum += jBytes.length;
        }

        var estAtFloor = estimateTotalBytes(floorSum);
        if (estAtFloor > calibrationBudget && t < scaleTiers.length - 1) {
          // Even minimum quality at this DPI is too heavy; drop DPI cleanly
          continue;
        }

        // This DPI fits! Run 5-step binary search on JPEG quality for maximum crispness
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
          var estMid = estimateTotalBytes(sumBytes);
          if (estMid <= calibrationBudget) {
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

    return {
      scale: chosenScale,
      quality: chosenQuality
    };
  }

  async function buildCompressedPdfPass(pdfJsDoc, pageCount, scale, quality, grayscale, stripMetadata, progressBase, progressSpan) {
    var outDoc = await window.PDFLib.PDFDocument.create();
    var approxDpi = Math.round(scale * 72);
    var qualityPct = Math.round(quality * 100);

    for (var p = 1; p <= pageCount; p++) {
      if (state.cancelRequested) throw new Error('CANCELLED');

      var pct = progressBase + ((p - 1) / pageCount) * progressSpan;
      updateProgress(
        pct,
        'Compressing page ' + p + ' of ' + pageCount + '...',
        '~' + approxDpi + ' DPI @ ' + qualityPct + '% JPEG quality' + (grayscale ? ' • Grayscale' : ' • Color')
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
      outDoc.setProducer('Docqly Client-Side PDF Optimizer');
      outDoc.setCreator('');
    }

    return await outDoc.save({ useObjectStreams: true });
  }

  async function runCompression() {
    if (!state.file || !state.inputBytes || state.isProcessing || state.isEncrypted) return;

    state.isProcessing = true;
    state.cancelRequested = false;
    showError('');
    $('dq-result-panel').classList.remove('is-visible');
    $('dq-compress-btn').disabled = true;
    $('dq-cancel-btn').style.display = 'inline-flex';

    var grayscale = $('dq-opt-grayscale').checked;
    var stripMetadata = $('dq-opt-metadata').checked;
    var useSanitizedName = $('dq-opt-sanitize').checked;

    var pdfJsDoc = null;
    try {
      configurePdfJsWorker();
      updateProgress(3, 'Loading PDF in browser memory...', 'Zero files uploaded — processing locally');

      var loadingTask = window.pdfjsLib.getDocument({ data: state.inputBytes.slice(0) });
      pdfJsDoc = await loadingTask.promise;
      var pageCount = pdfJsDoc.numPages;

      // Step 1: Sampling Calibration
      var params = await calibrateWithSampling(pdfJsDoc, pageCount, state.targetBytes, grayscale);

      // Step 2: Full Document Pass
      var outputBytes = await buildCompressedPdfPass(
        pdfJsDoc,
        pageCount,
        params.scale,
        params.quality,
        grayscale,
        stripMetadata,
        28,
        62
      );

      // Step 3: Corrective micro-pass if unsampled pages were denser than samples
      var attempts = 0;
      var currentScale = params.scale;
      var currentQuality = params.quality;
      while (outputBytes.length > state.targetBytes && attempts < 2) {
        if (state.cancelRequested) throw new Error('CANCELLED');
        attempts++;
        var ratio = (state.targetBytes * 0.90) / outputBytes.length;
        if (currentQuality > 0.36) {
          currentQuality = Math.max(0.30, Math.round(currentQuality * Math.min(0.82, ratio) * 100) / 100);
        }
        if (ratio < 0.78 || currentQuality <= 0.36) {
          currentScale = Math.max(0.58, Math.round(currentScale * Math.sqrt(Math.min(0.85, ratio)) * 100) / 100);
        }
        updateProgress(91, 'Fine-tuning to guarantee target size...', 'Running precision adjustment pass #' + attempts);
        outputBytes = await buildCompressedPdfPass(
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

      // Step 4: Mandatory Never-Bigger-File Guard
      var guardTriggered = false;
      var finalBytes = outputBytes;
      var needsStructuralTransform = grayscale || state.formFieldCount > 0;

      if (outputBytes.length >= state.inputBytes.length) {
        if (!needsStructuralTransform || state.inputBytes.length <= state.targetBytes) {
          guardTriggered = true;
          finalBytes = state.inputBytes;
        } else if (outputBytes.length > state.targetBytes) {
          // Even when flattening was requested, never return a bigger file if still over target
          guardTriggered = true;
          finalBytes = state.inputBytes;
        }
      }

      updateProgress(100, 'Done! Preparing 2x Zoom legibility preview...', 'Verifying output PDF locally');

      revokeOutputResources();
      state.outputBytes = finalBytes;
      var blob = new Blob([finalBytes], { type: 'application/pdf' });
      state.outputBlobUrl = URL.createObjectURL(blob);

      var finalFilename = useSanitizedName ? state.sanitizedFilename : state.file.name;

      renderResults({
        originalSize: state.inputBytes.length,
        outputSize: finalBytes.length,
        guardTriggered: guardTriggered,
        filename: finalFilename,
        dpi: Math.round(currentScale * 72),
        qualityPct: Math.round(currentQuality * 100),
        grayscale: grayscale,
        metadataStripped: stripMetadata && !guardTriggered,
        meetsPortalLimit: finalBytes.length <= state.portalHardBytes
      });

      await initLegibilityPreview(finalBytes);
      hideProgress();
    } catch (err) {
      hideProgress();
      if (err && err.message === 'CANCELLED') {
        showError('Compression was cancelled. Your file remains untouched.');
      } else {
        showError('Compression encountered an error: ' + (err && err.message ? err.message : 'Unexpected browser error.'));
      }
    } finally {
      if (pdfJsDoc) {
        try {
          pdfJsDoc.destroy();
        } catch (e) {
          // Ignore
        }
      }
      state.isProcessing = false;
      $('dq-cancel-btn').style.display = 'none';
      updateCompressButtonState();
    }
  }

  // =========================================================================
  // Results Summary & 2x Zoom Actual-Output Legibility Preview
  // =========================================================================
  function renderResults(info) {
    var panel = $('dq-result-panel');
    var banner = $('dq-result-banner');
    var titleEl = $('dq-result-title');
    var msgEl = $('dq-result-msg');

    var savedPct = info.originalSize > 0
      ? Math.max(0, ((info.originalSize - info.outputSize) / info.originalSize) * 100)
      : 0;

    if (info.guardTriggered) {
      banner.className = 'dq-result-banner is-guard';
      titleEl.textContent = 'Never-Bigger-File Guard Activated';
      if (info.meetsPortalLimit) {
        msgEl.textContent = 'Your original PDF (' + formatBytes(info.originalSize) + ') is already smaller than rasterized compression and meets the ' + formatBytes(state.portalHardBytes) + ' limit. Returning your original crisp file untouched.';
      } else {
        msgEl.textContent = 'Re-compressing this PDF did not reduce its size further. Returning your original file untouched — try enabling Grayscale Scan Mode or splitting pages into separate documents.';
      }
    } else if (info.meetsPortalLimit) {
      banner.className = 'dq-result-banner';
      titleEl.textContent = 'Portal-Ready PDF Created — Safely Under ' + formatBytes(state.portalHardBytes);
      msgEl.textContent = 'Reduced from ' + formatBytes(info.originalSize) + ' to ' + formatBytes(info.outputSize) + ' (-' + savedPct.toFixed(1) + '%). Inspect the 2x Zoom preview below to confirm dates, passport numbers, and signatures are sharp.';
    } else {
      banner.className = 'dq-result-banner is-guard';
      titleEl.textContent = 'Compressed as Small as Legibly Possible (' + formatBytes(info.outputSize) + ')';
      msgEl.textContent = 'This document has many dense pages to fit under ' + formatBytes(state.portalHardBytes) + ' while staying readable. Try enabling Grayscale Scan Mode or removing blank passport pages.';
    }

    $('dq-stat-original').textContent = formatBytes(info.originalSize);
    $('dq-stat-output').textContent = formatBytes(info.outputSize) + ' (' + formatMiB(info.outputSize) + ')';
    $('dq-stat-saved').textContent = info.guardTriggered ? '0% (Original Kept)' : '-' + savedPct.toFixed(1) + '%';
    $('dq-stat-portal').textContent = info.meetsPortalLimit ? 'PASS (Under Limit)' : 'Above Limit';

    $('dq-output-filename').textContent = info.filename;
    var dlLink = $('dq-download-btn');
    dlLink.href = state.outputBlobUrl;
    dlLink.download = info.filename;

    panel.classList.add('is-visible');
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
      try {
        state.previewRenderTask.cancel();
      } catch (e) {
        // Ignore
      }
      state.previewRenderTask = null;
    }

    var canvas = $('dq-preview-canvas');
    canvas.setAttribute('data-preview-ready', 'false');

    try {
      var page = await activeDoc.getPage(state.previewPageNum);
      if (state.previewPdfDoc !== activeDoc) return;

      var baseVp = page.getViewport({ scale: 1.0 });
      // Render internal canvas pixels at crisp 2x backing so 2x Zoom is truly sharp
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
      var availWidth = Math.max(260, Math.min(540, viewportBox.clientWidth - 36));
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
    var buttons = document.querySelectorAll('.dq-preset-btn');
    buttons.forEach(function (b) {
      var active = b.getAttribute('data-preset') === presetId;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    var customWrap = $('dq-custom-target');
    if (presetId === 'ircc-4mb') {
      state.portalLabel = 'IRCC Secure / PR / Citizenship (4 MB Limit)';
      state.portalHardBytes = 4 * 1000 * 1000;
      state.targetBytes = Math.round(3.85 * 1000 * 1000);
      customWrap.classList.remove('is-visible');
    } else if (presetId === 'ircc-2mb') {
      state.portalLabel = 'IRCC Web Form / Strict (2 MB Limit)';
      state.portalHardBytes = 2 * 1000 * 1000;
      state.targetBytes = Math.round(1.90 * 1000 * 1000);
      customWrap.classList.remove('is-visible');
    } else if (presetId === 'ircc-5mb') {
      state.portalLabel = 'IRCC Portal New (5 MB Limit)';
      state.portalHardBytes = 5 * 1000 * 1000;
      state.targetBytes = Math.round(4.80 * 1000 * 1000);
      customWrap.classList.remove('is-visible');
    } else {
      customWrap.classList.add('is-visible');
      updateCustomTargetFromInput();
      return;
    }

    if (state.file) {
      renderPreflightChecks();
    }
  }

  function updateCustomTargetFromInput() {
    var val = parseFloat($('dq-custom-value').value);
    var unit = $('dq-custom-unit').value;
    if (isNaN(val) || val <= 0) {
      val = 3.5;
    }
    var bytes = unit === 'KB' ? Math.round(val * 1000) : Math.round(val * 1000 * 1000);
    // Floor at 100 KB so output stays readable
    bytes = Math.max(100 * 1000, bytes);
    state.portalHardBytes = bytes;
    state.targetBytes = Math.round(bytes * 0.96);
    state.portalLabel = 'Custom Target (' + val + ' ' + unit + ')';
    if (state.file) {
      renderPreflightChecks();
    }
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
  }

  function init() {
    var dropzone = $('dq-dropzone');
    var fileInput = $('dq-file-input');
    var selectBtn = $('dq-select-file-btn');

    if (!dropzone || !fileInput) return;

    // Presets
    document.querySelectorAll('.dq-preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyPreset(btn.getAttribute('data-preset'));
      });
    });

    $('dq-custom-value').addEventListener('input', updateCustomTargetFromInput);
    $('dq-custom-unit').addEventListener('change', updateCustomTargetFromInput);

    // Dropzone click & keyboard
    if (selectBtn) {
      selectBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        fileInput.click();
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

    // Drag and drop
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
      if (files && files[0]) {
        inspectFile(files[0]);
      }
    });

    // XFA safety confirmation checkbox
    var xfaCheck = $('dq-xfa-confirm-checkbox');
    if (xfaCheck) {
      xfaCheck.addEventListener('change', updateCompressButtonState);
    }

    // Actions
    $('dq-compress-btn').addEventListener('click', runCompression);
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
