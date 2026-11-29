/* ==========================================================================
   Docqly.com — Client-Side Multi-PDF & Image Merge + Calibrated Compression (v6.0)
   100% On-Device Processing • Zero Server Upload • Mobile-Safe Memory Cleanup
   ========================================================================== */
(function () {
  'use strict';

  var PDFLIB_URL = 'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js';
  var PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var MAX_CANVAS_SIDE = 2200;

  var PRESET_DEFS = {
    'merge-ircc-4mb': { label: 'Safe under 4 MB', portalHardBytes: 4000000, targetBytes: 3850000, forceRebuild: false },
    'merge-nvc-2mb': { label: 'Safe under 2 MB', portalHardBytes: 2000000, targetBytes: 1900000, forceRebuild: true },
    'merge-uscis-6mb': { label: 'Safe under 6 MB', portalHardBytes: 6000000, targetBytes: 5750000, forceRebuild: false },
    'merge-ircc-5mb': { label: 'Safe under 5 MB', portalHardBytes: 5000000, targetBytes: 4800000, forceRebuild: false }
  };

  var libsPromise = null;
  var nextId = 1;

  var state = {
    items: [], // { id, kind:'pdf'|'img', name, size, bytes, pageCount, isEncrypted, isXfa, formFieldCount, imgWidth, imgHeight }
    presetId: 'merge-ircc-4mb',
    preset: PRESET_DEFS['merge-ircc-4mb'],
    outputBytes: null,
    outputBlobUrl: null,
    outputFilename: 'Merged_Portal_Packet_docqly.pdf',
    previewPdfDoc: null,
    previewRenderTask: null,
    previewPageNum: 1,
    previewZoom2x: false,
    previewBaseCssWidth: 320,
    isProcessing: false,
    cancelRequested: false,
    dragSrcIndex: -1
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
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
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
        reject(new Error('Could not load PDF tools. Please check your internet connection once.'));
      };
      document.head.appendChild(s);
    });
  }

  function ensurePdfLibsLoaded() {
    if (window.PDFLib && window.pdfjsLib) {
      if (window.pdfjsLib.GlobalWorkerOptions) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
      }
      return Promise.resolve();
    }
    if (!libsPromise) {
      libsPromise = Promise.all([
        window.PDFLib ? Promise.resolve() : loadExternalScript(PDFLIB_URL),
        window.pdfjsLib ? Promise.resolve() : loadExternalScript(PDFJS_URL)
      ]).then(function () {
        if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
        }
      }).catch(function (err) {
        libsPromise = null;
        throw err;
      });
    }
    return libsPromise;
  }

  function sanitizeFilename(rawName) {
    var base = (rawName || 'Merged_Portal_Packet').replace(/\.pdf$/i, '');
    var cleaned = base
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9 ._\-()]/g, '_')
      .replace(/\.\.+/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^[_.\s-]+|[_.\s-]+$/g, '');
    if (!cleaned) cleaned = 'Merged_Portal_Packet';
    if (cleaned.length > 80) cleaned = cleaned.slice(0, 80).replace(/[_.\s-]+$/, '');
    return cleaned + '.pdf';
  }

  function isPortalSafeFilename(name) {
    if (!name || name.length > 100 || name.indexOf('..') !== -1) return false;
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
        if (bytes[i + j] !== needle.charCodeAt(j)) { match = false; break; }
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

  function revokeOutput() {
    if (state.previewRenderTask) {
      try { state.previewRenderTask.cancel(); } catch (e) {}
      state.previewRenderTask = null;
    }
    if (state.outputBlobUrl) {
      URL.revokeObjectURL(state.outputBlobUrl);
      state.outputBlobUrl = null;
    }
    if (state.previewPdfDoc) {
      try { state.previewPdfDoc.destroy(); } catch (e) {}
      state.previewPdfDoc = null;
    }
    state.outputBytes = null;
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
    if (fill) fill.style.width = clamped + '%';
    if (pct) pct.textContent = clamped + '%';
    if (txt && label) txt.textContent = stepTag + label;
  }

  function hideProgress() {
    var box = $('dq-progress-box');
    if (box) box.classList.remove('is-visible');
  }

  function getTotals() {
    var totalBytes = 0;
    var totalPages = 0;
    var anyEncrypted = false;
    var anyXfa = false;
    var totalFormFields = 0;
    state.items.forEach(function (it) {
      totalBytes += it.size;
      totalPages += it.pageCount;
      if (it.isEncrypted) anyEncrypted = true;
      if (it.isXfa) anyXfa = true;
      totalFormFields += it.formFieldCount || 0;
    });
    return {
      count: state.items.length,
      totalBytes: totalBytes,
      totalPages: totalPages,
      anyEncrypted: anyEncrypted,
      anyXfa: anyXfa,
      totalFormFields: totalFormFields
    };
  }

  function syncStickyBar() {
    var bar = $('dq-sticky-bar');
    if (!bar) return;
    var statusEl = $('dq-sticky-status');
    var sizeEl = $('dq-sticky-size');
    var actionBtn = $('dq-sticky-action-btn');
    var dlLink = $('dq-sticky-download-btn');
    var totals = getTotals();

    if (totals.count === 0) {
      bar.classList.remove('is-visible');
      document.body.classList.remove('dq-has-sticky-bar');
      return;
    }

    bar.classList.add('is-visible');
    document.body.classList.add('dq-has-sticky-bar');

    if (state.outputBlobUrl && state.outputBytes) {
      statusEl.textContent = 'Ready to save';
      sizeEl.textContent = formatBytesExact(state.outputBytes.length);
      actionBtn.style.display = 'none';
      dlLink.style.display = 'inline-flex';
      dlLink.href = state.outputBlobUrl;
      dlLink.download = state.outputFilename;
    } else {
      dlLink.style.display = 'none';
      actionBtn.style.display = 'inline-flex';
      actionBtn.textContent = 'Merge & Compress';
      statusEl.textContent = state.isProcessing ? 'Working on your device...' : state.preset.label;
      sizeEl.textContent = totals.count + ' file' + (totals.count === 1 ? '' : 's') + ' • ' + totals.totalPages + 'p';
      var mainBtn = $('dq-compress-btn');
      actionBtn.disabled = mainBtn ? mainBtn.disabled : true;
    }
  }

  function updatePrimaryButtonState() {
    var btn = $('dq-compress-btn');
    if (!btn) return;
    var totals = getTotals();
    btn.textContent = state.isProcessing ? 'Merging & Optimizing...' : 'Merge & Compress PDF';

    if (totals.count === 0 || state.isProcessing || totals.anyEncrypted) {
      btn.disabled = true;
      syncStickyBar();
      return;
    }
    if (totals.anyXfa) {
      var confirmBox = $('dq-xfa-confirm-checkbox');
      btn.disabled = !(confirmBox && confirmBox.checked);
      syncStickyBar();
      return;
    }
    btn.disabled = false;
    syncStickyBar();
  }

  function renderQueue() {
    var workspace = $('dq-workspace');
    var listEl = $('dq-merge-list');
    var summaryEl = $('dq-merge-summary');
    if (!workspace || !listEl) return;

    var totals = getTotals();
    if (totals.count === 0) {
      workspace.classList.remove('is-visible');
      syncStickyBar();
      return;
    }
    workspace.classList.add('is-visible');

    if (summaryEl) {
      summaryEl.textContent = totals.count + ' file' + (totals.count === 1 ? '' : 's') + ' (' + totals.totalPages + ' page' + (totals.totalPages === 1 ? '' : 's') + ') • ' + formatBytes(totals.totalBytes) + ' → ' + state.preset.label;
    }

    listEl.textContent = '';
    state.items.forEach(function (item, idx) {
      var li = document.createElement('li');
      li.className = 'dq-merge-item';
      li.setAttribute('draggable', 'true');
      li.setAttribute('data-index', String(idx));

      li.addEventListener('dragstart', function (e) {
        state.dragSrcIndex = idx;
        li.classList.add('is-dragging');
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
      });
      li.addEventListener('dragend', function () {
        li.classList.remove('is-dragging');
        state.dragSrcIndex = -1;
      });
      li.addEventListener('dragover', function (e) {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      });
      li.addEventListener('drop', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (state.dragSrcIndex >= 0 && state.dragSrcIndex !== idx) {
          var moved = state.items.splice(state.dragSrcIndex, 1)[0];
          state.items.splice(idx, 0, moved);
          state.dragSrcIndex = -1;
          revokeOutput();
          if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
          renderQueue();
        }
      });

      var orderSpan = document.createElement('span');
      orderSpan.className = 'dq-merge-order dq-tabular';
      orderSpan.textContent = String(idx + 1);

      var typeSpan = document.createElement('span');
      typeSpan.className = 'dq-merge-type' + (item.kind === 'img' ? ' is-img' : '');
      typeSpan.textContent = item.kind === 'img' ? 'IMG' : 'PDF';

      var infoDiv = document.createElement('div');
      infoDiv.className = 'dq-merge-info';
      var nameDiv = document.createElement('div');
      nameDiv.className = 'dq-merge-name';
      nameDiv.textContent = item.name;
      var metaDiv = document.createElement('div');
      metaDiv.className = 'dq-merge-meta dq-tabular';
      var statusNote = item.isEncrypted ? ' • Password Locked' : (item.isXfa ? ' • Official IRCC XFA' : '');
      metaDiv.textContent = formatBytes(item.size) + ' • ' + item.pageCount + ' page' + (item.pageCount === 1 ? '' : 's') + statusNote;
      infoDiv.appendChild(nameDiv);
      infoDiv.appendChild(metaDiv);

      var actionsDiv = document.createElement('div');
      actionsDiv.className = 'dq-merge-actions';

      var upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'dq-merge-btn';
      upBtn.setAttribute('aria-label', 'Move ' + item.name + ' up');
      upBtn.textContent = '↑';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', function () {
        if (idx === 0) return;
        var tmp = state.items[idx - 1];
        state.items[idx - 1] = state.items[idx];
        state.items[idx] = tmp;
        revokeOutput();
        if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
        renderQueue();
      });

      var downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'dq-merge-btn';
      downBtn.setAttribute('aria-label', 'Move ' + item.name + ' down');
      downBtn.textContent = '↓';
      downBtn.disabled = idx === state.items.length - 1;
      downBtn.addEventListener('click', function () {
        if (idx >= state.items.length - 1) return;
        var tmp = state.items[idx + 1];
        state.items[idx + 1] = state.items[idx];
        state.items[idx] = tmp;
        revokeOutput();
        if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
        renderQueue();
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'dq-merge-btn dq-merge-btn-del';
      delBtn.setAttribute('aria-label', 'Remove ' + item.name);
      delBtn.textContent = '×';
      delBtn.addEventListener('click', function () {
        state.items.splice(idx, 1);
        revokeOutput();
        if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
        renderQueue();
      });

      actionsDiv.appendChild(upBtn);
      actionsDiv.appendChild(downBtn);
      actionsDiv.appendChild(delBtn);

      li.appendChild(orderSpan);
      li.appendChild(typeSpan);
      li.appendChild(infoDiv);
      li.appendChild(actionsDiv);
      listEl.appendChild(li);
    });

    // Critical Alerts & Ready Pill
    var xfaAlert = $('dq-xfa-alert');
    var lockAlert = $('dq-lock-alert');
    var readyLine = $('dq-ready-status');
    if (xfaAlert) xfaAlert.classList.toggle('is-visible', totals.anyXfa);
    if (lockAlert) lockAlert.classList.toggle('is-visible', totals.anyEncrypted);
    if (readyLine) {
      if (totals.anyEncrypted || totals.anyXfa) {
        readyLine.style.display = 'none';
      } else {
        readyLine.style.display = 'inline-flex';
        readyLine.textContent = totals.totalFormFields > 0
          ? '✓ Ready to merge & lock editable fields'
          : '✓ Ready to merge & optimize under limit';
      }
    }

    // Advanced Settings Preflight List
    var pfList = $('dq-preflight-list');
    if (pfList) {
      var checks = [];
      checks.push(totals.totalBytes <= state.preset.targetBytes
        ? { status: 'pass', label: 'OK', title: 'Combined Size', detail: formatBytesExact(totals.totalBytes) + ' is already under ' + formatBytes(state.preset.portalHardBytes) + '.' }
        : { status: 'warn', label: 'SHRINK', title: 'Combined Size', detail: formatBytesExact(totals.totalBytes) + ' exceeds ' + formatBytes(state.preset.portalHardBytes) + ' — will compress automatically.' });
      checks.push(totals.anyEncrypted
        ? { status: 'fail', label: 'LOCKED', title: 'Password Check', detail: 'Remove the password-locked PDF before merging.' }
        : { status: 'pass', label: 'OK', title: 'Password Check', detail: 'All files are unlocked.' });
      checks.push(totals.anyXfa
        ? { status: 'fail', label: 'XFA', title: 'XFA / Dynamic Form Check', detail: 'Dynamic XFA barcode form detected. See warning above.' }
        : { status: 'pass', label: 'OK', title: 'XFA / Dynamic Form Check', detail: 'No locked XFA barcode forms found.' });
      checks.push(totals.totalFormFields > 0
        ? { status: 'warn', label: 'LOCK', title: 'Fillable Fields', detail: totals.totalFormFields + ' editable field(s) will be locked into clean pages.' }
        : { status: 'pass', label: 'OK', title: 'Fillable Fields', detail: 'No editable form fields found.' });
      checks.push({ status: 'pass', label: 'OK', title: 'Page Count & Order', detail: totals.totalPages + ' total page(s) in exact queue order.' });

      pfList.textContent = '';
      checks.forEach(function (chk) {
        var row = document.createElement('li');
        row.className = 'dq-check-item';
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
        row.appendChild(pill);
        row.appendChild(body);
        pfList.appendChild(row);
      });
    }

    var localEl = $('dq-proof-bytes-local');
    if (localEl) localEl.textContent = formatBytesExact(totals.totalBytes) + ' on your device';
    updatePrimaryButtonState();
  }

  function readImageDimensions(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth || 800;
        var h = img.naturalHeight || 1000;
        URL.revokeObjectURL(url);
        resolve({ width: w, height: h });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read image file.'));
      };
      img.src = url;
    });
  }

  async function addFiles(fileList) {
    if (!fileList || !fileList.length) return;
    showError('');
    revokeOutput();
    if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');

    try {
      await ensurePdfLibsLoaded();
    } catch (libErr) {
      showError(libErr.message);
      return;
    }

    var addedCount = 0;
    for (var i = 0; i < fileList.length; i++) {
      var file = fileList[i];
      var name = file.name || ('file_' + (i + 1));
      var lower = name.toLowerCase();
      var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(lower);
      var isImg = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type) || /\.(jpe?g|png|webp)$/i.test(lower);

      if (!isPdf && !isImg) {
        showError('Skipped "' + name + '". Only PDF, JPG, PNG, and WEBP files are supported.');
        continue;
      }

      var buf;
      try {
        buf = await file.arrayBuffer();
      } catch (e) {
        showError('Could not read "' + name + '".');
        continue;
      }
      var bytes = new Uint8Array(buf);

      if (isImg) {
        try {
          var dims = await readImageDimensions(new Blob([bytes], { type: file.type || 'image/jpeg' }));
          state.items.push({
            id: nextId++,
            kind: 'img',
            mime: file.type || (lower.endsWith('.png') ? 'image/png' : (lower.endsWith('.webp') ? 'image/webp' : 'image/jpeg')),
            name: name,
            size: bytes.length,
            bytes: bytes,
            pageCount: 1,
            isEncrypted: false,
            isXfa: false,
            formFieldCount: 0,
            imgWidth: dims.width,
            imgHeight: dims.height
          });
          addedCount++;
        } catch (imgErr) {
          showError('Could not read image "' + name + '".');
        }
      } else {
        var hdr = '';
        for (var k = 0; k < Math.min(bytes.length, 1024); k++) hdr += String.fromCharCode(bytes[k]);
        if (hdr.indexOf('%PDF-') === -1) {
          showError('Skipped "' + name + '" — not a valid PDF document.');
          continue;
        }
        var rawHasXfa = bytesContainAscii(bytes, '/XFA') ||
          (bytesContainAscii(bytes, 'xmlns:xfa') && bytesContainAscii(bytes, 'Please wait...'));
        var pCount = 0;
        var enc = false;
        var xfa = rawHasXfa;
        var fields = 0;

        try {
          var doc = await window.PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false, updateMetadata: false });
          pCount = doc.getPageCount();
          try {
            var acroRef = doc.catalog.get(window.PDFLib.PDFName.of('AcroForm'));
            if (acroRef) {
              var acroDict = doc.context.lookup(acroRef);
              if (acroDict && typeof acroDict.has === 'function' && acroDict.has(window.PDFLib.PDFName.of('XFA'))) {
                xfa = true;
              }
            }
          } catch (e) {}
          try { fields = doc.getForm().getFields().length; } catch (e) {}
        } catch (err) {
          var msg = String(err && err.message ? err.message : err).toLowerCase();
          if (msg.indexOf('encrypt') !== -1 || msg.indexOf('password') !== -1) {
            enc = true;
          } else {
            try {
              var jsDoc = await window.pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
              pCount = jsDoc.numPages;
              jsDoc.destroy();
            } catch (e2) {
              if (String(e2 && e2.message ? e2.message : e2).toLowerCase().indexOf('password') !== -1) {
                enc = true;
              } else {
                showError('Could not open "' + name + '". It may be damaged.');
                continue;
              }
            }
          }
        }

        state.items.push({
          id: nextId++,
          kind: 'pdf',
          name: name,
          size: bytes.length,
          bytes: bytes,
          pageCount: pCount,
          isEncrypted: enc,
          isXfa: xfa,
          formFieldCount: fields
        });
        addedCount++;
      }
    }

    if (addedCount > 0) renderQueue();
  }

  // =========================================================================
  // 2-File Demo Packet Generator (100% On-Device)
  // =========================================================================
  function createDemoCanvasBlob(title, subtitle, lines, w, h, mime) {
    return new Promise(function (resolve, reject) {
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);

      var pad = Math.round(w * 0.08);
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(pad, pad, w - pad * 2, Math.round(h * 0.09));
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold ' + Math.round(w * 0.036) + 'px sans-serif';
      ctx.fillText(title, pad + 18, pad + Math.round(h * 0.056));

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold ' + Math.round(w * 0.025) + 'px sans-serif';
      ctx.fillText(subtitle, pad, pad + Math.round(h * 0.145));

      ctx.fillStyle = '#334155';
      ctx.font = Math.round(w * 0.022) + 'px monospace';
      var y = pad + Math.round(h * 0.21);
      lines.forEach(function (line) {
        ctx.fillText(line, pad, y);
        y += Math.round(h * 0.05);
      });

      ctx.strokeStyle = '#047857';
      ctx.lineWidth = 3;
      ctx.strokeRect(pad, y + 18, w - pad * 2, Math.round(h * 0.15));
      ctx.fillStyle = '#047857';
      ctx.font = 'bold ' + Math.round(w * 0.024) + 'px sans-serif';
      ctx.fillText('DEMO SCAN — READY FOR PORTAL MERGE', pad + 18, y + 58);

      ctx.fillStyle = '#64748B';
      ctx.font = Math.round(w * 0.019) + 'px sans-serif';
      ctx.fillText('Generated locally on your device • docqly.com', pad, h - pad);

      canvas.toBlob(function (blob) {
        disposeCanvas(canvas);
        if (!blob) { reject(new Error('Demo creation failed')); return; }
        resolve(blob);
      }, mime, 0.90);
    });
  }

  async function loadDemoPacket() {
    var btn = $('dq-sample-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'Creating Demo Files...'; }
    showError('');

    try {
      await ensurePdfLibsLoaded();
      state.items = [];
      revokeOutput();

      var jpgBlob = await createDemoCanvasBlob(
        'DEMO PASSPORT & VISA STAMP',
        'SAMPLE JPG SCAN — PAGE 1 OF PACKET',
        [
          'TYPE     : Passport Biographic & Entry Stamp',
          'PASSPORT : P04928174 (Color Scan Kept Crisp)',
          'ENTRY    : 14 MAR 2025 • TORONTO PEARSON',
          'TIP      : Try moving this file down with ↓'
        ],
        820, 1060, 'image/jpeg'
      );
      var jpgFile = new File([jpgBlob], 'Passport_Biographic_Scan.jpg', { type: 'image/jpeg' });

      var pdfDoc = await window.PDFLib.PDFDocument.create();
      for (var p = 0; p < 2; p++) {
        var pngBlob = await createDemoCanvasBlob(
          'DEMO BANK STATEMENT (PAGE ' + (p + 1) + ')',
          'PROOF OF FUNDS — 6-MONTH SUMMARY',
          [
            'ACCOUNT  : ****4821 (Checking & Savings)',
            'PERIOD   : SEP 2026 – NOV 2026',
            'BALANCE  : $24,850.00 CAD (Verified)',
            'PAGE     : ' + (p + 1) + ' of 2 • Local PDF Demo'
          ],
          612, 792, 'image/png'
        );
        var pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
        var emb = await pdfDoc.embedPng(pngBytes);
        var pg = pdfDoc.addPage([612, 792]);
        pg.drawImage(emb, { x: 0, y: 0, width: 612, height: 792 });
      }
      var pdfBytes = await pdfDoc.save();
      var pdfFile = new File([pdfBytes], 'Bank_Statement_2026.pdf', { type: 'application/pdf' });

      await addFiles([jpgFile, pdfFile]);
    } catch (err) {
      showError('Could not create demo files: ' + (err && err.message ? err.message : 'Please try again.'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Try Demo Files'; }
    }
  }

  // =========================================================================
  // Image & PDF Virtual Page Rendering + Binary Search Compression
  // =========================================================================
  function canvasToJpegBytes(canvas, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) { reject(new Error('Image encoding failed')); return; }
        blob.arrayBuffer().then(function (b) { resolve(new Uint8Array(b)); }).catch(reject);
      }, 'image/jpeg', quality);
    });
  }

  function applyGrayscale(ctx, width, height) {
    var imgData = ctx.getImageData(0, 0, width, height);
    var d = imgData.data;
    for (var i = 0; i < d.length; i += 4) {
      var lum = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      d[i] = lum; d[i + 1] = lum; d[i + 2] = lum;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  function loadHtmlImage(bytes, mime) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(new Blob([bytes], { type: mime }));
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Image decode failed')); };
      img.src = url;
    });
  }

  async function renderVirtualPageToCanvas(vPage, scale, grayscale) {
    var canvas = document.createElement('canvas');
    var origWidthPt, origHeightPt;

    if (vPage.kind === 'pdf') {
      var page = await vPage.pdfJsDoc.getPage(vPage.pageNum);
      var baseVp = page.getViewport({ scale: 1.0 });
      origWidthPt = baseVp.width;
      origHeightPt = baseVp.height;
      var maxDim = Math.max(origWidthPt * scale, origHeightPt * scale);
      var safeScale = maxDim > MAX_CANVAS_SIDE ? (MAX_CANVAS_SIDE / Math.max(origWidthPt, origHeightPt)) : scale;
      var vp = page.getViewport({ scale: safeScale });
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      var ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, intent: 'print' }).promise;
      if (grayscale) applyGrayscale(ctx, canvas.width, canvas.height);
      if (typeof page.cleanup === 'function') page.cleanup();
    } else {
      var img = await loadHtmlImage(vPage.item.bytes, vPage.item.mime);
      var natW = img.naturalWidth || 800;
      var natH = img.naturalHeight || 1000;
      var fitScale = Math.min(612 / natW, 792 / natH);
      origWidthPt = Math.max(200, Math.round(natW * fitScale));
      origHeightPt = Math.max(200, Math.round(natH * fitScale));

      var targetW = Math.round(origWidthPt * scale);
      var targetH = Math.round(origHeightPt * scale);
      if (Math.max(targetW, targetH) > MAX_CANVAS_SIDE) {
        var clamp = MAX_CANVAS_SIDE / Math.max(targetW, targetH);
        targetW = Math.round(targetW * clamp);
        targetH = Math.round(targetH * clamp);
      }
      canvas.width = Math.max(1, targetW);
      canvas.height = Math.max(1, targetH);
      var ictx = canvas.getContext('2d', { alpha: false });
      ictx.fillStyle = '#FFFFFF';
      ictx.fillRect(0, 0, canvas.width, canvas.height);
      ictx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (grayscale) applyGrayscale(ictx, canvas.width, canvas.height);
    }

    return { canvas: canvas, origWidthPt: origWidthPt, origHeightPt: origHeightPt };
  }

  function applyMetadataCleanup(outDoc, stripMetadata) {
    if (!stripMetadata) return;
    outDoc.setTitle('');
    outDoc.setAuthor('');
    outDoc.setSubject('');
    outDoc.setKeywords([]);
    outDoc.setProducer('Docqly');
    outDoc.setCreator('');
  }

  async function tryFastDirectMerge(stripMetadata) {
    var outDoc = await window.PDFLib.PDFDocument.create();
    for (var i = 0; i < state.items.length; i++) {
      if (state.cancelRequested) throw new Error('CANCELLED');
      var item = state.items[i];
      updateProgress(12 + ((i + 1) / state.items.length) * 76, 'Combining file ' + (i + 1) + ' of ' + state.items.length + '...');

      if (item.kind === 'pdf') {
        var srcDoc = await window.PDFLib.PDFDocument.load(item.bytes, { ignoreEncryption: false, updateMetadata: false });
        var copied = await outDoc.copyPages(srcDoc, srcDoc.getPageIndices());
        copied.forEach(function (pg) { outDoc.addPage(pg); });
      } else {
        var rendered = await renderVirtualPageToCanvas({ kind: 'img', item: item }, 2.0, false);
        try {
          var jpgBytes = await canvasToJpegBytes(rendered.canvas, 0.86);
          var emb = await outDoc.embedJpg(jpgBytes);
          var page = outDoc.addPage([rendered.origWidthPt, rendered.origHeightPt]);
          page.drawImage(emb, { x: 0, y: 0, width: rendered.origWidthPt, height: rendered.origHeightPt });
        } finally {
          disposeCanvas(rendered.canvas);
        }
      }
      await yieldToUi();
    }
    applyMetadataCleanup(outDoc, stripMetadata);
    return await outDoc.save({ useObjectStreams: true });
  }

  function pickSampleIndices(total) {
    if (total <= 4) {
      var all = [];
      for (var i = 0; i < total; i++) all.push(i);
      return all;
    }
    var uniq = [];
    [0, Math.floor(total * 0.34), Math.floor(total * 0.67), total - 1].forEach(function (idx) {
      if (uniq.indexOf(idx) === -1) uniq.push(idx);
    });
    return uniq;
  }

  async function runCalibratedMerge(targetBytes, grayscale, stripMetadata) {
    var openedPdfDocs = [];
    var vPages = [];
    try {
      for (var i = 0; i < state.items.length; i++) {
        var item = state.items[i];
        if (item.kind === 'pdf') {
          var jsDoc = await window.pdfjsLib.getDocument({ data: item.bytes.slice(0) }).promise;
          openedPdfDocs.push(jsDoc);
          for (var p = 1; p <= jsDoc.numPages; p++) {
            vPages.push({ kind: 'pdf', pdfJsDoc: jsDoc, pageNum: p });
          }
        } else {
          vPages.push({ kind: 'img', item: item });
        }
      }

      var totalPages = vPages.length;
      var sampleIdx = pickSampleIndices(totalPages);
      var budget = Math.floor(targetBytes * 0.93);
      var scaleTiers = [2.0, 1.65, 1.35, 1.1, 0.88, 0.7];
      var minQ = 0.36;
      var maxQ = 0.88;
      var chosenScale = scaleTiers[scaleTiers.length - 1];
      var chosenQuality = minQ;

      function estimateTotal(sampleSum) {
        return Math.round((sampleSum / sampleIdx.length) * totalPages + totalPages * 1600 + 10000);
      }

      for (var t = 0; t < scaleTiers.length; t++) {
        if (state.cancelRequested) throw new Error('CANCELLED');
        var sc = scaleTiers[t];
        updateProgress(10 + t * 4, 'Finding sharpest quality under target limit...');
        var renderedSamples = [];
        try {
          for (var s = 0; s < sampleIdx.length; s++) {
            renderedSamples.push(await renderVirtualPageToCanvas(vPages[sampleIdx[s]], sc, grayscale));
            await yieldToUi();
          }
          var floorSum = 0;
          for (var a = 0; a < renderedSamples.length; a++) {
            floorSum += (await canvasToJpegBytes(renderedSamples[a].canvas, minQ)).length;
          }
          if (estimateTotal(floorSum) > budget && t < scaleTiers.length - 1) continue;

          chosenScale = sc;
          var low = minQ, high = maxQ, bestQ = minQ;
          for (var iter = 0; iter < 5; iter++) {
            var mid = (low + high) / 2;
            var sum = 0;
            for (var b = 0; b < renderedSamples.length; b++) {
              sum += (await canvasToJpegBytes(renderedSamples[b].canvas, mid)).length;
            }
            if (estimateTotal(sum) <= budget) { bestQ = mid; low = mid; }
            else { high = mid; }
            await yieldToUi();
          }
          chosenQuality = Math.round(bestQ * 100) / 100;
          break;
        } finally {
          renderedSamples.forEach(function (r) { disposeCanvas(r.canvas); });
        }
      }

      async function buildPass(sc, q, basePct, spanPct) {
        var outDoc = await window.PDFLib.PDFDocument.create();
        for (var idx = 0; idx < totalPages; idx++) {
          if (state.cancelRequested) throw new Error('CANCELLED');
          updateProgress(basePct + (idx / totalPages) * spanPct, 'Merging page ' + (idx + 1) + ' of ' + totalPages + '...');
          var rendered = await renderVirtualPageToCanvas(vPages[idx], sc, grayscale);
          try {
            var jpgBytes = await canvasToJpegBytes(rendered.canvas, q);
            var emb = await outDoc.embedJpg(jpgBytes);
            var pg = outDoc.addPage([rendered.origWidthPt, rendered.origHeightPt]);
            pg.drawImage(emb, { x: 0, y: 0, width: rendered.origWidthPt, height: rendered.origHeightPt });
          } finally {
            disposeCanvas(rendered.canvas);
          }
          await yieldToUi();
        }
        applyMetadataCleanup(outDoc, stripMetadata);
        return await outDoc.save({ useObjectStreams: true });
      }

      var outputBytes = await buildPass(chosenScale, chosenQuality, 35, 55);
      var attempts = 0;
      while (outputBytes.length > targetBytes && attempts < 2) {
        if (state.cancelRequested) throw new Error('CANCELLED');
        attempts++;
        var ratio = (targetBytes * 0.90) / outputBytes.length;
        if (chosenQuality > 0.36) chosenQuality = Math.max(0.30, Math.round(chosenQuality * Math.min(0.82, ratio) * 100) / 100);
        if (ratio < 0.78 || chosenQuality <= 0.36) chosenScale = Math.max(0.58, Math.round(chosenScale * Math.sqrt(Math.min(0.85, ratio)) * 100) / 100);
        updateProgress(91, 'Fine-tuning merged PDF size...');
        outputBytes = await buildPass(chosenScale, chosenQuality, 91, 7);
      }
      return outputBytes;
    } finally {
      openedPdfDocs.forEach(function (d) { try { d.destroy(); } catch (e) {} });
    }
  }

  async function runMergeProcess() {
    var totals = getTotals();
    if (totals.count === 0 || state.isProcessing || totals.anyEncrypted) return;

    state.isProcessing = true;
    state.cancelRequested = false;
    revokeOutput();
    showError('');
    if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
    if ($('dq-preview-box')) $('dq-preview-box').setAttribute('hidden', '');
    if ($('dq-cancel-btn')) $('dq-cancel-btn').style.display = 'inline-flex';
    updatePrimaryButtonState();

    var grayscale = $('dq-opt-grayscale') ? $('dq-opt-grayscale').checked : false;
    var stripMetadata = $('dq-opt-metadata') ? $('dq-opt-metadata').checked : true;
    var useSanitizedName = $('dq-opt-sanitize') ? $('dq-opt-sanitize').checked : true;
    var customOutName = $('dq-custom-filename') ? $('dq-custom-filename').value.trim() : '';

    try {
      await ensurePdfLibsLoaded();
      updateProgress(5, 'Preparing files on your device...');

      var outputBytes = null;
      var canFastMerge = !grayscale && !state.preset.forceRebuild && totals.totalFormFields === 0 && totals.totalBytes <= state.preset.targetBytes * 0.96;

      if (canFastMerge) {
        try {
          var fastBytes = await tryFastDirectMerge(stripMetadata);
          if (fastBytes && fastBytes.length <= state.preset.targetBytes) {
            outputBytes = fastBytes;
          }
        } catch (fastErr) {
          if (fastErr && fastErr.message === 'CANCELLED') throw fastErr;
        }
      }

      if (!outputBytes) {
        outputBytes = await runCalibratedMerge(state.preset.targetBytes, grayscale, stripMetadata);
      }

      var rawOutName = customOutName || (state.items.length === 1 ? state.items[0].name.replace(/\.[^.]+$/, '') + '_docqly.pdf' : 'Merged_Portal_Packet_docqly.pdf');
      state.outputFilename = useSanitizedName ? sanitizeFilename(rawOutName) : (rawOutName.toLowerCase().endsWith('.pdf') ? rawOutName : rawOutName + '.pdf');
      state.outputBytes = outputBytes;
      state.outputBlobUrl = URL.createObjectURL(new Blob([outputBytes], { type: 'application/pdf' }));

      renderResultPanel(totals, outputBytes.length);
      hideProgress();
    } catch (err) {
      hideProgress();
      if (err && err.message === 'CANCELLED') {
        showError('Cancelled. Your original files were not changed.');
      } else {
        showError('Something went wrong: ' + (err && err.message ? err.message : 'Please try again.'));
      }
    } finally {
      state.isProcessing = false;
      if ($('dq-cancel-btn')) $('dq-cancel-btn').style.display = 'none';
      updatePrimaryButtonState();
    }
  }

  function renderResultPanel(totals, outSize) {
    var panel = $('dq-result-panel');
    var headline = $('dq-result-headline');
    var sub = $('dq-result-sub');
    var dlBtn = $('dq-download-btn');
    var nameTag = $('dq-output-filename');

    var origStr = formatBytes(totals.totalBytes);
    var outStr = formatBytes(outSize);
    var meetsLimit = outSize <= state.preset.portalHardBytes;
    var fileWord = totals.count === 1 ? 'file' : 'files';
    var pageWord = totals.totalPages === 1 ? 'page' : 'pages';
    var grewSmallVector = meetsLimit && outSize > totals.totalBytes;

    headline.textContent = meetsLimit
      ? 'Merged ' + totals.count + ' ' + fileWord + ' (' + totals.totalPages + ' ' + pageWord + '): ' + origStr + ' → ' + outStr + ' • Ready!'
      : 'Merged: ' + origStr + ' → ' + outStr + ' (Try Black & White Mode)';

    if (!meetsLimit) {
      sub.textContent = 'Open Advanced Settings and turn on Black & White Mode for a smaller file.';
    } else if (grewSmallVector) {
      sub.textContent = 'Safely under the portal limit. Note: Flattening or Black & White mode converts digital vector pages into portal-safe page images, which can increase small PDF sizes while staying well under the portal cap.';
    } else {
      sub.textContent = 'Safely under the portal limit. Tap Download Merged PDF to save.';
    }

    var savedPct = totals.totalBytes > 0 ? Math.round((1 - outSize / totals.totalBytes) * 100) : 0;
    var pill = panel.querySelector('.dq-saved-pill');
    if (!pill && headline && headline.parentNode) {
      pill = document.createElement('div');
      pill.className = 'dq-saved-pill';
      headline.parentNode.insertBefore(pill, headline);
    }
    if (pill) {
      pill.classList.remove('is-neutral', 'is-warn');
      if (!meetsLimit) {
        pill.classList.add('is-warn');
        pill.textContent = savedPct > 0 ? 'Reduced ' + savedPct + '% · Try Black & White Mode' : 'Try Black & White Mode';
      } else if (savedPct > 0) {
        pill.textContent = '✓ Saved ' + savedPct + '% · Portal-Ready Packet';
      } else {
        pill.classList.add('is-neutral');
        pill.textContent = '✓ Merged & Under Portal Limit';
      }
    }

    dlBtn.href = state.outputBlobUrl;
    dlBtn.download = state.outputFilename;
    if (nameTag) nameTag.textContent = state.outputFilename;
    if ($('dq-after-size')) $('dq-after-size').textContent = outStr;

    panel.classList.add('is-visible');
    syncStickyBar();
    openMergedPreview();
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function openMergedPreview() {
    var box = $('dq-preview-box');
    var vpBox = $('dq-after-viewport');
    var pageInfo = $('dq-preview-page-info');
    if (!box || !state.outputBytes) return;
    box.removeAttribute('hidden');
    var toggleBtn = $('dq-toggle-preview-btn');
    if (toggleBtn) {
      toggleBtn.textContent = 'Hide Preview';
      toggleBtn.setAttribute('aria-expanded', 'true');
    }

    if (vpBox) vpBox.classList.add('is-loading');
    if (pageInfo) pageInfo.textContent = 'Loading...';
    if ($('dq-prev-page-btn')) $('dq-prev-page-btn').disabled = true;
    if ($('dq-next-page-btn')) $('dq-next-page-btn').disabled = true;

    try {
      var doc = await window.pdfjsLib.getDocument({ data: state.outputBytes.slice(0) }).promise;
      state.previewPdfDoc = doc;
      state.previewPageNum = 1;
      state.previewZoom2x = false;
      if (pageInfo) pageInfo.textContent = '1 / ' + doc.numPages;
      if ($('dq-prev-page-btn')) $('dq-prev-page-btn').disabled = true;
      if ($('dq-next-page-btn')) $('dq-next-page-btn').disabled = doc.numPages <= 1;
      await renderPreviewPage(1);
    } catch (e) {
      if (vpBox) vpBox.classList.remove('is-loading');
    }
  }

  async function renderPreviewPage(pageNum) {
    if (!state.previewPdfDoc) return;
    var activeDoc = state.previewPdfDoc;
    var total = activeDoc.numPages;
    state.previewPageNum = Math.max(1, Math.min(total, pageNum));
    if ($('dq-preview-page-info')) $('dq-preview-page-info').textContent = state.previewPageNum + ' / ' + total;
    if ($('dq-prev-page-btn')) $('dq-prev-page-btn').disabled = state.previewPageNum <= 1;
    if ($('dq-next-page-btn')) $('dq-next-page-btn').disabled = state.previewPageNum >= total;

    if (state.previewRenderTask) {
      try { state.previewRenderTask.cancel(); } catch (e) {}
      state.previewRenderTask = null;
    }

    var canvas = $('dq-after-canvas');
    var vpBox = $('dq-after-viewport');
    if (!canvas) return;
    canvas.setAttribute('data-preview-ready', 'false');
    if (vpBox) vpBox.classList.add('is-loading');

    try {
      var page = await activeDoc.getPage(state.previewPageNum);
      if (state.previewPdfDoc !== activeDoc) return;
      var baseVp = page.getViewport({ scale: 1.0 });
      var backingScale = Math.min(2.0, 1100 / Math.max(baseVp.width, baseVp.height));
      var vp = page.getViewport({ scale: backingScale });
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      var ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      var task = page.render({ canvasContext: ctx, viewport: vp });
      state.previewRenderTask = task;
      await task.promise;
      if (state.previewRenderTask === task) state.previewRenderTask = null;
      if (typeof page.cleanup === 'function') page.cleanup();

      state.previewBaseCssWidth = vpBox ? Math.max(200, vpBox.clientWidth - 24) : 320;
      applyZoomStyle();
      canvas.setAttribute('data-preview-ready', 'true');
      if (vpBox) vpBox.classList.remove('is-loading');
    } catch (e) {
      if (e && (e.name === 'RenderingCancelledException' || String(e).indexOf('RenderingCancelled') !== -1)) return;
      if (vpBox) vpBox.classList.remove('is-loading');
    }
  }

  function applyZoomStyle() {
    var canvas = $('dq-after-canvas');
    var vpBox = $('dq-after-viewport');
    var targetW = state.previewZoom2x ? (state.previewBaseCssWidth * 2) : state.previewBaseCssWidth;
    if (vpBox) vpBox.classList.toggle('is-zoomed', state.previewZoom2x);
    if (canvas) canvas.style.width = targetW + 'px';
    if ($('dq-zoom-1x-btn')) $('dq-zoom-1x-btn').classList.toggle('is-active', !state.previewZoom2x);
    if ($('dq-zoom-2x-btn')) $('dq-zoom-2x-btn').classList.toggle('is-active', state.previewZoom2x);
  }

  function applyPreset(presetId) {
    state.presetId = presetId;
    document.querySelectorAll('.dq-preset-btn').forEach(function (b) {
      var active = b.getAttribute('data-preset') === presetId;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (PRESET_DEFS[presetId]) state.preset = PRESET_DEFS[presetId];
    if (state.items.length > 0) renderQueue();
  }

  function updateCustomTarget() {
    var valEl = $('dq-custom-value');
    var unitEl = $('dq-custom-unit');
    if (!valEl || !unitEl) return;
    var val = parseFloat(valEl.value);
    var unit = unitEl.value;
    if (isNaN(val) || val <= 0) return;
    var bytes = unit === 'KB' ? Math.round(val * 1000) : Math.round(val * 1000000);
    bytes = Math.max(100000, bytes);
    state.preset = {
      label: 'Custom under ' + val + ' ' + unit,
      portalHardBytes: bytes,
      targetBytes: Math.round(bytes * 0.96),
      forceRebuild: false
    };
    if (state.items.length > 0) renderQueue();
  }

  function resetAll() {
    revokeOutput();
    state.items = [];
    if ($('dq-merge-list')) $('dq-merge-list').innerHTML = '';
    if ($('dq-file-input')) $('dq-file-input').value = '';
    if ($('dq-workspace')) $('dq-workspace').classList.remove('is-visible');
    if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
    if ($('dq-preview-box')) $('dq-preview-box').setAttribute('hidden', '');
    if ($('dq-proof-bytes-local')) $('dq-proof-bytes-local').textContent = '0 B on your device';
    if ($('dq-preview-page-info')) $('dq-preview-page-info').textContent = 'Loading...';
    hideProgress();
    showError('');
    syncStickyBar();
  }

  function init() {
    var root = $('dq-tool-root');
    var dropzone = $('dq-dropzone');
    var fileInput = $('dq-file-input');
    if (!root || !dropzone || !fileInput) return;

    applyPreset(root.getAttribute('data-default-preset') || 'merge-ircc-4mb');
    updatePrimaryButtonState();

    document.querySelectorAll('.dq-preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { applyPreset(btn.getAttribute('data-preset')); });
    });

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

    if ($('dq-select-file-btn')) {
      $('dq-select-file-btn').addEventListener('click', function (e) { e.stopPropagation(); fileInput.value = ''; fileInput.click(); });
    }
    if ($('dq-add-more-btn')) {
      $('dq-add-more-btn').addEventListener('click', function () { fileInput.value = ''; fileInput.click(); });
    }
    if ($('dq-clear-all-btn')) {
      $('dq-clear-all-btn').addEventListener('click', resetAll);
    }
    if ($('dq-sample-btn')) {
      $('dq-sample-btn').addEventListener('click', function (e) { e.stopPropagation(); loadDemoPacket(); });
    }

    dropzone.addEventListener('click', function () { fileInput.value = ''; fileInput.click(); });
    dropzone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.value = ''; fileInput.click(); }
    });
    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files.length) addFiles(fileInput.files);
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
      if (files && files.length) addFiles(files);
    });

    if ($('dq-xfa-confirm-checkbox')) $('dq-xfa-confirm-checkbox').addEventListener('change', updatePrimaryButtonState);
    if ($('dq-compress-btn')) $('dq-compress-btn').addEventListener('click', runMergeProcess);
    if ($('dq-sticky-action-btn')) $('dq-sticky-action-btn').addEventListener('click', runMergeProcess);
    if ($('dq-cancel-btn')) $('dq-cancel-btn').addEventListener('click', function () { state.cancelRequested = true; });
    if ($('dq-reset-btn')) $('dq-reset-btn').addEventListener('click', resetAll);

    if ($('dq-toggle-preview-btn')) {
      $('dq-toggle-preview-btn').addEventListener('click', function () {
        var box = $('dq-preview-box');
        var btn = $('dq-toggle-preview-btn');
        if (!box) return;
        var isHidden = box.hasAttribute('hidden');
        if (isHidden) {
          box.removeAttribute('hidden');
          btn.textContent = 'Hide Preview';
          btn.setAttribute('aria-expanded', 'true');
        } else {
          box.setAttribute('hidden', '');
          btn.textContent = 'Preview Merged PDF';
          btn.setAttribute('aria-expanded', 'false');
        }
      });
    }
    if ($('dq-zoom-1x-btn')) $('dq-zoom-1x-btn').addEventListener('click', function () { state.previewZoom2x = false; applyZoomStyle(); });
    if ($('dq-zoom-2x-btn')) $('dq-zoom-2x-btn').addEventListener('click', function () { state.previewZoom2x = true; applyZoomStyle(); });
    if ($('dq-prev-page-btn')) $('dq-prev-page-btn').addEventListener('click', function () { renderPreviewPage(state.previewPageNum - 1); });
    if ($('dq-next-page-btn')) $('dq-next-page-btn').addEventListener('click', function () { renderPreviewPage(state.previewPageNum + 1); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
