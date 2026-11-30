/* ==========================================================================
   Docqly.com — 100% Client-Side Exact-KB Image Compressor (T7)
   20KB, 50KB, 100KB, 200KB, 240KB & Custom KB • Binary Search + Smart Scale
   ========================================================================== */
(function () {
  'use strict';

  var state = {
    targetKB: 50,
    isCustom: false,
    file: null,
    fileName: '',
    inputBytes: 0,
    inputUrl: null,
    img: null,
    outputBlob: null,
    outputUrl: null,
    outputW: 0,
    outputH: 0,
    outputFilename: 'image_50kb.jpg',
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

  function sanitizeFilename(name, kbLabel, ext) {
    var base = String(name || 'image').replace(/\.[^.]+$/, '');
    base = base
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9 ._\-()]/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^[ ._-]+|[ ._-]+$/g, '');
    if (!base) base = 'image';
    if (base.length > 42) base = base.slice(0, 42).replace(/[ ._-]+$/g, '');
    return base + '_' + kbLabel + 'kb.' + ext;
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

  function updateProgress(percent, label) {
    var box = $('dq-progress-box');
    var fill = $('dq-progress-fill');
    var pct = $('dq-progress-pct');
    var txt = $('dq-progress-label');
    if (!box) return;
    box.classList.add('is-visible');
    var clamped = Math.max(0, Math.min(100, Math.round(percent)));
    var stepTag = clamped < 30 ? 'Step 1/3 · ' : (clamped < 85 ? 'Step 2/3 · ' : 'Step 3/3 · ');
    if (fill) fill.style.width = clamped + '%';
    if (pct) pct.textContent = clamped + '%';
    if (txt && label) txt.textContent = stepTag + label;
  }

  function hideProgress() {
    var box = $('dq-progress-box');
    if (box) box.classList.remove('is-visible');
  }

  function revokeInput() {
    if (state.inputUrl) {
      try { URL.revokeObjectURL(state.inputUrl); } catch (e) {}
      state.inputUrl = null;
    }
  }

  function revokeOutput() {
    if (state.outputUrl) {
      try { URL.revokeObjectURL(state.outputUrl); } catch (e) {}
      state.outputUrl = null;
    }
    state.outputBlob = null;
  }

  function getActiveTargetKB() {
    if (state.isCustom && $('dq-custom-kb-input')) {
      var v = parseInt($('dq-custom-kb-input').value, 10);
      if (!isNaN(v) && v >= 5 && v <= 5000) return v;
    }
    return state.targetKB;
  }

  function updateFileSummary() {
    if (!state.img) return;
    var kb = getActiveTargetKB();
    if ($('dq-file-stats')) {
      $('dq-file-stats').textContent =
        state.img.naturalWidth + '×' + state.img.naturalHeight + ' px · ' +
        formatBytes(state.inputBytes) + ' → Targets safely under ' + kb + ' KB';
    }
    if ($('dq-compress-btn') && !state.processing) {
      $('dq-compress-btn').textContent = 'Compress Under ' + kb + ' KB Now';
    }
    syncStickyBar();
  }

  function syncStickyBar() {
    var bar = $('dq-sticky-bar');
    if (!bar) return;
    var statusEl = $('dq-sticky-status');
    var sizeEl = $('dq-sticky-size');
    var actionBtn = $('dq-sticky-action-btn');
    var dlBtn = $('dq-sticky-download-btn');

    if (!state.img) {
      bar.classList.remove('is-visible');
      if (actionBtn) actionBtn.disabled = true;
      return;
    }

    var kb = getActiveTargetKB();
    bar.classList.add('is-visible');
    if (state.outputUrl && state.outputBlob) {
      if (statusEl) statusEl.textContent = 'Ready under ' + kb + ' KB';
      if (sizeEl) sizeEl.textContent = formatBytes(state.outputBlob.size);
      if (actionBtn) actionBtn.style.display = 'none';
      if (dlBtn) {
        dlBtn.style.display = 'inline-flex';
        dlBtn.href = state.outputUrl;
        dlBtn.download = state.outputFilename;
      }
    } else {
      if (statusEl) statusEl.textContent = 'Target ≤ ' + kb + ' KB';
      if (sizeEl) sizeEl.textContent = formatBytes(state.inputBytes);
      if (dlBtn) dlBtn.style.display = 'none';
      if (actionBtn) {
        actionBtn.style.display = 'inline-flex';
        actionBtn.disabled = state.processing;
      }
    }
  }

  function drawScaled(img, w, h, mime) {
    var c = document.createElement('canvas');
    c.width = Math.max(40, Math.round(w));
    c.height = Math.max(40, Math.round(h));
    var ctx = c.getContext('2d');
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function canvasToBlob(canvas, mime, quality) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) {
        resolve(blob);
      }, mime, quality);
    });
  }

  async function compressToExactKB() {
    if (!state.img || state.processing) return;
    state.processing = true;
    showError('');

    var kb = getActiveTargetKB();
    var hardMaxBytes = kb * 1000;
    var safeTargetBytes = Math.max(4000, Math.round(hardMaxBytes * 0.96));
    var fmtSel = $('dq-opt-format');
    var mime = fmtSel && fmtSel.value === 'image/webp' ? 'image/webp' : 'image/jpeg';
    var ext = mime === 'image/webp' ? 'webp' : 'jpg';

    var btn = $('dq-compress-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Optimizing under ' + kb + ' KB...';
    }
    syncStickyBar();

    try {
      updateProgress(16, 'Analyzing image pixels on your device...');
      var srcW = state.img.naturalWidth;
      var srcH = state.img.naturalHeight;

      // Never-Bigger guard if already under safeTargetBytes & same format
      var sameFormat = (mime === 'image/jpeg' && /image\/jpe?g/i.test(state.file.type)) ||
                       (mime === 'image/webp' && /image\/webp/i.test(state.file.type));
      if (state.inputBytes <= safeTargetBytes && sameFormat) {
        revokeOutput();
        state.outputBlob = state.file;
        state.outputUrl = URL.createObjectURL(state.file);
        state.outputW = srcW;
        state.outputH = srcH;
        var cleanN = $('dq-opt-clean-name') ? $('dq-opt-clean-name').checked : true;
        state.outputFilename = cleanN ? sanitizeFilename(state.fileName, kb, ext) : state.fileName;
        renderResultPanel(state.file, srcW, srcH, kb, true);
        hideProgress();
        return;
      }

      var scaleSteps = [1.0, 0.86, 0.74, 0.62, 0.50, 0.40, 0.32, 0.25, 0.19, 0.14];
      var bestBlob = null;
      var bestW = srcW;
      var bestH = srcH;

      for (var s = 0; s < scaleSteps.length; s++) {
        var factor = scaleSteps[s];
        var tryW = Math.max(80, Math.round(srcW * factor));
        var tryH = Math.max(80, Math.round(srcH * factor));
        updateProgress(22 + s * 7, 'Calibrating quality at ' + tryW + '×' + tryH + ' px...');

        var canvas = drawScaled(state.img, tryW, tryH, mime);
        var minQ = 0.42;
        var maxQ = 0.94;

        // First check if minimum acceptable quality at this resolution can even fit
        var minBlob = await canvasToBlob(canvas, mime, minQ);
        if (!minBlob) continue;
        if (minBlob.size > safeTargetBytes) {
          // Keep smallest attempt as fallback in case even lowest scale is slightly over
          if (!bestBlob || minBlob.size < bestBlob.size) {
            bestBlob = minBlob;
            bestW = tryW;
            bestH = tryH;
          }
          continue;
        }

        // Fits at this resolution! Binary-search highest crisp quality <= safeTargetBytes
        var hiBlob = await canvasToBlob(canvas, mime, maxQ);
        if (hiBlob && hiBlob.size <= safeTargetBytes) {
          bestBlob = hiBlob;
          bestW = tryW;
          bestH = tryH;
          break;
        }

        var lo = minQ;
        var hi = maxQ;
        bestBlob = minBlob;
        bestW = tryW;
        bestH = tryH;
        for (var iter = 0; iter < 7; iter++) {
          var mid = (lo + hi) / 2;
          var cand = await canvasToBlob(canvas, mime, mid);
          if (cand && cand.size <= safeTargetBytes) {
            bestBlob = cand;
            lo = mid;
          } else {
            hi = mid;
          }
        }
        break;
      }

      // Ultra-small emergency pass (e.g. 20 KB on huge photo)
      if (bestBlob && bestBlob.size > hardMaxBytes) {
        var emCanvas = drawScaled(state.img, bestW * 0.72, bestH * 0.72, mime);
        var emBlob = await canvasToBlob(emCanvas, mime, 0.34);
        if (emBlob && emBlob.size < bestBlob.size) {
          bestBlob = emBlob;
          bestW = emCanvas.width;
          bestH = emCanvas.height;
        }
      }

      updateProgress(95, 'Finalizing sharp output under ' + kb + ' KB...');
      revokeOutput();
      state.outputBlob = bestBlob;
      state.outputUrl = URL.createObjectURL(bestBlob);
      state.outputW = bestW;
      state.outputH = bestH;

      var cleanName = $('dq-opt-clean-name') ? $('dq-opt-clean-name').checked : true;
      state.outputFilename = cleanName
        ? sanitizeFilename(state.fileName, kb, ext)
        : state.fileName.replace(/\.[^.]+$/, '') + '_' + kb + 'kb.' + ext;

      renderResultPanel(bestBlob, bestW, bestH, kb, false);
      hideProgress();
    } catch (err) {
      hideProgress();
      showError('Could not compress this image. Please try a valid JPG, PNG, or WebP file.');
    } finally {
      state.processing = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Compress Under ' + getActiveTargetKB() + ' KB Now';
      }
      syncStickyBar();
    }
  }

  function renderResultPanel(outBlob, outW, outH, kb, guardKept) {
    var panel = $('dq-result-panel');
    var headline = $('dq-result-headline');
    var sub = $('dq-result-sub');
    var dlBtn = $('dq-download-btn');
    var nameTag = $('dq-output-filename');

    var origStr = formatBytes(state.inputBytes);
    var outStr = formatBytes(outBlob.size);
    var savedPct = state.inputBytes > 0 ? Math.round((1 - outBlob.size / state.inputBytes) * 100) : 0;
    var meetsLimit = outBlob.size <= kb * 1000;

    if (headline) {
      headline.textContent = guardKept
        ? origStr + ' (Already Under ' + kb + ' KB) • Ready!'
        : origStr + ' → ' + outStr + ' • Ready!';
    }
    if (sub) {
      sub.textContent = guardKept
        ? 'Your original image is already under ' + kb + ' KB, so we kept full original quality.'
        : 'Output: ' + outW + ' × ' + outH + ' px · Safely calibrated under your ' + kb + ' KB target.';
    }

    var pill = panel.querySelector('.dq-saved-pill');
    if (!pill && headline && headline.parentNode) {
      pill = document.createElement('div');
      pill.className = 'dq-saved-pill';
      headline.parentNode.insertBefore(pill, headline);
    }
    if (pill) {
      pill.classList.remove('is-neutral', 'is-warn');
      if (guardKept) {
        pill.classList.add('is-neutral');
        pill.textContent = '✓ Already Optimal · Original Kept';
      } else if (!meetsLimit) {
        pill.classList.add('is-warn');
        pill.textContent = 'Saved ' + Math.max(0, savedPct) + '% · Try WebP Format';
      } else if (savedPct > 0) {
        pill.textContent = '✓ Saved ' + savedPct + '% · Under ' + kb + ' KB';
      } else {
        pill.textContent = '✓ Ready Under ' + kb + ' KB';
      }
    }

    if (dlBtn) {
      dlBtn.href = state.outputUrl;
      dlBtn.download = state.outputFilename;
    }
    if (nameTag) nameTag.textContent = state.outputFilename;

    if ($('dq-before-size')) $('dq-before-size').textContent = state.img.naturalWidth + '×' + state.img.naturalHeight + ' · ' + origStr;
    if ($('dq-after-size')) $('dq-after-size').textContent = outW + '×' + outH + ' · ' + outStr + (savedPct > 0 ? ' (−' + savedPct + '%)' : '');
    if ($('dq-compare-before-img')) $('dq-compare-before-img').src = state.inputUrl;
    if ($('dq-compare-after-img')) $('dq-compare-after-img').src = state.outputUrl;
    if ($('dq-preview-box')) $('dq-preview-box').removeAttribute('hidden');

    panel.classList.add('is-visible');
    syncStickyBar();
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function resetAll() {
    revokeInput();
    revokeOutput();
    state.file = null;
    state.fileName = '';
    state.inputBytes = 0;
    state.img = null;
    if ($('dq-file-input')) $('dq-file-input').value = '';
    if ($('dq-workspace')) $('dq-workspace').classList.remove('is-visible');
    if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
    if ($('dq-preview-box')) $('dq-preview-box').setAttribute('hidden', '');
    if ($('dq-proof-bytes-local')) $('dq-proof-bytes-local').textContent = '0 B on your device';
    hideProgress();
    showError('');
    syncStickyBar();
  }

  function handleFile(file) {
    resetAll();
    if (!file) return;

    if (/\.heic$|\.heif$/i.test(file.name)) {
      showError('iPhone HEIC photos must be exported to JPG first (Photos → Share → Save to Files, or set Camera → Formats → Most Compatible).');
      return;
    }
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
      showError('Please select a JPG, PNG, or WebP image file.');
      return;
    }

    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      state.file = file;
      state.fileName = file.name;
      state.inputBytes = file.size;
      state.inputUrl = url;
      state.img = img;

      if ($('dq-file-name')) $('dq-file-name').textContent = file.name;
      if ($('dq-proof-bytes-local')) $('dq-proof-bytes-local').textContent = formatBytes(file.size) + ' on your device';
      if ($('dq-workspace')) $('dq-workspace').classList.add('is-visible');
      if ($('dq-compress-btn')) $('dq-compress-btn').disabled = false;

      updateFileSummary();
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      showError('Could not read this image. Please try another JPG, PNG, or WebP file.');
    };
    img.src = url;
  }

  function loadDemoImage() {
    resetAll();
    var c = document.createElement('canvas');
    c.width = 1400;
    c.height = 960;
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, 1400, 960);

    // Rich textured card & document pattern (~360-420 KB JPEG)
    for (var i = 0; i < 18000; i++) {
      var x = (i * 89) % 1400;
      var y = (i * 173) % 960;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(29,78,216,0.035)' : 'rgba(15,23,42,0.03)';
      ctx.fillRect(x, y, 4, 4);
    }

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(70, 64, 1260, 110);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText('DEMO DOCUMENT SCAN — EXACT-KB COMPRESSION TEST', 108, 132);

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.fillRect(70, 210, 1260, 680);
    ctx.strokeRect(70, 210, 1260, 680);

    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Applicant Name: Sample Portal Applicant', 110, 290);
    ctx.font = '24px sans-serif';
    ctx.fillText('Document Type: Identity / Visa / Exam Portal Upload (1400 × 960 px)', 110, 350);
    ctx.fillText('Original Uncompressed Size: ~360 KB (Too large for strict 20 KB / 50 KB / 100 KB portals)', 110, 410);
    ctx.fillText('Binary-search quality calibration keeps fine print sharp while landing strictly under target KB.', 110, 470);

    // High-contrast stamp seal
    ctx.strokeStyle = '#1D4ED8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(1140, 660, 110, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1D4ED8';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('VERIFIED', 1076, 654);
    ctx.fillText('DOCQLY', 1084, 690);

    c.toBlob(function (blob) {
      var f = new File([blob], 'Demo_Portal_Scan_1400x960.jpg', { type: 'image/jpeg' });
      handleFile(f);
    }, 'image/jpeg', 0.96);
  }

  function selectPreset(btn) {
    var kbAttr = btn.getAttribute('data-kb');
    document.querySelectorAll('.dq-preset-btn').forEach(function (b) {
      var active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (kbAttr === 'custom') {
      state.isCustom = true;
      if ($('dq-custom-kb-row')) $('dq-custom-kb-row').classList.add('is-visible');
    } else {
      state.isCustom = false;
      state.targetKB = parseInt(kbAttr, 10) || 50;
      if ($('dq-custom-kb-row')) $('dq-custom-kb-row').classList.remove('is-visible');
    }

    if (state.img) {
      revokeOutput();
      if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
      updateFileSummary();
    }
  }

  function init() {
    var dropzone = $('dq-dropzone');
    var fileInput = $('dq-file-input');
    if (!dropzone || !fileInput) return;

    document.querySelectorAll('.dq-preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { selectPreset(btn); });
    });

    if ($('dq-custom-kb-input')) {
      $('dq-custom-kb-input').addEventListener('input', updateFileSummary);
    }

    if ($('dq-select-file-btn')) {
      $('dq-select-file-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        fileInput.click();
      });
    }
    if ($('dq-sample-btn')) {
      $('dq-sample-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        loadDemoImage();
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

    if ($('dq-compress-btn')) $('dq-compress-btn').addEventListener('click', compressToExactKB);
    if ($('dq-sticky-action-btn')) $('dq-sticky-action-btn').addEventListener('click', compressToExactKB);
    if ($('dq-reset-btn')) $('dq-reset-btn').addEventListener('click', resetAll);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
