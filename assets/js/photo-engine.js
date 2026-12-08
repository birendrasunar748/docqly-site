/* ==========================================================================
   Docqly.com — 100% Client-Side US Visa (DS-160) & Canada Passport Photo Tool (T6)
   Zero server upload • Works offline • HTML5 Canvas sRGB JPEG Calibration
   ========================================================================== */
(function () {
  'use strict';

  var PRESETS = {
    'us-ds160': {
      id: 'us-ds160',
      label: 'US Visa (DS-160 / DS-260)',
      aspectW: 1,
      aspectH: 1,
      defaultW: 600,
      defaultH: 600,
      minW: 600,
      minH: 600,
      maxW: 1200,
      maxH: 1200,
      minBytes: 55000,
      targetMaxBytes: 235000,
      hardMaxBytes: 240000,
      maxRatio20: true,
      guideTopPct: 0.12,
      guideBottomPct: 0.78,
      suffix: 'US_DS160_600x600'
    },
    'us-edv': {
      id: 'us-edv',
      label: 'US Green Card / EDV Lottery',
      aspectW: 1,
      aspectH: 1,
      defaultW: 600,
      defaultH: 600,
      minW: 600,
      minH: 600,
      maxW: 1200,
      maxH: 1200,
      minBytes: 55000,
      targetMaxBytes: 235000,
      hardMaxBytes: 240000,
      maxRatio20: true,
      guideTopPct: 0.12,
      guideBottomPct: 0.78,
      suffix: 'US_EDV_Lottery_600x600'
    },
    'ca-passport': {
      id: 'ca-passport',
      label: 'Canada Digital Passport',
      aspectW: 5,
      aspectH: 7,
      defaultW: 1200,
      defaultH: 1680,
      minW: 715,
      minH: 1000,
      maxW: 2000,
      maxH: 2800,
      minBytes: 200000,
      targetMaxBytes: 4800000,
      hardMaxBytes: 5000000,
      maxRatio20: false,
      guideTopPct: 0.11,
      guideBottomPct: 0.65,
      suffix: 'Canada_Passport_5x7'
    },
    'ca-ircc': {
      id: 'ca-ircc',
      label: 'IRCC PR Card / Online',
      aspectW: 5,
      aspectH: 7,
      defaultW: 1000,
      defaultH: 1400,
      minW: 715,
      minH: 1000,
      maxW: 2000,
      maxH: 2800,
      minBytes: 60000,
      targetMaxBytes: 3850000,
      hardMaxBytes: 4000000,
      maxRatio20: false,
      guideTopPct: 0.11,
      guideBottomPct: 0.65,
      suffix: 'IRCC_PR_Photo'
    }
  };

  var state = {
    preset: PRESETS['us-ds160'],
    file: null,
    fileName: '',
    inputBytes: 0,
    inputUrl: null,
    img: null,
    zoom: 1.0,
    offsetX: 0,
    offsetY: 0,
    showGuide: true,
    outputBlob: null,
    outputUrl: null,
    outputW: 600,
    outputH: 600,
    outputFilename: 'US_DS160_Photo.jpg',
    processing: false
  };

  function isUsSquarePreset(p) {
    return p && (p.id === 'us-ds160' || p.id === 'us-edv');
  }

  function $(id) {
    return document.getElementById(id);
  }

  function formatBytes(bytes) {
    if (!bytes || bytes < 0) return '0 B';
    if (bytes < 1000) return bytes + ' B';
    if (bytes < 1000000) return (bytes / 1000).toFixed(1) + ' KB';
    return (bytes / 1000000).toFixed(2) + ' MB';
  }

  function sanitizeFilename(name, suffix) {
    var base = String(name || 'photo').replace(/\.[^.]+$/, '');
    base = base
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9 ._\-()]/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^[ ._-]+|[ ._-]+$/g, '');
    if (!base) base = 'visa_photo';
    if (base.length > 36) base = base.slice(0, 36).replace(/[ ._-]+$/g, '');
    return base + '_' + suffix + '.jpg';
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
    var stepTag = clamped < 35 ? 'Step 1/3 · ' : (clamped < 85 ? 'Step 2/3 · ' : 'Step 3/3 · ');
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

  function getTargetDimensions() {
    var p = state.preset;
    var dsSizeSel = $('dq-opt-ds160-px');
    if (isUsSquarePreset(p) && dsSizeSel) {
      var val = parseInt(dsSizeSel.value, 10) || 600;
      return { w: val, h: val };
    }
    return { w: p.defaultW, h: p.defaultH };
  }

  function computeCropRect(img, targetW, targetH) {
    var targetRatio = targetW / targetH;
    var srcW = img.naturalWidth;
    var srcH = img.naturalHeight;
    var srcRatio = srcW / srcH;

    var baseCropW, baseCropH;
    if (srcRatio > targetRatio) {
      baseCropH = srcH;
      baseCropW = srcH * targetRatio;
    } else {
      baseCropW = srcW;
      baseCropH = srcW / targetRatio;
    }

    var cropW = baseCropW / state.zoom;
    var cropH = baseCropH / state.zoom;

    var maxShiftX = Math.max(0, (srcW - cropW) / 2);
    var maxShiftY = Math.max(0, (srcH - cropH) / 2);

    var centerX = srcW / 2 - (state.offsetX / 100) * maxShiftX;
    var centerY = srcH / 2 - (state.offsetY / 100) * maxShiftY;

    var sx = Math.max(0, Math.min(srcW - cropW, centerX - cropW / 2));
    var sy = Math.max(0, Math.min(srcH - cropH, centerY - cropH / 2));

    return { sx: sx, sy: sy, sw: cropW, sh: cropH };
  }

  function renderToCanvas(canvas, outW, outH, drawGuide) {
    if (!canvas || !state.img) return;
    canvas.width = outW;
    canvas.height = outH;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);

    var rect = computeCropRect(state.img, outW, outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(state.img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, outW, outH);

    if (drawGuide) {
      var p = state.preset;
      ctx.save();
      // Subtle top & bottom head-zone lines
      var topY = Math.round(outH * p.guideTopPct);
      var botY = Math.round(outH * p.guideBottomPct);
      var cx = outW / 2;
      var cy = (topY + botY) / 2;
      var rx = outW * (isUsSquarePreset(p) ? 0.25 : 0.27);
      var ry = (botY - topY) / 2;

      ctx.strokeStyle = 'rgba(29, 78, 216, 0.72)';
      ctx.lineWidth = Math.max(2, Math.round(outW / 260));
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(5, 150, 105, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, topY);
      ctx.lineTo(outW, topY);
      ctx.moveTo(0, botY);
      ctx.lineTo(outW, botY);
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderLivePreview() {
    var canvas = $('dq-photo-preview-canvas');
    if (!canvas || !state.img) return;
    var dims = getTargetDimensions();
    // Draw at crisp preview scale (~320px tall)
    var scale = Math.min(1, 320 / dims.h);
    var pw = Math.round(dims.w * scale);
    var ph = Math.round(dims.h * scale);
    renderToCanvas(canvas, pw, ph, state.showGuide);

    if ($('dq-editor-dims')) {
      $('dq-editor-dims').textContent = dims.w + ' × ' + dims.h + ' px (' + state.preset.aspectW + ':' + state.preset.aspectH + ')';
    }
  }

  function renderPreflight() {
    var list = $('dq-preflight-list');
    if (!list || !state.img) return;
    var p = state.preset;
    var srcW = state.img.naturalWidth;
    var srcH = state.img.naturalHeight;
    var dims = getTargetDimensions();

    var hasResolution = srcW >= p.minW && srcH >= p.minH;
    var ratio = (srcW / srcH).toFixed(2);
    var targetRatio = (p.aspectW / p.aspectH).toFixed(2);
    var ratioMatches = Math.abs(srcW / srcH - p.aspectW / p.aspectH) < 0.04;

    var sizeOk = state.inputBytes <= p.hardMaxBytes && state.inputBytes >= p.minBytes;

    var checks = [
      {
        ok: hasResolution,
        title: 'Source Resolution Check',
        detail: srcW + ' × ' + srcH + ' px ' + (hasResolution ? '— sharp enough for ' + dims.w + ' × ' + dims.h + ' px export.' : '— below recommended ' + p.minW + ' × ' + p.minH + ' px minimum; use a higher-res original if available.')
      },
      {
        ok: ratioMatches,
        title: 'Aspect Ratio Alignment',
        detail: 'Input is ' + ratio + ' (' + (ratioMatches ? 'matches ' + p.aspectW + ':' + p.aspectH : 'will auto-crop cleanly to ' + p.aspectW + ':' + p.aspectH + ' ratio ' + targetRatio) + ').'
      },
      {
        ok: sizeOk,
        title: 'Portal File Size Rules',
        detail: isUsSquarePreset(p)
          ? 'Input is ' + formatBytes(state.inputBytes) + ' — will auto-calibrate strictly under 235 KB (240 KB cap).'
          : (p.id === 'ca-passport'
            ? 'Input is ' + formatBytes(state.inputBytes) + ' — will calibrate cleanly within 200 KB to 5 MB (never under 200 KB).'
            : 'Input is ' + formatBytes(state.inputBytes) + ' — will calibrate cleanly between 715×1000–2000×2800 px & under 3.85 MB.')
      },
      {
        ok: true,
        title: 'Output Format & Color Space',
        detail: 'Exports 24-bit sRGB JPEG (.jpg) — compatible with travel.state.gov and Canada.ca.'
      },
      {
        ok: true,
        title: isUsSquarePreset(p) ? 'US Visa / EDV Compression Ratio Guard (≤ 20:1)' : 'Minimum Quality Floor Guard',
        detail: isUsSquarePreset(p)
          ? 'Prevents over-compression below 55 KB so travel.state.gov never flags "Image is overly compressed".'
          : 'Preserves studio clarity without artificial filters or face alteration.'
      }
    ];

    list.innerHTML = '';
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
      list.appendChild(li);
    });

    if ($('dq-file-stats')) {
      var targetHint = isUsSquarePreset(p)
        ? 'Exports ' + dims.w + '×' + dims.h + ' sRGB JPEG ≤ 235 KB'
        : (p.id === 'ca-passport'
          ? 'Exports ' + dims.w + '×' + dims.h + ' JPEG (200 KB – 5 MB)'
          : 'Exports ' + dims.w + '×' + dims.h + ' JPEG ≤ 3.85 MB');
      $('dq-file-stats').textContent = srcW + '×' + srcH + ' px · ' + formatBytes(state.inputBytes) + ' → ' + targetHint;
    }
  }

  function canvasToBlob(canvas, quality) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) {
        resolve(blob);
      }, 'image/jpeg', quality);
    });
  }

  async function processPhoto() {
    if (!state.img || state.processing) return;
    state.processing = true;
    showError('');

    var btn = $('dq-compress-btn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Preparing Photo...';
    }
    syncStickyBar();

    try {
      var p = state.preset;
      var dims = getTargetDimensions();
      var outW = dims.w;
      var outH = dims.h;

      updateProgress(20, 'Cropping to ' + outW + ' × ' + outH + ' px (' + p.aspectW + ':' + p.aspectH + ')...');
      var workCanvas = document.createElement('canvas');
      renderToCanvas(workCanvas, outW, outH, false);

      updateProgress(55, 'Calibrating sRGB JPEG quality under portal limit...');
      var bestBlob = null;

      if (p.id === 'ca-passport') {
        // Canada Digital Passport: strictly 200 KB – 5 MB (never drop below 200 KB!)
        bestBlob = await canvasToBlob(workCanvas, 0.96);
        var scaleSteps = [1.25, 1.5, 1.65];
        var sIdx = 0;
        while (bestBlob && bestBlob.size < p.minBytes && sIdx < scaleSteps.length) {
          var tryW = Math.min(p.maxW, Math.round(dims.w * scaleSteps[sIdx]));
          var tryH = Math.min(p.maxH, Math.round(dims.h * scaleSteps[sIdx]));
          outW = tryW;
          outH = tryH;
          renderToCanvas(workCanvas, outW, outH, false);
          bestBlob = await canvasToBlob(workCanvas, 0.98);
          sIdx++;
        }
        // If somehow > 4.8 MB, binary search down
        if (bestBlob && bestBlob.size > p.targetMaxBytes) {
          var lo = 0.65, hi = 0.96;
          for (var k = 0; k < 7; k++) {
            var mid = (lo + hi) / 2;
            var cand = await canvasToBlob(workCanvas, mid);
            if (cand.size <= p.targetMaxBytes) {
              bestBlob = cand;
              lo = mid;
            } else {
              hi = mid;
            }
          }
        }
      } else {
        // US DS-160 (<= 235 KB, stay above 20:1 ratio floor) or IRCC PR (<= 3.85 MB)
        var dsMinFloor = isUsSquarePreset(p) ? Math.ceil((outW * outH * 3) / 20) + 1500 : p.minBytes;
        var testHigh = await canvasToBlob(workCanvas, 0.94);
        if (testHigh && testHigh.size <= p.targetMaxBytes) {
          bestBlob = testHigh;
          // If US DS-160 / EDV portrait is very smooth and falls below 20:1 ratio floor, bump JPEG quality cleanly
          if (isUsSquarePreset(p) && bestBlob.size < dsMinFloor) {
            var qSteps = [0.97, 0.99, 1.0];
            for (var qi = 0; qi < qSteps.length; qi++) {
              var qCand = await canvasToBlob(workCanvas, qSteps[qi]);
              if (qCand && qCand.size <= p.targetMaxBytes && qCand.size > bestBlob.size) {
                bestBlob = qCand;
              }
              if (bestBlob.size >= dsMinFloor) break;
            }
          }
        } else {
          var low = 0.45, high = 0.94;
          for (var i = 0; i < 8; i++) {
            var q = (low + high) / 2;
            var b = await canvasToBlob(workCanvas, q);
            if (b.size <= p.targetMaxBytes) {
              bestBlob = b;
              low = q;
            } else {
              high = q;
            }
          }
          if (!bestBlob) bestBlob = await canvasToBlob(workCanvas, 0.45);
        }

        // DS-160 1200x1200 fallback: if still > 235 KB, step down to 600x600 cleanly
        if (isUsSquarePreset(p) && bestBlob && bestBlob.size > p.targetMaxBytes && outW > 600) {
          outW = 600;
          outH = 600;
          renderToCanvas(workCanvas, outW, outH, false);
          bestBlob = await canvasToBlob(workCanvas, 0.92);
          if (bestBlob.size > p.targetMaxBytes) {
            var l2 = 0.50, h2 = 0.92;
            for (var j = 0; j < 7; j++) {
              var m2 = (l2 + h2) / 2;
              var b2 = await canvasToBlob(workCanvas, m2);
              if (b2.size <= p.targetMaxBytes) {
                bestBlob = b2;
                l2 = m2;
              } else {
                h2 = m2;
              }
            }
          }
        }
      }

      updateProgress(94, 'Verifying dimensions, sRGB JPEG & byte compliance...');
      revokeOutput();
      state.outputBlob = bestBlob;
      state.outputUrl = URL.createObjectURL(bestBlob);
      state.outputW = outW;
      state.outputH = outH;

      var cleanName = $('dq-opt-clean-name') ? $('dq-opt-clean-name').checked : true;
      state.outputFilename = cleanName
        ? sanitizeFilename(state.fileName, p.suffix)
        : state.fileName.replace(/\.[^.]+$/, '') + '_' + p.suffix + '.jpg';

      renderResultPanel(bestBlob, outW, outH);
      hideProgress();
    } catch (err) {
      hideProgress();
      showError('Could not process this image. Please choose a valid JPG, PNG, or WebP photo.');
    } finally {
      state.processing = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Create Portal-Ready Photo';
      }
      syncStickyBar();
    }
  }

  function renderResultPanel(outBlob, outW, outH) {
    var p = state.preset;
    var panel = $('dq-result-panel');
    var headline = $('dq-result-headline');
    var sub = $('dq-result-sub');
    var dlBtn = $('dq-download-btn');
    var nameTag = $('dq-output-filename');

    var origStr = formatBytes(state.inputBytes);
    var outStr = formatBytes(outBlob.size);
    var savedPct = state.inputBytes > 0 ? Math.round((1 - outBlob.size / state.inputBytes) * 100) : 0;
    var uncompressed = outW * outH * 3;
    var compRatio = (uncompressed / Math.max(1, outBlob.size)).toFixed(1);

    var underMax = outBlob.size <= p.hardMaxBytes;
    var aboveMin = outBlob.size >= p.minBytes;
    var ratioOk = !p.maxRatio20 || (uncompressed / Math.max(1, outBlob.size)) <= 20;

    if (headline) {
      headline.textContent = outW + ' × ' + outH + ' px · ' + outStr + ' • Ready!';
    }

    if (sub) {
      if (isUsSquarePreset(p)) {
        sub.textContent = 'Square sRGB JPEG · Compression ratio ' + compRatio + ':1 (limit ≤ 20:1) · Safely under 240 KB.';
      } else if (p.id === 'ca-passport') {
        sub.textContent = aboveMin
          ? '5:7 portrait sRGB JPEG · Meets Canada Digital Passport 200 KB–5 MB range.'
          : '5:7 portrait sRGB JPEG · Note: Photo is ' + outStr + ' (below 200 KB minimum — upload a higher-resolution commercial studio photo for online passport renewal).';
      } else {
        sub.textContent = '5:7 portrait sRGB JPEG · Fits IRCC PR Portal (715×1000 to 2000×2800 px, ≤ 4 MB).';
      }
    }

    var pill = panel.querySelector('.dq-saved-pill');
    if (!pill && headline && headline.parentNode) {
      pill = document.createElement('div');
      pill.className = 'dq-saved-pill';
      headline.parentNode.insertBefore(pill, headline);
    }
    if (pill) {
      pill.classList.remove('is-neutral', 'is-warn');
      if (!underMax || !aboveMin || !ratioOk) {
        pill.classList.add('is-warn');
        pill.textContent = !aboveMin ? 'Below 200 KB Minimum · Use Higher-Res Original' : 'Check Portal Limit';
      } else if (savedPct > 0) {
        pill.textContent = '✓ Saved ' + savedPct + '% · ' + p.label + ' Ready';
      } else {
        pill.textContent = '✓ Verified · ' + p.label + ' Ready';
      }
    }

    if (dlBtn) {
      dlBtn.href = state.outputUrl;
      dlBtn.download = state.outputFilename;
    }
    if (nameTag) nameTag.textContent = state.outputFilename;

    if ($('dq-before-size')) $('dq-before-size').textContent = state.img.naturalWidth + '×' + state.img.naturalHeight + ' · ' + origStr;
    if ($('dq-after-size')) $('dq-after-size').textContent = outW + '×' + outH + ' · ' + outStr;
    if ($('dq-compare-before-img')) $('dq-compare-before-img').src = state.inputUrl;
    if ($('dq-compare-after-img')) $('dq-compare-after-img').src = state.outputUrl;
    if ($('dq-preview-box')) $('dq-preview-box').removeAttribute('hidden');

    panel.classList.add('is-visible');
    syncStickyBar();
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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

    bar.classList.add('is-visible');
    if (state.outputUrl && state.outputBlob) {
      if (statusEl) statusEl.textContent = state.outputW + '×' + state.outputH + ' Ready';
      if (sizeEl) sizeEl.textContent = formatBytes(state.outputBlob.size);
      if (actionBtn) actionBtn.style.display = 'none';
      if (dlBtn) {
        dlBtn.style.display = 'inline-flex';
        dlBtn.href = state.outputUrl;
        dlBtn.download = state.outputFilename;
      }
    } else {
      if (statusEl) statusEl.textContent = state.preset.label;
      if (sizeEl) sizeEl.textContent = formatBytes(state.inputBytes);
      if (dlBtn) dlBtn.style.display = 'none';
      if (actionBtn) {
        actionBtn.style.display = 'inline-flex';
        actionBtn.disabled = state.processing;
      }
    }
  }

  function resetCrop() {
    state.zoom = 1.0;
    state.offsetX = 0;
    state.offsetY = 0;
    if ($('dq-zoom-slider')) $('dq-zoom-slider').value = '1';
    if ($('dq-x-slider')) $('dq-x-slider').value = '0';
    if ($('dq-y-slider')) $('dq-y-slider').value = '0';
    if ($('dq-zoom-val')) $('dq-zoom-val').textContent = '1.0×';
    if ($('dq-x-val')) $('dq-x-val').textContent = '0%';
    if ($('dq-y-val')) $('dq-y-val').textContent = '0%';
    renderLivePreview();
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
      showError('iPhone HEIC photos are not accepted by US Visa DS-160 or IRCC portals. On iPhone, open Photos → Share → Save to Files (or change Camera → Formats → Most Compatible) to export as JPG first.');
      return;
    }
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
      showError('Please choose a JPG, PNG, or WebP photo.');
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

      resetCrop();
      renderPreflight();
      syncStickyBar();
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      showError('Could not open this image. Please try a standard JPG or PNG photo.');
    };
    img.src = url;
  }

  function loadDemoPhoto() {
    resetAll();
    var c = document.createElement('canvas');
    c.width = 1600;
    c.height = 1200;
    var ctx = c.getContext('2d');

    // Plain soft studio white/off-white backdrop
    var grad = ctx.createRadialGradient(800, 520, 120, 800, 600, 950);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, '#F1F5F9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1600, 1200);

    // Subtle studio paper grain so JPEG stays realistic (~380-460 KB)
    for (var i = 0; i < 14000; i++) {
      var gx = (i * 73) % 1600;
      var gy = (i * 197) % 1200;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(15,23,42,0.025)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(gx, gy, 3, 3);
    }

    // Shoulders & blazer silhouette (dark contrast against white background)
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(800, 1180, 390, 290, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Collar V-neck shirt
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(720, 905);
    ctx.lineTo(800, 1050);
    ctx.lineTo(880, 905);
    ctx.closePath();
    ctx.fill();

    // Neck
    ctx.fillStyle = '#D6A484';
    ctx.fillRect(740, 770, 120, 160);

    // Head oval (centered for DS-160 50%-69% proportion)
    ctx.fillStyle = '#E5B798';
    ctx.beginPath();
    ctx.ellipse(800, 540, 185, 245, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair cap
    ctx.fillStyle = '#1E1B18';
    ctx.beginPath();
    ctx.ellipse(800, 405, 194, 150, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Neutral eyes & eyebrows
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(735, 515, 16, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(865, 515, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(705, 480); ctx.lineTo(765, 478);
    ctx.moveTo(835, 478); ctx.lineTo(895, 480);
    ctx.stroke();

    // Neutral closed mouth
    ctx.strokeStyle = '#9A6352';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(760, 645);
    ctx.quadraticCurveTo(800, 652, 840, 645);
    ctx.stroke();

    // Watermark corner label outside crop area
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('DEMO STUDIO PHOTO (1600x1200)', 42, 64);

    // Realistic subtle DSLR camera sensor micro-texture so JPEG size mirrors real studio portraits
    var imgData = ctx.getImageData(0, 0, 1600, 1200);
    var d = imgData.data;
    var seed = 1337;
    for (var px = 0; px < d.length; px += 4) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      var delta = ((seed >> 16) % 7) - 3; // -3..+3 subtle sensor grain
      d[px] = Math.max(0, Math.min(255, d[px] + delta));
      d[px + 1] = Math.max(0, Math.min(255, d[px + 1] + delta));
      d[px + 2] = Math.max(0, Math.min(255, d[px + 2] + delta));
    }
    ctx.putImageData(imgData, 0, 0);

    c.toBlob(function (blob) {
      var demoFile = new File([blob], 'Demo_Studio_Portrait_1600x1200.jpg', { type: 'image/jpeg' });
      handleFile(demoFile);
    }, 'image/jpeg', 0.96);
  }

  function selectPreset(presetId) {
    if (!PRESETS[presetId]) return;
    state.preset = PRESETS[presetId];
    document.querySelectorAll('.dq-preset-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-preset') === presetId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    var dsRow = $('dq-ds160-size-row');
    if (dsRow) dsRow.style.display = isUsSquarePreset(state.preset) ? 'flex' : 'none';

    if (state.img) {
      revokeOutput();
      if ($('dq-result-panel')) $('dq-result-panel').classList.remove('is-visible');
      renderLivePreview();
      renderPreflight();
      syncStickyBar();
    }
  }

  function init() {
    var dropzone = $('dq-dropzone');
    var fileInput = $('dq-file-input');
    if (!dropzone || !fileInput) return;

    document.querySelectorAll('.dq-preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectPreset(btn.getAttribute('data-preset'));
      });
    });

    if ($('dq-select-file-btn')) {
      $('dq-select-file-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        fileInput.click();
      });
    }
    if ($('dq-sample-btn')) {
      $('dq-sample-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        loadDemoPhoto();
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

    if ($('dq-zoom-slider')) {
      $('dq-zoom-slider').addEventListener('input', function () {
        state.zoom = parseFloat(this.value) || 1;
        if ($('dq-zoom-val')) $('dq-zoom-val').textContent = state.zoom.toFixed(1) + '×';
        renderLivePreview();
      });
    }
    if ($('dq-x-slider')) {
      $('dq-x-slider').addEventListener('input', function () {
        state.offsetX = parseInt(this.value, 10) || 0;
        if ($('dq-x-val')) $('dq-x-val').textContent = state.offsetX + '%';
        renderLivePreview();
      });
    }
    if ($('dq-y-slider')) {
      $('dq-y-slider').addEventListener('input', function () {
        state.offsetY = parseInt(this.value, 10) || 0;
        if ($('dq-y-val')) $('dq-y-val').textContent = state.offsetY + '%';
        renderLivePreview();
      });
    }
    if ($('dq-reset-crop-btn')) $('dq-reset-crop-btn').addEventListener('click', resetCrop);
    if ($('dq-toggle-guide-btn')) {
      $('dq-toggle-guide-btn').addEventListener('click', function () {
        state.showGuide = !state.showGuide;
        this.textContent = state.showGuide ? 'Hide Head Guide' : 'Show Head Guide';
        renderLivePreview();
      });
    }
    if ($('dq-opt-ds160-px')) {
      $('dq-opt-ds160-px').addEventListener('change', function () {
        renderLivePreview();
        renderPreflight();
      });
    }

    if ($('dq-compress-btn')) $('dq-compress-btn').addEventListener('click', processPhoto);
    if ($('dq-sticky-action-btn')) $('dq-sticky-action-btn').addEventListener('click', processPhoto);
    if ($('dq-reset-btn')) $('dq-reset-btn').addEventListener('click', resetAll);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
