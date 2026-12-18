(function () {
  'use strict';

  var core = window.RootLocusCore;
  if (!core) throw new Error('RootLocusCore failed to load');

  var $ = function (id) { return document.getElementById(id); };
  var COLORS = {
    paper: '#fbf5e8',
    grid: 'rgba(23, 21, 18, 0.10)',
    gridStrong: 'rgba(23, 21, 18, 0.18)',
    axis: 'rgba(23, 21, 18, 0.74)',
    ink: '#171512',
    text: '#3f382f',
    textDim: '#7a6b58',
    branch: '#2563eb',
    branchInk: '#171512',
    pole: '#ef4444',
    zero: '#15803d',
    zeroFill: '#bff7cf',
    asym: '#ea580c',
    real: '#171512',
    realGlow: 'rgba(255, 217, 61, 0.74)',
    breakaway: '#f59e0b',
    crossing: '#a21caf',
    current: '#ffd93d',
    currentInk: '#171512'
  };

  var state = {
    mode: 'expr',
    system: null,
    locus: null,
    kMax: 5,
    autoKmax: true,
    K: 0,
    poles: [],
    stability: null,
    dominant: null,
    view: null,
    viewCustomized: false,
    plot: { x: 0, y: 0, w: 1, h: 1 },
    cssW: 0,
    cssH: 0,
    dpr: 1,
    hover: null,
    drag: null,
    busy: false,
    rafStatic: 0,
    rafDynamic: 0,
    hintTimer: 0,
    activeView: 'root',
    frequency: null,
    asymptote: null,
    nyquist: null,
    bodeRange: null,
    nyqView: null,
    nyqDrag: null,
    bodeSize: { w: 0, h: 0, dpr: 1 },
    nyqSize: { w: 0, h: 0, dpr: 1 }
  };

  var canvas, ctx, staticCanvas, staticCtx, plotWrap;
  var inputForm, exprInput, numInput, denInput, exprPane, coeffPane;
  var kmaxInput, kmaxHint, applyBtn, rangeApplyBtn, errorBox;
  var kNumber, kSlider, kMaxLabel, sliderMaxLabel, criticalKJump;
  var topK, topCritical, topBadge, infoK, stabilityBadge, stabilityDetail;
  var poleList, poleCount, dominantBox, systemInfo, systemLine;
  var emptyState, loadingState, plotHint, coords, resetViewBtn;
  var plotTitle, viewTabs, rootView, bodeView, nyquistView;
  var bodeWrap, bodeCanvas, bodeCtx, nyquistWrap, nyquistCanvas, nyquistCtx;
  var bodeSummary, nyquistSummary, bodeCoords, nyquistCoords;
  var zoomInBtn, zoomOutBtn, exportBtn;

  var DEFAULT_HINT = document.body && document.body.classList.contains('mobile-page')
    ? '单指拖动平移 · 点击轨迹选 K · 用 + / − 缩放 · 双击复位'
    : '滚轮缩放 · 拖动平移 · Shift + 拖动框选 · 双击复位 · 点击轨迹选取 K';

  /* --------------------------------------------------------------- utils */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function fmt(x, digits) {
    return core.formatNumber(x, digits == null ? 5 : digits);
  }

  function fmtK(x) {
    if (!isFinite(x)) return '—';
    return core.formatNumber(x, 7);
  }

  function clamp(x, lo, hi) {
    return Math.max(lo, Math.min(hi, x));
  }

  function isFiniteNumber(x) {
    return typeof x === 'number' && isFinite(x);
  }

  /* --------------------------------------------------------------- init */

  function init() {
    var bootParams = {};
    try {
      var query = new URLSearchParams(window.location.search);
      if (query.get('overlay') === '1') document.body.classList.add('overlay-mode');
      bootParams.expression = query.get('expression') || '';
      bootParams.K = query.get('K');
      bootParams.kMax = query.get('kMax');
    } catch (ignore) { /* very old browser */ }
    canvas = $('canvas');
    ctx = canvas.getContext('2d');
    staticCanvas = document.createElement('canvas');
    staticCtx = staticCanvas.getContext('2d');
    plotWrap = $('plotWrap');

    inputForm = $('inputForm');
    exprInput = $('exprInput');
    numInput = $('numInput');
    denInput = $('denInput');
    exprPane = $('exprPane');
    coeffPane = $('coeffPane');
    kmaxInput = $('kmaxInput');
    kmaxHint = $('kmaxHint');
    applyBtn = $('applyBtn');
    rangeApplyBtn = $('rangeApplyBtn');
    errorBox = $('errorBox');
    kNumber = $('kNumber');
    kSlider = $('kSlider');
    kMaxLabel = $('kMaxLabel');
    sliderMaxLabel = $('sliderMaxLabel');
    criticalKJump = $('criticalKJump');
    topK = $('topK');
    topCritical = $('topCritical');
    topBadge = $('topBadge');
    infoK = $('infoK');
    stabilityBadge = $('stabilityBadge');
    stabilityDetail = $('stabilityDetail');
    poleList = $('poleList');
    poleCount = $('poleCount');
    dominantBox = $('dominantBox');
    systemInfo = $('systemInfo');
    systemLine = $('systemLine');
    emptyState = $('emptyState');
    loadingState = $('loadingState');
    plotHint = $('plotHint');
    coords = $('coords');
    resetViewBtn = $('resetViewBtn');
    zoomInBtn = $('zoomInBtn');
    zoomOutBtn = $('zoomOutBtn');
    exportBtn = $('exportBtn');

    plotTitle = $('plotTitle');
    viewTabs = document.querySelectorAll('.view-tab');
    rootView = $('rootView');
    bodeView = $('bodeView');
    nyquistView = $('nyquistView');
    bodeWrap = $('bodeWrap');
    bodeCanvas = $('bodeCanvas');
    bodeCtx = bodeCanvas ? bodeCanvas.getContext('2d') : null;
    nyquistWrap = $('nyquistWrap');
    nyquistCanvas = $('nyquistCanvas');
    nyquistCtx = nyquistCanvas ? nyquistCanvas.getContext('2d') : null;
    bodeSummary = $('bodeSummary');
    nyquistSummary = $('nyquistSummary');
    bodeCoords = $('bodeCoords');
    nyquistCoords = $('nyquistCoords');

    bindUI();
    bindViewUI();
    setMode('expr');
    setupCanvas();
    setupFrequencyCanvases();

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () {
        setupCanvas();
        setupFrequencyCanvases();
      });
      ro.observe(plotWrap);
      if (bodeWrap) ro.observe(bodeWrap);
      if (nyquistWrap) ro.observe(nyquistWrap);
    }
    window.addEventListener('resize', function () {
      setupCanvas();
      setupFrequencyCanvases();
    });

    setupCanvas();
    emptyState.hidden = false;

    var initialK = 0;
    if (bootParams.expression) {
      setMode('expr');
      exprInput.value = bootParams.expression;
    }
    if (bootParams.kMax !== null && bootParams.kMax !== undefined && bootParams.kMax !== '') {
      kmaxInput.value = bootParams.kMax;
    }
    if (bootParams.K !== null && bootParams.K !== undefined && bootParams.K !== '') {
      var parsedK = Number(bootParams.K);
      if (isFinite(parsedK) && parsedK >= 0) initialK = parsedK;
    }
    applyInput({ initialK: initialK });
  }

  function bindUI() {
    document.querySelectorAll('.mode-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMode(btn.getAttribute('data-mode'));
        if (state.mode === 'expr') exprInput.focus();
        else numInput.focus();
      });
    });

    document.querySelectorAll('.example-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        loadExample(btn);
      });
    });

    inputForm.addEventListener('submit', function (event) {
      event.preventDefault();
      applyInput({});
    });

    kmaxInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        applyInput({ preserveK: true });
      }
    });
    rangeApplyBtn.addEventListener('click', function () {
      applyInput({ preserveK: true });
    });

    kSlider.addEventListener('input', function () {
      var t = Number(kSlider.value) / 10000;
      var K = state.kMax * Math.pow(t, 3);
      // Updating K is cheap even for a 6th-order system; doing it
      // synchronously keeps the numeric readout live while rAF is coalescing
      // the canvas repaint.
      setK(K, { fromSlider: true });
    });

    criticalKJump.addEventListener('click', function () {
      jumpToCritical();
    });

    kNumber.addEventListener('change', function () {
      commitKNumber();
    });
    kNumber.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        commitKNumber();
        kNumber.blur();
      }
    });

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', function (event) {
      event.preventDefault();
      resetView();
    });

    zoomInBtn.addEventListener('click', function () { zoomActiveView(0.8); });
    zoomOutBtn.addEventListener('click', function () { zoomActiveView(1.25); });
    resetViewBtn.addEventListener('click', resetActiveView);
    exportBtn.addEventListener('click', exportActivePng);

    if (bodeCanvas) {
      bodeCanvas.addEventListener('wheel', onBodeWheel, { passive: false });
      bodeCanvas.addEventListener('pointermove', onBodePointerMove);
      bodeCanvas.addEventListener('pointerleave', function () {
        if (bodeCoords) bodeCoords.textContent = 'ω —';
      });
    }
    if (nyquistCanvas) {
      nyquistCanvas.addEventListener('wheel', onNyquistWheel, { passive: false });
      nyquistCanvas.addEventListener('pointerdown', onNyquistPointerDown);
      nyquistCanvas.addEventListener('pointermove', onNyquistPointerMove);
      nyquistCanvas.addEventListener('pointerup', onNyquistPointerUp);
      nyquistCanvas.addEventListener('pointercancel', onNyquistPointerUp);
      nyquistCanvas.addEventListener('pointerleave', function () {
        if (!state.nyqDrag && nyquistCoords) nyquistCoords.textContent = 'Re —   Im —';
      });
      nyquistCanvas.addEventListener('dblclick', function (event) {
        event.preventDefault();
        fitNyquist();
        drawNyquist();
      });
    }

    window.__RLS__ = {
      get snapshot() {
        return {
          mode: state.mode,
          activeView: state.activeView,
          K: state.K,
          kMax: state.kMax,
          autoKmax: state.autoKmax,
          system: state.system,
          frequency: state.frequency ? {
            logMin: state.frequency.logMin,
            logMax: state.frequency.logMax,
            margins: state.frequency.margins,
            type: state.frequency.type
          } : null,
          nyquist: state.nyquist ? {
            bounds: state.nyquist.bounds,
            clipped: state.nyquist.clipped,
            clipLimit: state.nyquist.clipLimit
          } : null,
          poles: state.poles,
          stability: state.stability,
          dominant: state.dominant,
          polesCount: state.poles.length,
          view: state.view ? { cx: state.view.cx, cy: state.view.cy, upp: state.view.upp } : null,
          locus: state.locus ? {
            poles: state.locus.poles,
            zeros: state.locus.zeros,
            relativeDegree: state.locus.relativeDegree,
            asymptotes: state.locus.asymptotes,
            realSegments: state.locus.realSegments,
            breakaways: state.locus.breakaways,
            crossings: state.locus.crossings,
            critical: state.locus.critical,
            kMax: state.locus.kMax,
            bounds: state.locus.bounds,
            branchCount: state.locus.branches.length,
            sampleCount: state.locus.branches[0] ? state.locus.branches[0].length : 0
          } : null
        };
      },
      setK: function (K) { setK(K); },
      setView: function (view) { setActiveView(view); },
      exportActivePng: exportActivePng,
      resetView: resetView,
      worldToScreen: function (re, im) { return worldToScreen(re, im); },
      plotRect: function () { return { x: state.plot.x, y: state.plot.y, w: state.plot.w, h: state.plot.h }; }
    };
  }

  /* ------------------------------------------------------- view switching */

  function bindViewUI() {
    viewTabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActiveView(btn.getAttribute('data-view'));
      });
    });
    updateViewTitle();
  }

  function setActiveView(view) {
    if (view !== 'bode' && view !== 'nyquist') view = 'root';
    state.activeView = view;
    state.nyqDrag = null;
    viewTabs.forEach(function (btn) {
      var active = btn.getAttribute('data-view') === view;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (rootView) rootView.hidden = view !== 'root';
    if (bodeView) bodeView.hidden = view !== 'bode';
    if (nyquistView) nyquistView.hidden = view !== 'nyquist';
    updateViewTitle();

    if (view === 'root') {
      setupCanvas();
      if (state.locus) drawStatic();
      if (state.poles) drawDynamic();
    } else {
      setupFrequencyCanvases();
      drawActiveFrequency();
    }
  }

  function updateViewTitle() {
    if (!plotTitle) return;
    if (state.activeView === 'bode') plotTitle.textContent = '伯德图 · Bode';
    else if (state.activeView === 'nyquist') plotTitle.textContent = '奈氏图 · Nyquist';
    else plotTitle.textContent = 's 平面根轨迹';
  }

  function setupFrequencyCanvases() {
    if (bodeWrap && bodeCanvas && bodeCtx) {
      prepareFrequencyCanvas(bodeWrap, bodeCanvas, bodeCtx, 'bodeSize');
    }
    if (nyquistWrap && nyquistCanvas && nyquistCtx) {
      prepareFrequencyCanvas(nyquistWrap, nyquistCanvas, nyquistCtx, 'nyqSize');
    }
    if (state.activeView === 'bode') drawBode();
    else if (state.activeView === 'nyquist') drawNyquist();
  }

  function prepareFrequencyCanvas(wrap, canvas, context, sizeKey) {
    if (!wrap || !canvas || !context) return null;
    var rect = wrap.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return null;
    var w = Math.max(280, Math.floor(rect.width));
    var h = Math.max(240, Math.floor(rect.height));
    var dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    state[sizeKey] = { w: w, h: h, dpr: dpr };
    return { w: w, h: h, dpr: dpr };
  }

  function drawActiveFrequency() {
    if (state.activeView === 'bode') drawBode();
    else if (state.activeView === 'nyquist') drawNyquist();
  }

  function zoomActiveView(factor) {
    if (state.activeView === 'root') {
      zoomAtCenter(factor);
      return;
    }
    if (state.activeView === 'bode') {
      if (!state.frequency) return;
      var range = currentBodeRange();
      var center = (range.logMin + range.logMax) / 2;
      var half = (range.logMax - range.logMin) / 2 * factor;
      var dataHalf = (state.frequency.logMax - state.frequency.logMin) / 2;
      half = clamp(half, 0.12, dataHalf);
      state.bodeRange = { logMin: center - half, logMax: center + half };
      drawBode();
      return;
    }
    if (!state.nyqView) fitNyquist();
    if (!state.nyqView) return;
    state.nyqView.upp = clamp(state.nyqView.upp * factor, 1e-8, 1e8);
    drawNyquist();
  }

  function resetActiveView() {
    if (state.activeView === 'root') {
      resetView();
      return;
    }
    if (state.activeView === 'bode') {
      state.bodeRange = null;
      drawBode();
      return;
    }
    state.nyqView = null;
    fitNyquist();
    drawNyquist();
  }

  function exportActivePng() {
    var target = state.activeView === 'bode' ? bodeCanvas
      : state.activeView === 'nyquist' ? nyquistCanvas : canvas;
    if (!target) return;
    try {
      var label = state.activeView === 'bode' ? 'bode'
        : state.activeView === 'nyquist' ? 'nyquist' : 'root-locus';
      var stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      var link = document.createElement('a');
      link.download = label + '-' + stamp + '.png';
      link.href = target.toDataURL('image/png');
      link.click();
      flashActiveHint('图像已导出为 PNG');
    } catch (err) {
      flashActiveHint('导出失败：' + (err && err.message ? err.message : String(err)));
    }
  }

  function activeHintNode() {
    if (state.activeView === 'bode') return $('bodeHint');
    if (state.activeView === 'nyquist') return $('nyquistHint');
    return plotHint;
  }

  function flashActiveHint(text) {
    var node = activeHintNode();
    if (!node) return;
    node.textContent = text;
    node.classList.add('is-flash');
    if (state.hintTimer) clearTimeout(state.hintTimer);
    state.hintTimer = setTimeout(function () {
      if (node === plotHint) node.textContent = DEFAULT_HINT;
      else if (node === $('bodeHint')) node.textContent = '渐近幅频折线 · 精确相位 · 开环 G(jω)，不含 K';
      else if (node === $('nyquistHint')) node.textContent = '实线 ω: 0 → ∞ · 虚线 ω: 0 → −∞ · 开环 G(jω)，不含 K';
      node.classList.remove('is-flash');
      state.hintTimer = 0;
    }, 3000);
  }

  /* ----------------------------------------------------- frequency summary */

  function updateFrequencyUi() {
    renderBodeSummary();
    renderNyquistSummary();
  }

  function freqChip(label, value, cls) {
    var node = el('span', 'freq-chip' + (cls ? ' ' + cls : ''));
    node.appendChild(el('span', null, label));
    node.appendChild(el('b', null, value));
    return node;
  }

  function fmtFreq(w) {
    if (w === null || w === undefined || !isFinite(w)) return '—';
    if (w !== 0 && (Math.abs(w) >= 1e4 || Math.abs(w) < 1e-3)) return w.toExponential(2);
    return fmt(w, 4);
  }

  function frequencyTypeText(data) {
    if (!data) return '开环 G(jω)，不含 K';
    var type = Number(data.type) || 0;
    if (type > 0) return '开环 G(jω) · 不含 K · 含 ' + type + ' 个积分环节';
    if (type < 0) return '开环 G(jω) · 不含 K · 含 ' + Math.abs(type) + ' 个微分环节';
    return '开环 G(jω) · 不含 K';
  }

  function renderBodeSummary() {
    if (!bodeSummary) return;
    clearNode(bodeSummary);
    var data = state.frequency;
    if (!data) return;
    var m = data.margins;
    var asym = state.asymptote;
    bodeSummary.appendChild(freqChip('模型', '开环 G(jω)，不含 K'));
    bodeSummary.appendChild(freqChip('ω 范围', fmtFreq(10 ** data.logMin) + ' – ' + fmtFreq(10 ** data.logMax) + ' rad/s'));
    if (asym) {
      bodeSummary.appendChild(freqChip('低频增益', fmt(asym.l1, 4) + ' dB'));
      bodeSummary.appendChild(freqChip('低频斜率', fmt(asym.lowSlope === 0 ? 0 : asym.lowSlope, 3) + ' dB/dec'));
      bodeSummary.appendChild(freqChip(
        '转折频率',
        asym.corners.length ? asym.corners.map(function (corner) { return fmtFreq(corner.omega); }).join(' / ') : '无'
      ));
      bodeSummary.appendChild(freqChip(
        '斜率序列',
        asym.slopes.map(function (segment) { return fmt(segment.slope === 0 ? 0 : segment.slope, 3); }).join(' → ') + ' dB/dec'
      ));
    }
    bodeSummary.appendChild(freqChip('穿越频率 ωc', m.gainCrossover ? fmtFreq(m.gainCrossover) + ' rad/s' : '无'));
    bodeSummary.appendChild(freqChip(
      '相位裕度 PM',
      m.phaseMarginDeg === null ? '—' : fmt(m.phaseMarginDeg, 4) + '°',
      m.phaseMarginDeg !== null && m.phaseMarginDeg < 0 ? 'is-bad' : 'is-good'
    ));
    bodeSummary.appendChild(freqChip('相位穿越 ωpc', m.phaseCrossover ? fmtFreq(m.phaseCrossover) + ' rad/s' : '无'));
    bodeSummary.appendChild(freqChip(
      '幅值裕度 GM',
      m.gainMarginDb === null ? '∞' : fmt(m.gainMarginDb, 4) + ' dB',
      m.gainMarginDb !== null && m.gainMarginDb < 0 ? 'is-bad' : 'is-good'
    ));
  }

  function renderNyquistSummary() {
    if (!nyquistSummary) return;
    clearNode(nyquistSummary);
    var data = state.nyquist;
    if (!data) return;
    nyquistSummary.appendChild(freqChip('模型', '开环 G(jω)，不含 K'));
    nyquistSummary.appendChild(freqChip('频率范围', '0 – ' + fmtFreq(data.omegaMax) + ' rad/s'));
    nyquistSummary.appendChild(freqChip('临界点', '(-1, 0)'));
    nyquistSummary.appendChild(freqChip('曲线', data.clipped ? '低频大增益段已截断' : '完整显示'));
    if (data.clipped) nyquistSummary.appendChild(freqChip('显示半径', '|G| ≤ ' + fmt(data.clipLimit, 3)));
  }

  /* -------------------------------------------------------------- Bode draw */

  function currentBodeRange() {
    var data = state.frequency;
    if (!data) return { logMin: -2, logMax: 2 };
    if (!state.bodeRange) state.bodeRange = { logMin: data.logMin, logMax: data.logMax };
    return state.bodeRange;
  }

  function drawBode() {
    if (!state.frequency || !bodeCtx || state.activeView !== 'bode') return;
    var size = state.bodeSize;
    if (!size.w || !size.h) return;
    var w = size.w, h = size.h;
    var s = bodeCtx;
    s.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    s.clearRect(0, 0, w, h);
    drawFrequencyPaper(s, w, h);

    var compact = w < 560;
    var margin = compact
      ? { left: 43, right: 13, top: 24, bottom: 42 }
      : { left: 58, right: 20, top: 25, bottom: 42 };
    var gap = compact ? 19 : 24;
    var usableH = h - margin.top - margin.bottom - gap;
    var magRect = {
      x: margin.left, y: margin.top,
      w: Math.max(80, w - margin.left - margin.right),
      h: Math.max(100, usableH * 0.55)
    };
    var phaseRect = {
      x: margin.left, y: magRect.y + magRect.h + gap,
      w: magRect.w, h: Math.max(80, usableH - magRect.h)
    };

    var data = state.frequency;
    var range = currentBodeRange();
    var logMin = range.logMin, logMax = range.logMax;
    if (!(logMax > logMin)) { logMin = data.logMin; logMax = data.logMax; }
    var visible = [];
    for (var i = 0; i < data.logOmega.length; i++) {
      if (data.logOmega[i] >= logMin - 1e-9 && data.logOmega[i] <= logMax + 1e-9) visible.push(i);
    }
    if (!visible.length) visible = data.logOmega.map(function (_, index) { return index; });

    var magValues = [], phaseValues = [];
    visible.forEach(function (index) {
      magValues.push(data.magDb[index]);
      phaseValues.push(data.phaseDeg[index]);
    });
    var asym = state.asymptote;
    if (asym) {
      asym.points.forEach(function (point) {
        var lg = Math.log10(point.omega);
        if (lg >= logMin - 1e-9 && lg <= logMax + 1e-9) magValues.push(point.db);
      });
    }
    var magRange = niceRange(magValues, 0, 6, -240);
    var phaseRange = niceRange(phaseValues, -180, 6, -720);

    function xForLog(lg) { return magRect.x + (lg - logMin) / (logMax - logMin) * magRect.w; }
    function yForMag(value) { return magRect.y + (magRange.max - value) / (magRange.max - magRange.min) * magRect.h; }
    function yForPhase(value) { return phaseRect.y + (phaseRange.max - value) / (phaseRange.max - phaseRange.min) * phaseRect.h; }

    drawFreqPanelGrid(s, magRect, magRange, 'dB');
    drawFreqPanelGrid(s, phaseRect, phaseRange, '°');
    drawFreqLogTicks(s, magRect, phaseRect, logMin, logMax);
    drawBodeReferenceAxes(s, magRect, phaseRect, xForLog, yForMag, yForPhase,
      logMin, logMax, magRange, phaseRange);

    s.save();
    s.beginPath();
    s.rect(magRect.x, magRect.y, magRect.w, magRect.h);
    s.clip();
    drawExactMagnitude(s, visible, data.magDb, xForLog, yForMag);
    if (asym) drawBodeAsymptote(s, asym, magRect, phaseRect, xForLog, yForMag, logMin, logMax);
    s.restore();

    s.save();
    s.beginPath();
    s.rect(phaseRect.x, phaseRect.y, phaseRect.w, phaseRect.h);
    s.clip();
    drawFreqSeries(s, visible, data.phaseDeg, xForLog, yForPhase, COLORS.asym);
    s.restore();

    if (asym) drawBodeCornerMarkers(s, asym, magRect, phaseRect, xForLog, yForMag, logMin, logMax);
    drawBodeCrossovers(s, data, magRect, phaseRect, xForLog, yForMag, yForPhase, logMin, logMax);

    s.strokeStyle = COLORS.ink;
    s.lineWidth = 2.5;
    s.strokeRect(magRect.x, magRect.y, magRect.w, magRect.h);
    s.strokeRect(phaseRect.x, phaseRect.y, phaseRect.w, phaseRect.h);

    s.fillStyle = COLORS.ink;
    s.font = '900 10px ' + monoFont();
    s.textAlign = 'left';
    s.textBaseline = 'bottom';
    s.fillText('幅值 |G| / dB', magRect.x + 2, magRect.y - 6);
    s.fillText('相位 ∠G / °', phaseRect.x + 2, phaseRect.y - 6);
    s.textAlign = 'right';
    s.textBaseline = 'bottom';
    s.fillText('ω / (rad/s)', phaseRect.x + phaseRect.w, phaseRect.y + phaseRect.h + 32);
    s.fillStyle = COLORS.textDim;
    s.font = '700 9px ' + monoFont();
    s.textAlign = 'right';
    s.textBaseline = 'top';
    s.fillText(frequencyTypeText(state.frequency), magRect.x + magRect.w, 4);
  }

  function niceRange(values, include, targetTicks, hardMin) {
    var min = Infinity, max = -Infinity;
    values.forEach(function (value) {
      if (!isFinite(value)) return;
      if (value < min) min = value;
      if (value > max) max = value;
    });
    if (!isFinite(min) || !isFinite(max)) { min = -1; max = 1; }
    if (include !== null && include !== undefined) {
      min = Math.min(min, include);
      max = Math.max(max, include);
    }
    if (hardMin !== undefined) min = Math.max(min, hardMin);
    if (max - min < 1e-6) { min -= 1; max += 1; }
    var pad = (max - min) * 0.08;
    min -= pad; max += pad;
    var step = niceStep((max - min) / targetTicks);
    var lo = Math.floor(min / step) * step;
    var hi = Math.ceil(max / step) * step;
    return { min: lo, max: hi, step: step };
  }

  function drawFreqPanelGrid(s, rect, range, unit) {
    s.save();
    s.beginPath();
    s.rect(rect.x, rect.y, rect.w, rect.h);
    s.clip();
    s.strokeStyle = 'rgba(23, 21, 18, 0.14)';
    s.lineWidth = 1.1;
    for (var value = range.min; value <= range.max + range.step * 1e-9; value += range.step) {
      var y = rect.y + (range.max - value) / (range.max - range.min) * rect.h;
      s.beginPath();
      s.moveTo(rect.x, y);
      s.lineTo(rect.x + rect.w, y);
      s.stroke();
    }
    s.restore();
    s.fillStyle = COLORS.textDim;
    s.font = '700 8.5px ' + monoFont();
    s.textAlign = 'right';
    s.textBaseline = 'middle';
    for (var v = range.min; v <= range.max + range.step * 1e-9; v += range.step) {
      var sy = rect.y + (range.max - v) / (range.max - range.min) * rect.h;
      if (sy < rect.y - 1 || sy > rect.y + rect.h + 1) continue;
      s.fillText(fmt(v, 3) + unit, rect.x - 6, sy);
    }
  }

  function drawFreqLogTicks(s, magRect, phaseRect, logMin, logMax) {
    s.save();
    s.strokeStyle = 'rgba(23, 21, 18, 0.14)';
    s.lineWidth = 1.1;
    var decades = [];
    for (var l = Math.ceil(logMin); l <= Math.floor(logMax); l++) decades.push(l);
    decades.forEach(function (l) {
      var x = magRect.x + (l - logMin) / (logMax - logMin) * magRect.w;
      s.beginPath();
      s.moveTo(x, magRect.y);
      s.lineTo(x, magRect.y + magRect.h);
      s.moveTo(x, phaseRect.y);
      s.lineTo(x, phaseRect.y + phaseRect.h);
      s.stroke();
    });
    s.fillStyle = COLORS.textDim;
    s.font = '700 8.5px ' + monoFont();
    s.textAlign = 'center';
    s.textBaseline = 'top';
    var minGap = 34;
    var lastX = -999;
    decades.forEach(function (l) {
      var x = magRect.x + (l - logMin) / (logMax - logMin) * magRect.w;
      if (x - lastX < minGap) return;
      var value = 10 ** l;
      var labelX = clamp(x, magRect.x + 15, magRect.x + magRect.w - 15);
      s.fillText(fmtFreq(value), labelX, phaseRect.y + phaseRect.h + 8);
      lastX = x;
    });
    s.restore();
  }

  function drawBodeReferenceAxes(s, magRect, phaseRect, xForLog, yForMag, yForPhase,
    logMin, logMax, magRange, phaseRange) {
    var axisLog = 0;
    if (axisLog < logMin || axisLog > logMax) {
      axisLog = Math.ceil(logMin);
      if (axisLog > logMax) axisLog = (logMin + logMax) / 2;
    }
    var axisX = xForLog(axisLog);
    var hasZeroDb = magRange.min <= 0 && magRange.max >= 0;
    var phaseAxis = (phaseRange.min <= 0 && phaseRange.max >= 0) ? 0
      : (phaseRange.min <= -180 && phaseRange.max >= -180) ? -180
      : (phaseRange.min + phaseRange.max) / 2;
    var hasPhaseAxis = phaseRange.min <= phaseAxis && phaseRange.max >= phaseAxis;

    s.save();
    s.strokeStyle = 'rgba(23, 21, 18, 0.76)';
    s.lineWidth = 2.1;
    s.beginPath();
    s.moveTo(axisX, magRect.y);
    s.lineTo(axisX, magRect.y + magRect.h);
    s.moveTo(axisX, phaseRect.y);
    s.lineTo(axisX, phaseRect.y + phaseRect.h);
    s.stroke();

    if (hasZeroDb) {
      var zeroY = yForMag(0);
      s.beginPath();
      s.moveTo(magRect.x, zeroY);
      s.lineTo(magRect.x + magRect.w, zeroY);
      s.stroke();
    }
    if (hasPhaseAxis) {
      var phaseY = yForPhase(phaseAxis);
      s.beginPath();
      s.moveTo(phaseRect.x, phaseY);
      s.lineTo(phaseRect.x + phaseRect.w, phaseY);
      s.stroke();
    }
    s.restore();

    s.save();
    s.fillStyle = COLORS.ink;
    s.font = '800 8.5px ' + monoFont();
    s.textAlign = 'left';
    s.textBaseline = 'bottom';
    if (hasZeroDb) s.fillText('0 dB', magRect.x + 5, yForMag(0) - 3);
    if (hasPhaseAxis) {
      s.fillText(phaseAxis === 0 ? '0°' : fmt(phaseAxis, 4) + '°',
        phaseRect.x + 5, yForPhase(phaseAxis) - 3);
    }
    s.textAlign = 'left';
    s.textBaseline = 'bottom';
    s.fillText(axisLog === 0 ? 'ω=1' : 'ω=' + fmtFreq(10 ** axisLog),
      Math.min(axisX + 4, magRect.x + magRect.w - 42), magRect.y + magRect.h - 6);
    s.restore();

    if (hasZeroDb) {
      s.save();
      s.fillStyle = COLORS.ink;
      s.beginPath();
      s.arc(axisX, yForMag(0), 2.6, 0, Math.PI * 2);
      s.fill();
      s.restore();
    }
  }

  function drawFreqSeries(s, indices, values, xForLog, yFor, color) {
    var path = function () {
      s.beginPath();
      var started = false;
      indices.forEach(function (index) {
        var value = values[index];
        if (!isFinite(value)) { started = false; return; }
        var x = xForLog(state.frequency.logOmega[index]);
        var y = yFor(value);
        if (!started) { s.moveTo(x, y); started = true; }
        else s.lineTo(x, y);
      });
    };
    s.lineJoin = 'round';
    s.lineCap = 'round';
    path();
    s.strokeStyle = COLORS.ink;
    s.lineWidth = 5.4;
    s.stroke();
    path();
    s.strokeStyle = color;
    s.lineWidth = 3.7;
    s.stroke();
  }

  function drawExactMagnitude(s, indices, values, xForLog, yFor) {
    s.save();
    s.setLineDash([4, 4]);
    s.lineJoin = 'round';
    s.lineCap = 'round';
    s.strokeStyle = '#8b8175';
    s.lineWidth = 1.4;
    s.beginPath();
    var started = false;
    indices.forEach(function (index) {
      var value = values[index];
      if (!isFinite(value)) { started = false; return; }
      var x = xForLog(state.frequency.logOmega[index]);
      var y = yFor(value);
      if (!started) { s.moveTo(x, y); started = true; }
      else s.lineTo(x, y);
    });
    s.stroke();
    s.restore();
  }

  function drawBodeAsymptote(s, asym, magRect, phaseRect, xForLog, yForMag, logMin, logMax) {
    var points = asym.points.filter(function (point) {
      return point.omega > 0 && isFinite(point.db);
    });
    if (points.length < 2) return;
    var drawPath = function () {
      s.beginPath();
      points.forEach(function (point, index) {
        var x = xForLog(Math.log10(point.omega));
        var y = yForMag(point.db);
        if (index === 0) s.moveTo(x, y);
        else s.lineTo(x, y);
      });
    };
    s.save();
    s.lineJoin = 'round';
    s.lineCap = 'round';
    drawPath();
    s.strokeStyle = COLORS.ink;
    s.lineWidth = 5.6;
    s.stroke();
    drawPath();
    s.strokeStyle = COLORS.branch;
    s.lineWidth = 3.7;
    s.stroke();
    s.restore();
  }

  function drawBodeCornerMarkers(s, asym, magRect, phaseRect, xForLog, yForMag, logMin, logMax) {
    if (!asym.corners.length) return;
    var labelYs = [magRect.y + 12, magRect.y + 25];
    var cornerColor = '#0f766e';
    asym.corners.forEach(function (corner, index) {
      var lg = Math.log10(corner.omega);
      if (lg < logMin || lg > logMax) return;
      var x = xForLog(lg);
      var point = nearestAsymptotePoint(asym.points, corner.omega);
      var y = yForMag(point ? point.db : 0);
      s.save();
      s.setLineDash([4, 5]);
      s.strokeStyle = cornerColor;
      s.lineWidth = 1.5;
      s.beginPath();
      s.moveTo(x, magRect.y);
      s.lineTo(x, magRect.y + magRect.h);
      s.moveTo(x, phaseRect.y);
      s.lineTo(x, phaseRect.y + phaseRect.h);
      s.stroke();
      s.setLineDash([]);
      s.fillStyle = cornerColor;
      s.strokeStyle = COLORS.ink;
      s.lineWidth = 1.6;
      s.beginPath();
      s.moveTo(x, y - 5);
      s.lineTo(x + 5, y);
      s.lineTo(x, y + 5);
      s.lineTo(x - 5, y);
      s.closePath();
      s.fill();
      s.stroke();
      var prefix = corner.kind === 'zero' ? 'Z'
        : corner.kind === 'complex-zero' ? 'Z×2'
        : corner.kind === 'complex-pole' ? 'P×2' : 'P';
      var label = prefix + ' ω=' + fmtFreq(corner.omega);
      s.fillStyle = cornerColor;
      s.font = '800 8.5px ' + monoFont();
      s.textAlign = 'left';
      s.textBaseline = 'top';
      s.fillText(label, Math.min(x + 4, magRect.x + magRect.w - 70), labelYs[index % labelYs.length]);
      s.restore();
    });
  }

  function nearestAsymptotePoint(points, omega) {
    var best = null, bestDistance = Infinity;
    for (var i = 0; i < points.length; i++) {
      var distance = Math.abs(Math.log10(points[i].omega) - Math.log10(omega));
      if (distance < bestDistance) { bestDistance = distance; best = points[i]; }
    }
    return best;
  }

  function drawBodeCrossovers(s, data, magRect, phaseRect, xForLog, yForMag, yForPhase, logMin, logMax) {
    var crossovers = [
      { value: data.margins.gainCrossover, color: COLORS.crossing, label: 'ωc' },
      { value: data.margins.phaseCrossover, color: COLORS.asym, label: 'ωpc' }
    ];
    crossovers.forEach(function (item) {
      if (item.value === null || item.value <= 0) return;
      var lg = Math.log10(item.value);
      if (lg < logMin || lg > logMax) return;
      var x = xForLog(lg);
      s.save();
      s.setLineDash([5, 5]);
      s.strokeStyle = item.color;
      s.lineWidth = 1.6;
      s.beginPath();
      s.moveTo(x, magRect.y);
      s.lineTo(x, magRect.y + magRect.h);
      s.moveTo(x, phaseRect.y);
      s.lineTo(x, phaseRect.y + phaseRect.h);
      s.stroke();
      s.setLineDash([]);
      s.fillStyle = item.color;
      s.font = '900 9px ' + monoFont();
      s.textAlign = 'left';
      s.textBaseline = 'top';
      s.fillText(item.label, Math.min(x + 4, magRect.x + magRect.w - 22), magRect.y + 4);
      s.restore();
    });
  }

  /* ----------------------------------------------------------- Nyquist draw */

  function nyquistPlotRect() {
    var size = state.nyqSize;
    if (!size.w || !size.h) return null;
    var margin = { left: 50, right: 22, top: 22, bottom: 38 };
    var availableW = size.w - margin.left - margin.right;
    var availableH = size.h - margin.top - margin.bottom;
    var side = Math.max(180, Math.min(availableW, availableH));
    return {
      x: margin.left + Math.max(0, (availableW - side) / 2),
      y: margin.top + Math.max(0, (availableH - side) / 2),
      w: side,
      h: side
    };
  }

  function fitNyquist() {
    var data = state.nyquist;
    var plot = nyquistPlotRect();
    if (!data || !plot) return;
    var b = data.bounds;
    var spanX = Math.max(1e-6, b.xMax - b.xMin);
    var spanY = Math.max(1e-6, b.yMax - b.yMin);
    var upp = Math.max(spanX / plot.w, spanY / plot.h) * 1.1;
    state.nyqView = {
      cx: (b.xMin + b.xMax) / 2,
      cy: (b.yMin + b.yMax) / 2,
      upp: clamp(upp, 1e-9, 1e9)
    };
  }

  function nyquistToScreen(re, im) {
    var p = nyquistPlotRect();
    var v = state.nyqView;
    return {
      x: p.x + p.w / 2 + (re - v.cx) / v.upp,
      y: p.y + p.h / 2 - (im - v.cy) / v.upp
    };
  }

  function drawNyquist() {
    if (!state.nyquist || !nyquistCtx || state.activeView !== 'nyquist') return;
    var size = state.nyqSize;
    var plot = nyquistPlotRect();
    if (!size.w || !plot) return;
    if (!state.nyqView) fitNyquist();
    var s = nyquistCtx;
    s.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    s.clearRect(0, 0, size.w, size.h);
    drawFrequencyPaper(s, size.w, size.h);

    var v = state.nyqView;
    s.save();
    s.beginPath();
    s.rect(plot.x, plot.y, plot.w, plot.h);
    s.clip();

    var step = niceStep(v.upp * plot.w / 8);
    var xMin = v.cx - plot.w / 2 * v.upp;
    var xMax = v.cx + plot.w / 2 * v.upp;
    var yMin = v.cy - plot.h / 2 * v.upp;
    var yMax = v.cy + plot.h / 2 * v.upp;

    s.strokeStyle = 'rgba(23, 21, 18, 0.14)';
    s.lineWidth = 1.1;
    for (var gx = Math.ceil(xMin / step) * step; gx <= xMax; gx += step) {
      var sx = plot.x + (gx - xMin) / (xMax - xMin) * plot.w;
      s.beginPath();
      s.moveTo(sx, plot.y);
      s.lineTo(sx, plot.y + plot.h);
      s.stroke();
    }
    for (var gy = Math.ceil(yMin / step) * step; gy <= yMax; gy += step) {
      var sy = plot.y + (yMax - gy) / (yMax - yMin) * plot.h;
      s.beginPath();
      s.moveTo(plot.x, sy);
      s.lineTo(plot.x + plot.w, sy);
      s.stroke();
    }

    var origin = nyquistToScreen(0, 0);
    s.strokeStyle = 'rgba(23, 21, 18, 0.45)';
    s.lineWidth = 1.4;
    s.beginPath();
    s.moveTo(plot.x, origin.y);
    s.lineTo(plot.x + plot.w, origin.y);
    s.moveTo(origin.x, plot.y);
    s.lineTo(origin.x, plot.y + plot.h);
    s.stroke();

    var unit = 1 / v.upp;
    s.save();
    s.setLineDash([3, 5]);
    s.strokeStyle = 'rgba(37, 99, 235, 0.25)';
    s.lineWidth = 1.3;
    s.beginPath();
    s.arc(origin.x, origin.y, unit, 0, Math.PI * 2);
    s.stroke();
    s.restore();

    drawNyquistCurve(s, state.nyquist.negative, true, COLORS.asym);
    drawNyquistCurve(s, state.nyquist.positive, false, COLORS.branch);

    // Critical point -1 + j0.
    var critical = nyquistToScreen(-1, 0);
    s.save();
    s.strokeStyle = COLORS.crossing;
    s.fillStyle = '#fffaf0';
    s.lineWidth = 2.4;
    s.beginPath();
    s.arc(critical.x, critical.y, 7, 0, Math.PI * 2);
    s.fill();
    s.stroke();
    s.beginPath();
    s.arc(critical.x, critical.y, 2.4, 0, Math.PI * 2);
    s.fillStyle = COLORS.crossing;
    s.fill();
    s.restore();

    s.restore();

    s.strokeStyle = COLORS.ink;
    s.lineWidth = 2.5;
    s.strokeRect(plot.x, plot.y, plot.w, plot.h);
    drawNyquistTickLabels(s, plot, xMin, xMax, yMin, yMax, step);
    s.fillStyle = COLORS.ink;
    s.font = '900 10px ' + monoFont();
    s.textAlign = 'left';
    s.textBaseline = 'top';
    s.fillText('Im G(jω)', plot.x + 3, 4);
    s.textAlign = 'right';
    s.textBaseline = 'bottom';
    s.fillText('Re G(jω)', plot.x + plot.w - 2, plot.y + plot.h + 28);
    s.fillStyle = COLORS.textDim;
    s.font = '700 8.5px ' + monoFont();
    s.textAlign = 'right';
    s.textBaseline = 'bottom';
    s.fillText('(-1, 0) 临界点', Math.max(critical.x - 10, plot.x + 72), critical.y - 8);
    if (state.nyquist.clipped) {
      s.textAlign = 'left';
      s.textBaseline = 'top';
      s.fillText('低频大增益段已截断，可滚轮缩放', plot.x + 4, plot.y + plot.h - 14);
    }
  }

  function drawNyquistTickLabels(s, plot, xMin, xMax, yMin, yMax, step) {
    s.save();
    s.fillStyle = COLORS.textDim;
    s.font = '700 8px ' + monoFont();
    s.textAlign = 'center';
    s.textBaseline = 'top';
    var tickGap = 42;
    var lastX = -9999;
    for (var x = Math.ceil(xMin / step) * step; x <= xMax; x += step) {
      var sx = plot.x + (x - xMin) / (xMax - xMin) * plot.w;
      if (sx - lastX < tickGap) continue;
      if (Math.abs(x) < step * 1e-6) x = 0;
      s.fillText(fmt(x, 3), sx, plot.y + plot.h + 7);
      lastX = sx;
    }
    s.textAlign = 'right';
    s.textBaseline = 'middle';
    var lastY = 9999;
    for (var y = Math.ceil(yMin / step) * step; y <= yMax; y += step) {
      var sy = plot.y + (yMax - y) / (yMax - yMin) * plot.h;
      if (lastY - sy < tickGap) continue;
      if (Math.abs(y) < step * 1e-6) y = 0;
      s.fillText(fmt(y, 3), plot.x - 7, sy);
      lastY = sy;
    }
    s.restore();
  }

  function drawNyquistCurve(s, points, dashed, color) {
    if (!points || points.length < 2) return;
    var drawPath = function () {
      s.beginPath();
      var started = false;
      points.forEach(function (point) {
        if (!isFinite(point.re) || !isFinite(point.im)) { started = false; return; }
        var p = nyquistToScreen(point.re, point.im);
        if (!started) { s.moveTo(p.x, p.y); started = true; }
        else s.lineTo(p.x, p.y);
      });
    };
    s.save();
    s.lineJoin = 'round';
    s.lineCap = 'round';
    if (dashed) s.setLineDash([7, 6]);
    drawPath();
    s.strokeStyle = COLORS.ink;
    s.lineWidth = 4.8;
    s.stroke();
    drawPath();
    s.strokeStyle = color;
    s.lineWidth = 3.1;
    s.stroke();
    s.restore();

    // Direction arrows on the positive-frequency half.
    if (!dashed) {
      drawCurveArrows(s, points, color);
    }
  }

  function drawCurveArrows(s, points, color) {
    var fractions = [0.25, 0.6, 0.86];
    fractions.forEach(function (fraction) {
      var index = Math.min(points.length - 2, Math.max(1, Math.floor(points.length * fraction)));
      var a = nyquistToScreen(points[index - 1].re, points[index - 1].im);
      var b = nyquistToScreen(points[index].re, points[index].im);
      var dx = b.x - a.x, dy = b.y - a.y;
      var length = Math.hypot(dx, dy);
      if (!isFinite(length) || length < 4) return;
      var angle = Math.atan2(dy, dx);
      s.save();
      s.translate(b.x, b.y);
      s.rotate(angle);
      s.fillStyle = color;
      s.strokeStyle = COLORS.ink;
      s.lineWidth = 1.2;
      s.beginPath();
      s.moveTo(0, 0);
      s.lineTo(-8, -4.2);
      s.lineTo(-8, 4.2);
      s.closePath();
      s.fill();
      s.stroke();
      s.restore();
    });
  }

  function drawFrequencyPaper(s, w, h) {
    s.fillStyle = COLORS.paper;
    s.fillRect(0, 0, w, h);
    s.save();
    s.fillStyle = 'rgba(23, 21, 18, 0.05)';
    for (var y = 8; y < h; y += 14) {
      for (var x = (Math.floor(y / 14) % 2) * 7 + 6; x < w; x += 14) {
        s.beginPath();
        s.arc(x, y, 0.9, 0, Math.PI * 2);
        s.fill();
      }
    }
    s.restore();
  }

  /* ------------------------------------------------- frequency interaction */

  function onBodeWheel(event) {
    if (state.activeView !== 'bode' || !state.frequency) return;
    event.preventDefault();
    var rect = bodeCanvas.getBoundingClientRect();
    var x = clamp(event.clientX - rect.left, 0, rect.width);
    var range = currentBodeRange();
    var log = range.logMin + x / Math.max(1, rect.width) * (range.logMax - range.logMin);
    var factor = event.deltaY > 0 ? 1.18 : 0.84;
    var newRange = (range.logMax - range.logMin) * factor;
    var dataRange = state.frequency.logMax - state.frequency.logMin;
    newRange = clamp(newRange, 0.15, dataRange);
    var ratio = (log - range.logMin) / Math.max(1e-9, range.logMax - range.logMin);
    var newMin = log - ratio * newRange;
    var newMax = newMin + newRange;
    if (newMin < state.frequency.logMin) { newMin = state.frequency.logMin; newMax = newMin + newRange; }
    if (newMax > state.frequency.logMax) { newMax = state.frequency.logMax; newMin = newMax - newRange; }
    state.bodeRange = { logMin: newMin, logMax: newMax };
    drawBode();
  }

  function onBodePointerMove(event) {
    if (state.activeView !== 'bode' || !state.frequency || !bodeCoords) return;
    var rect = bodeCanvas.getBoundingClientRect();
    var x = clamp(event.clientX - rect.left, 0, rect.width);
    var range = currentBodeRange();
    var log = range.logMin + x / Math.max(1, rect.width) * (range.logMax - range.logMin);
    var omega = 10 ** log;
    var nearest = nearestFrequencyIndex(omega);
    if (nearest === null) {
      bodeCoords.textContent = 'ω —';
      return;
    }
    bodeCoords.textContent = 'ω = ' + fmtFreq(omega) + ' rad/s   |G| = ' + fmt(state.frequency.magDb[nearest], 3) + ' dB';
  }

  function nearestFrequencyIndex(omega) {
    if (!state.frequency) return null;
    var log = Math.log10(omega);
    var best = null, bestDist = Infinity;
    state.frequency.logOmega.forEach(function (value, index) {
      var d = Math.abs(value - log);
      if (d < bestDist) { bestDist = d; best = index; }
    });
    return best;
  }

  function onNyquistWheel(event) {
    if (state.activeView !== 'nyquist' || !state.nyqView) return;
    event.preventDefault();
    var rect = nyquistCanvas.getBoundingClientRect();
    var localX = event.clientX - rect.left;
    var localY = event.clientY - rect.top;
    var p = nyquistPlotRect();
    var beforeX = state.nyqView.cx + (localX - p.x - p.w / 2) * state.nyqView.upp;
    var beforeY = state.nyqView.cy - (localY - p.y - p.h / 2) * state.nyqView.upp;
    var factor = event.deltaY > 0 ? 1.2 : 0.84;
    state.nyqView.upp = clamp(state.nyqView.upp * factor, 1e-8, 1e8);
    state.nyqView.cx = beforeX - (localX - p.x - p.w / 2) * state.nyqView.upp;
    state.nyqView.cy = beforeY + (localY - p.y - p.h / 2) * state.nyqView.upp;
    drawNyquist();
  }

  function onNyquistPointerDown(event) {
    if (state.activeView !== 'nyquist' || event.button !== 0) return;
    event.preventDefault();
    nyquistCanvas.setPointerCapture(event.pointerId);
    state.nyqDrag = {
      x: event.clientX, y: event.clientY,
      cx: state.nyqView ? state.nyqView.cx : 0,
      cy: state.nyqView ? state.nyqView.cy : 0
    };
  }

  function onNyquistPointerMove(event) {
    if (state.activeView !== 'nyquist') return;
    if (state.nyqDrag && state.nyqView) {
      var rect = nyquistCanvas.getBoundingClientRect();
      var p = nyquistPlotRect();
      state.nyqView.cx = state.nyqDrag.cx - (event.clientX - state.nyqDrag.x) * state.nyqView.upp;
      state.nyqView.cy = state.nyqDrag.cy + (event.clientY - state.nyqDrag.y) * state.nyqView.upp;
      drawNyquist();
      return;
    }
    if (!nyquistCoords || !state.nyqView) return;
    var box = nyquistCanvas.getBoundingClientRect();
    var plot = nyquistPlotRect();
    var x = event.clientX - box.left;
    var y = event.clientY - box.top;
    if (x < plot.x || x > plot.x + plot.w || y < plot.y || y > plot.y + plot.h) {
      nyquistCoords.textContent = 'Re —   Im —';
      return;
    }
    var re = state.nyqView.cx + (x - plot.x - plot.w / 2) * state.nyqView.upp;
    var im = state.nyqView.cy - (y - plot.y - plot.h / 2) * state.nyqView.upp;
    nyquistCoords.textContent = 'Re ' + fmt(re, 4) + '   Im ' + fmt(im, 4);
  }

  function onNyquistPointerUp(event) {
    state.nyqDrag = null;
    if (event && nyquistCanvas && nyquistCanvas.hasPointerCapture(event.pointerId)) {
      try { nyquistCanvas.releasePointerCapture(event.pointerId); } catch (ignore) { /* noop */ }
    }
  }

  function setMode(mode) {
    state.mode = mode === 'coeff' ? 'coeff' : 'expr';
    document.querySelectorAll('.mode-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-mode') === state.mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    exprPane.hidden = state.mode !== 'expr';
    coeffPane.hidden = state.mode !== 'coeff';
    clearError();
  }

  function loadExample(btn) {
    var mode = btn.getAttribute('data-mode') || 'expr';
    setMode(mode);
    if (mode === 'expr') {
      exprInput.value = btn.getAttribute('data-expr') || '';
    } else {
      numInput.value = btn.getAttribute('data-num') || '';
      denInput.value = btn.getAttribute('data-den') || '';
    }
    kmaxInput.value = '';
    var initialK = Number(btn.getAttribute('data-k'));
    if (!isFinite(initialK) || initialK < 0) initialK = 0;
    applyInput({ initialK: initialK });
  }

  /* --------------------------------------------------------------- apply */

  function applyInput(options) {
    options = options || {};
    if (state.busy) return;
    clearError();

    var parsed;
    try {
      if (state.mode === 'expr') {
        parsed = core.parseTransferFunction({ mode: 'expr', expression: exprInput.value });
      } else {
        parsed = core.parseTransferFunction({
          mode: 'coeff',
          numerator: numInput.value,
          denominator: denInput.value
        });
      }
    } catch (err) {
      showError(err && err.message ? err.message : String(err));
      return;
    }

    var override = null;
    var rawMax = kmaxInput.value.trim();
    if (rawMax) {
      override = Number(rawMax);
      if (!isFinite(override) || override <= 0) {
        showError('K 上限必须是大于 0 的有限数，留空则自动选择。');
        return;
      }
      if (override < 1e-6 || override > 1e12) {
        showError('K 上限请设在 1e-6 到 1e12 之间。');
        return;
      }
    }

    state.busy = true;
    setBusy(true);
    // Let the loading state paint before the synchronous numerical sweep.
    // Use a timer rather than requestAnimationFrame: rAF is paused in
    // background tabs, which must not leave the form permanently busy.
    setTimeout(function () {
        try {
          var locus = core.computeLocus(parsed.num, parsed.den, { kMax: override });
          state.system = parsed;
          state.locus = locus;
          state.kMax = locus.kMax;
          state.autoKmax = !rawMax;
          state.view = null;
          state.viewCustomized = false;
          state.hover = null;
          state.poles = [];

          state.frequency = core.computeFrequencyResponse(parsed.num, parsed.den);
          state.asymptote = core.computeBodeAsymptote(parsed.num, parsed.den, {
            logMin: state.frequency.logMin,
            logMax: state.frequency.logMax
          });
          state.nyquist = core.computeNyquist(parsed.num, parsed.den, state.frequency);
          state.bodeRange = null;
          state.nyqView = null;
          updateFrequencyUi();

          updateSystemLine();
          updateKmaxUi();
          setupCanvas();
          fitView();
          drawStatic();
          updateSystemInfo();

          var initialK = 0;
          if (options.preserveK) initialK = Math.min(state.K, state.kMax);
          else if (isFiniteNumber(options.initialK)) initialK = Math.min(options.initialK, state.kMax);
          setK(initialK);

          emptyState.hidden = true;
          loadingState.hidden = true;
          showError('');
          if (state.activeView !== 'root') {
            setupFrequencyCanvases();
            drawActiveFrequency();
          }
          flashHint(options.preserveK ? '已按新的 K 上限重新绘制' : '根轨迹已绘制，拖动滑块或点击轨迹查看闭环极点');
        } catch (err) {
          showError('计算失败：' + (err && err.message ? err.message : String(err)));
        } finally {
          state.busy = false;
          setBusy(false);
        }
      }, 24);
  }

  function setBusy(busy) {
    loadingState.hidden = !busy;
    applyBtn.disabled = busy;
    var label = applyBtn.querySelector('.btn-label');
    if (label) label.textContent = busy ? '正在计算…' : '绘制根轨迹';
  }

  function showError(message) {
    if (!message) {
      errorBox.hidden = true;
      errorBox.textContent = '';
      exprInput.removeAttribute('aria-invalid');
      numInput.removeAttribute('aria-invalid');
      denInput.removeAttribute('aria-invalid');
      return;
    }
    errorBox.hidden = false;
    errorBox.textContent = message;
    if (!state.locus && emptyState) emptyState.hidden = false;
    if (state.mode === 'expr') exprInput.setAttribute('aria-invalid', 'true');
    else {
      numInput.setAttribute('aria-invalid', 'true');
      denInput.setAttribute('aria-invalid', 'true');
    }
  }

  function clearError() {
    showError('');
  }

  function updateSystemLine() {
    if (!state.system) return;
    var text = 'G(s) = (' + state.system.numText + ') / (' + state.system.denText + ')';
    systemLine.textContent = text;
    systemLine.title = text;
  }

  function updateKmaxUi() {
    var value = fmt(state.kMax, 6);
    kMaxLabel.textContent = value;
    sliderMaxLabel.textContent = value;
    kmaxHint.textContent = state.autoKmax
      ? '当前：自动（K 上限 = ' + value + '）'
      : '当前：手动（K 上限 = ' + value + '）';
    if (state.autoKmax) kmaxInput.placeholder = '自动（当前 ' + value + '）';
    else kmaxInput.placeholder = '自动';
    kNumber.max = state.kMax;
    kSlider.setAttribute('aria-valuetext', 'K = ' + fmtK(state.K));
  }

  /* --------------------------------------------------------------- K state */

  function setK(K, options) {
    options = options || {};
    if (!state.locus) return;
    K = clamp(Number(K) || 0, 0, state.kMax);
    state.K = K;
    state.poles = core.closedLoopPoles(state.system.num, state.system.den, K);
    state.stability = core.stabilityInfo(state.poles);
    state.dominant = core.dominantInfo(state.poles);

    topK.textContent = fmtK(K);
    infoK.textContent = fmtK(K);
    if (!options.fromSlider) {
      var sliderValue = 10000 * Math.cbrt(state.kMax > 0 ? K / state.kMax : 0);
      kSlider.value = String(Math.round(clamp(sliderValue, 0, 10000)));
    }
    if (!options.fromNumber) {
      kNumber.value = K === 0 ? '0' : String(Number(fmtK(K)));
    }
    var fill = (Number(kSlider.value) / 10000) * 100;
    kSlider.style.setProperty('--fill', fill.toFixed(3) + '%');
    kSlider.setAttribute('aria-valuetext', 'K = ' + fmtK(K));

    updateStabilityUi();
    updateCriticalUi();
    updatePoleList();
    updateDominantUi();
    updateCanvasAria();
    scheduleDynamic();
  }

  function commitKNumber() {
    if (!state.locus) return;
    var raw = kNumber.value.trim();
    var value = Number(raw);
    if (!raw || !isFinite(value) || value < 0) {
      showError('K 必须是非负有限数。');
      kNumber.value = String(Number(fmtK(state.K)));
      return;
    }
    if (value > state.kMax) {
      showError('K 超过当前上限 ' + fmt(state.kMax, 6) + '，请先提高 K 上限并重绘。');
      kNumber.value = String(Number(fmtK(state.K)));
      return;
    }
    clearError();
    setK(value, { fromNumber: true });
  }

  function getCriticalInfo() {
    var critical = state.locus && state.locus.critical;
    if (!critical) return { values: [], positive: [], continuum: false, primary: null };
    var unique = [];
    (critical.values || []).forEach(function (item) {
      var k = item.K;
      if (!isFinite(k) || k < 0) return;
      for (var i = 0; i < unique.length; i++) {
        if (Math.abs(unique[i] - k) <= 1e-6 * Math.max(1, Math.abs(k))) return;
      }
      unique.push(k);
    });
    unique.sort(function (a, b) { return a - b; });
    var positive = unique.filter(function (k) { return k > 1e-9; });
    var primary = positive.length ? positive[0] : (unique.length ? unique[0] : null);
    return {
      values: unique,
      positive: positive,
      continuum: !!critical.continuum,
      primary: primary
    };
  }

  function updateCriticalUi() {
    if (!criticalKJump || !state.locus) return;
    var info = getCriticalInfo();
    var title;
    if (info.continuum) {
      topCritical.textContent = '临界 Kc = 连续';
      criticalKJump.textContent = 'Kc 连续';
      criticalKJump.disabled = true;
      criticalKJump.classList.remove('is-current');
      topCritical.classList.remove('is-current');
      title = '该系统在整个 K ≥ 0 范围内都有闭环极点在虚轴上';
    } else if (info.primary === null) {
      topCritical.textContent = '临界 Kc = —';
      criticalKJump.textContent = 'Kc —';
      criticalKJump.disabled = true;
      criticalKJump.classList.remove('is-current');
      topCritical.classList.remove('is-current');
      title = '当前 K 范围内没有有限的临界稳定增益';
    } else {
      var extra = info.positive.length > 1 ? ' +' + (info.positive.length - 1) : '';
      topCritical.textContent = '临界 Kc = ' + fmtK(info.primary) + extra;
      criticalKJump.textContent = 'Kc = ' + fmtK(info.primary) + extra;
      criticalKJump.disabled = false;
      title = '临界稳定 K：' + info.values.map(function (k) { return fmtK(k); }).join(' / ');
      var atCritical = info.values.some(function (k) {
        return Math.abs(state.K - k) <= 1e-6 * Math.max(1, Math.abs(k));
      });
      criticalKJump.classList.toggle('is-current', atCritical);
      topCritical.classList.toggle('is-current', atCritical);
    }
    criticalKJump.title = title;
    topCritical.title = title;
  }

  function jumpToKValue(K) {
    if (!isFinite(K) || K < 0) return;
    if (K <= state.kMax * (1 + 1e-9)) {
      setK(K);
      flashHint('已跳转到 K = ' + fmtK(K));
      return;
    }
    if (K > 1e12) {
      showError('临界 K = ' + fmtK(K) + ' 超出工具支持的范围。');
      return;
    }
    var newMax = core.niceCeil(K * 1.2);
    kmaxInput.value = String(newMax);
    applyInput({ initialK: K });
  }

  function jumpToCritical() {
    var info = getCriticalInfo();
    if (info.primary === null || info.continuum) return;
    jumpToKValue(info.primary);
  }

  function updateStabilityUi() {
    if (!state.stability) return;
    var cls = state.stability.status;
    [topBadge, stabilityBadge].forEach(function (badge) {
      badge.className = 'badge ' + cls;
      badge.textContent = state.stability.label;
    });
    stabilityDetail.textContent = state.stability.detail;
  }

  function updatePoleList() {
    clearNode(poleList);
    poleCount.textContent = String(state.poles.length);
    if (!state.poles.length) {
      poleList.appendChild(el('li', 'pole-row', '—'));
      return;
    }
    var tol = state.stability ? state.stability.tol : 0;
    state.poles.forEach(function (p, index) {
      var row = el('li', 'pole-row');
      row.appendChild(el('span', 'pole-index', 'p' + (index + 1)));
      row.appendChild(el('span', 'pole-value', core.complexToString(p, 6)));
      var tag, tagClass;
      if (p.re > tol) { tag = 'RHP'; tagClass = 'rhp'; }
      else if (p.re < -tol) { tag = 'LHP'; tagClass = 'lhp'; }
      else { tag = 'jω'; tagClass = 'axis'; }
      row.appendChild(el('span', 'pole-tag ' + tagClass, tag));
      poleList.appendChild(row);
    });
  }

  function updateDominantUi() {
    clearNode(dominantBox);
    var d = state.dominant;
    if (!d) return;

    if (!d.complex) {
      if (d.dominant.length) {
        dominantBox.appendChild(el('p', 'dominant-pole', '主导极点：s = ' + formatRootGroup(d.dominant)));
      }
      dominantBox.appendChild(el('p', 'dominant-empty', '当前闭环极点均为实数，阻尼比 ζ 与自然频率 ωn 不适用。'));
      return;
    }

    if (d.realDominant) {
      dominantBox.appendChild(el('p', 'dominant-pole', '主导极点：s = ' + formatRootGroup(d.dominant)));
      dominantBox.appendChild(el('p', 'dominant-pole', '最近复数极点：s = ' + formatRootGroup([d.complex, core.C(d.complex.re, -d.complex.im)])));
    } else {
      dominantBox.appendChild(el('p', 'dominant-pole', '主导极点：s = ' + formatRootGroup(d.dominant)));
    }

    var grid = el('div', 'metric-grid');
    grid.appendChild(metric('阻尼比', 'ζ', fmt(d.zeta, 5), d.zeta < 0));
    grid.appendChild(metric('自然频率', 'ωn', fmt(d.omegaN, 5) + ' rad/s', false));
    grid.appendChild(metric('阻尼频率', 'ωd', fmt(d.omegaD, 5) + ' rad/s', false));
    dominantBox.appendChild(grid);

    if (d.realDominant) {
      dominantBox.appendChild(el('p', 'dominant-note', '当前主导极点为实极点；以上指标对应最靠近虚轴的复数闭环极点。'));
    } else {
      dominantBox.appendChild(el('p', 'dominant-note', 'ζ = −Re(s) / |s|，ωn = |s|，ωd = |Im(s)|。'));
    }
  }

  function metric(label, symbol, value, negative) {
    var box = el('div', 'metric');
    box.appendChild(el('span', null, label + ' ' + symbol));
    var strong = el('strong', negative ? 'is-negative' : null, value);
    box.appendChild(strong);
    return box;
  }

  /* --------------------------------------------------------------- info */

  function updateSystemInfo() {
    clearNode(systemInfo);
    var locus = state.locus;
    if (!locus) return;

    addInfoRow('开环极点', formatRootGroup(locus.poles));
    addInfoRow('开环零点', locus.zeros.length ? formatRootGroup(locus.zeros) : '无');
    addInfoRow('相对阶', String(locus.relativeDegree) + '（n = ' + locus.poles.length + '，m = ' + locus.zeros.length + '）');

    if (locus.asymptotes.count > 0) {
      addInfoRow('渐近线', 'σ = ' + fmt(locus.asymptotes.centroid.re, 5) + '；' + formatAngles(locus.asymptotes.angles));
    } else {
      addInfoRow('渐近线', '无（n = m）');
    }

    addInfoRow('实轴根轨迹', formatRealSegments(locus.realSegments));

    if (locus.breakaways.length) {
      var brNode = document.createDocumentFragment();
      locus.breakaways.forEach(function (b, i) {
        if (i) brNode.appendChild(document.createTextNode('；'));
        brNode.appendChild(document.createTextNode('s = ' + fmt(b.re, 5) + '（K = ' + fmt(b.k, 5) + '）'));
        brNode.appendChild(kJumpButton(b.k));
      });
      addInfoRow('分离 / 会合点', brNode);
    } else {
      addInfoRow('分离 / 会合点', '无');
    }

    if (locus.crossings.length) {
      var crossNode = document.createDocumentFragment();
      locus.crossings.forEach(function (c, i) {
        if (i) crossNode.appendChild(document.createTextNode('；'));
        var imagText = Math.abs(c.im) < 1e-10 ? '0' : '±j' + fmt(Math.abs(c.im), 5);
        crossNode.appendChild(document.createTextNode('K = ' + fmt(c.k, 6) + '，s = ' + imagText));
        crossNode.appendChild(kJumpButton(c.k));
      });
      addInfoRow('虚轴交点', crossNode);
    } else {
      addInfoRow('虚轴交点', '无');
    }

    var crit = locus.critical;
    if (crit && crit.continuum) {
      addInfoRow('临界稳定 K', '连续（K ≥ 0）');
    } else {
      var cinfo = getCriticalInfo();
      if (cinfo.values.length) {
        var critNode = document.createDocumentFragment();
        cinfo.values.forEach(function (k, index) {
          if (index) critNode.appendChild(document.createTextNode(' / '));
          critNode.appendChild(document.createTextNode(fmtK(k)));
          critNode.appendChild(criticalJumpButton(k));
        });
        addInfoRow('临界稳定 K', critNode);
      } else {
        addInfoRow('临界稳定 K', '无');
      }
    }

    addInfoRow('K 扫描范围', '0 – ' + fmt(locus.kMax, 6) + (state.autoKmax ? '（自动）' : '（手动）'));
    addInfoRow('特征方程', 'D(s) + K·N(s) = 0');
  }

  function addInfoRow(label, value) {
    systemInfo.appendChild(el('dt', null, label));
    var dd = el('dd');
    if (typeof value === 'string' || typeof value === 'number') dd.textContent = String(value);
    else dd.appendChild(value);
    systemInfo.appendChild(dd);
  }

  function kJumpButton(K) {
    var btn = el('button', 'k-jump', '查看');
    btn.type = 'button';
    btn.title = '将 K 设为 ' + fmtK(K);
    btn.addEventListener('click', function () {
      setK(K);
      flashHint('已跳转到 K = ' + fmtK(K));
    });
    return btn;
  }

  function criticalJumpButton(K) {
    var btn = el('button', 'k-jump', '查看');
    btn.type = 'button';
    btn.title = '将 K 设为临界值 ' + fmtK(K);
    btn.addEventListener('click', function () {
      jumpToKValue(K);
    });
    return btn;
  }

  function formatRootGroup(roots) {
    if (!roots || !roots.length) return '无';
    var scale = 1;
    roots.forEach(function (z) { scale = Math.max(scale, core.cAbs(z)); });
    var tol = 1e-6 * scale;
    var groups = [];
    roots.forEach(function (z) {
      var found = null;
      for (var i = 0; i < groups.length; i++) {
        if (core.cAbs(core.cSub(groups[i].z, z)) <= tol) { found = groups[i]; break; }
      }
      if (found) found.count++;
      else groups.push({ z: z, count: 1 });
    });
    return groups.map(function (g) {
      return core.complexToString(g.z, 5) + (g.count > 1 ? ' ×' + g.count : '');
    }).join('，');
  }

  function formatAngles(angles) {
    var degs = angles.map(function (a) {
      var d = (a * 180) / Math.PI;
      d = ((d % 360) + 360) % 360;
      return Math.abs(d - 360) < 1e-8 ? 0 : d;
    }).sort(function (a, b) { return a - b; });
    if (degs.length === 2 && Math.abs(degs[0] - 90) < 1e-8 && Math.abs(degs[1] - 270) < 1e-8) {
      return '±90°';
    }
    return degs.map(function (d) { return fmt(d, 4) + '°'; }).join(' · ');
  }

  function formatRealSegments(segments) {
    if (!segments || !segments.length) return '无';
    return segments.map(function (seg) {
      var a = seg[0], b = seg[1];
      var left = a === -Infinity ? '(-∞' : '[' + fmt(a, 4);
      var right = b === Infinity ? '+∞)' : fmt(b, 4) + ']';
      return left + ', ' + right;
    }).join(' ∪ ');
  }

  function updateCanvasAria() {
    if (!canvas || !state.locus) return;
    var text = '根轨迹图：' + state.locus.poles.length + ' 个开环极点，' +
      state.locus.zeros.length + ' 个开环零点，当前 K 等于 ' + fmtK(state.K) +
      '，系统' + (state.stability ? state.stability.label : '');
    canvas.setAttribute('aria-label', text);
  }

  /* --------------------------------------------------------------- view */

  function computePlotRect(w, h) {
    var m;
    if (w < 560) m = { left: 46, right: 15, top: 20, bottom: 37 };
    else m = { left: 58, right: 23, top: 23, bottom: 43 };
    return {
      x: m.left,
      y: m.top,
      w: Math.max(60, w - m.left - m.right),
      h: Math.max(60, h - m.top - m.bottom)
    };
  }

  function setupCanvas() {
    if (!plotWrap) return;
    var rect = plotWrap.getBoundingClientRect();
    var cssW = Math.max(300, Math.floor(rect.width));
    var cssH = Math.max(250, Math.floor(rect.height));
    var dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (cssW === state.cssW && cssH === state.cssH && dpr === state.dpr && canvas.width) {
      return;
    }

    state.cssW = cssW;
    state.cssH = cssH;
    state.dpr = dpr;
    state.plot = computePlotRect(cssW, cssH);

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    staticCanvas.width = canvas.width;
    staticCanvas.height = canvas.height;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    staticCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (state.locus) {
      if (!state.view || !state.viewCustomized) fitView();
      drawStatic();
      drawDynamic();
    }
  }

  function fitView() {
    if (!state.locus) return;
    var b = state.locus.bounds;
    var p = state.plot;
    var upp = Math.max((b.xMax - b.xMin) / p.w, (b.yMax - b.yMin) / p.h) * 1.12;
    if (!isFinite(upp) || upp <= 0) upp = 0.05;
    state.view = {
      cx: (b.xMin + b.xMax) / 2,
      cy: (b.yMin + b.yMax) / 2,
      upp: clamp(upp, 1e-10, 1e10)
    };
    state.viewCustomized = false;
  }

  function resetView() {
    if (!state.locus) return;
    fitView();
    scheduleStatic();
  }

  function worldToScreen(re, im) {
    var v = state.view, p = state.plot;
    return {
      x: p.x + p.w / 2 + (re - v.cx) / v.upp,
      y: p.y + p.h / 2 - (im - v.cy) / v.upp
    };
  }

  function screenToWorld(sx, sy) {
    var v = state.view, p = state.plot;
    return {
      re: v.cx + (sx - p.x - p.w / 2) * v.upp,
      im: v.cy - (sy - p.y - p.h / 2) * v.upp
    };
  }

  function zoomAtScreen(sx, sy, factor) {
    if (!state.view) return;
    var before = screenToWorld(sx, sy);
    state.view.upp = clamp(state.view.upp * factor, 1e-10, 1e10);
    var after = screenToWorld(sx, sy);
    state.view.cx += before.re - after.re;
    state.view.cy += before.im - after.im;
    state.viewCustomized = true;
    scheduleStatic();
  }

  function zoomAtCenter(factor) {
    if (!state.view) return;
    zoomAtScreen(state.plot.x + state.plot.w / 2, state.plot.y + state.plot.h / 2, factor);
  }

  function scheduleStatic() {
    if (state.rafStatic) return;
    state.rafStatic = requestAnimationFrame(function () {
      state.rafStatic = 0;
      drawStatic();
      drawDynamic();
    });
  }

  function scheduleDynamic() {
    if (state.rafStatic || state.rafDynamic) return;
    state.rafDynamic = requestAnimationFrame(function () {
      state.rafDynamic = 0;
      drawDynamic();
    });
  }

  /* --------------------------------------------------------------- drawing */

  function drawStatic() {
    if (!staticCtx || !state.cssW) return;
    var w = state.cssW, h = state.cssH;
    var s = staticCtx;
    s.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    s.clearRect(0, 0, w, h);

    drawPlotBackground(s, w, h);
    if (!state.locus || !state.view) {
      drawPlotBorder(s);
      return;
    }

    drawGrid(s);
    s.save();
    s.beginPath();
    s.rect(state.plot.x, state.plot.y, state.plot.w, state.plot.h);
    s.clip();
    drawRealAxisSegments(s);
    drawAsymptotes(s);
    drawBranches(s);
    drawOpenLoopMarkers(s);
    s.restore();

    drawPlotBorder(s);
    drawAxisLabels(s);
  }

  function drawPlotBackground(s, w, h) {
    s.fillStyle = COLORS.paper;
    s.fillRect(0, 0, w, h);

    // Halftone paper dots, kept very light so the ink stays dominant.
    s.save();
    s.fillStyle = 'rgba(23, 21, 18, 0.055)';
    for (var y = 10; y < h; y += 17) {
      for (var x = 10; x < w; x += 17) {
        s.fillRect(x, y, 1.35, 1.35);
      }
    }
    s.restore();
  }

  function drawPlotBorder(s) {
    var p = state.plot;
    s.strokeStyle = COLORS.ink;
    s.lineWidth = 3;
    s.strokeRect(p.x + 1.5, p.y + 1.5, p.w - 3, p.h - 3);
  }

  function drawGrid(s) {
    var p = state.plot;
    var view = state.view;
    var step = niceStep(view.upp * 86);
    var xMin = screenToWorld(p.x, p.y).re;
    var xMax = screenToWorld(p.x + p.w, p.y).re;
    var yMin = screenToWorld(p.x, p.y + p.h).im;
    var yMax = screenToWorld(p.x, p.y).im;

    s.save();
    s.beginPath();
    s.rect(p.x, p.y, p.w, p.h);
    s.clip();
    s.font = 'bold 10px ' + monoFont();
    s.fillStyle = COLORS.textDim;
    s.strokeStyle = COLORS.grid;
    s.lineWidth = 1;

    var x0 = Math.ceil(xMin / step) * step;
    for (var x = x0; x <= xMax + step * 1e-9; x += step) {
      var sx = worldToScreen(x, 0).x;
      if (sx < p.x - 0.5 || sx > p.x + p.w + 0.5) continue;
      s.beginPath();
      s.moveTo(sx, p.y);
      s.lineTo(sx, p.y + p.h);
      s.stroke();
    }

    var y0 = Math.ceil(yMin / step) * step;
    for (var y = y0; y <= yMax + step * 1e-9; y += step) {
      var sy = worldToScreen(0, y).y;
      if (sy < p.y - 0.5 || sy > p.y + p.h + 0.5) continue;
      s.beginPath();
      s.moveTo(p.x, sy);
      s.lineTo(p.x + p.w, sy);
      s.stroke();
    }

    // Zero axes.
    var origin = worldToScreen(0, 0);
    s.strokeStyle = COLORS.axis;
    s.lineWidth = 1.7;
    if (origin.y >= p.y && origin.y <= p.y + p.h) {
      s.beginPath();
      s.moveTo(p.x, origin.y);
      s.lineTo(p.x + p.w, origin.y);
      s.stroke();
    }
    if (origin.x >= p.x && origin.x <= p.x + p.w) {
      s.beginPath();
      s.moveTo(origin.x, p.y);
      s.lineTo(origin.x, p.y + p.h);
      s.stroke();
    }
    s.restore();

    // Tick labels (outside the clipping region).
    s.save();
    s.font = 'bold 10px ' + monoFont();
    s.fillStyle = COLORS.textDim;
    s.textAlign = 'center';
    s.textBaseline = 'top';
    for (var tx = Math.ceil(xMin / step) * step; tx <= xMax + step * 1e-9; tx += step) {
      var txScreen = worldToScreen(tx, 0).x;
      if (txScreen < p.x + 8 || txScreen > p.x + p.w - 6) continue;
      s.fillText(formatTick(tx, step), txScreen, p.y + p.h + 8);
    }
    s.textAlign = 'right';
    s.textBaseline = 'middle';
    for (var ty = Math.ceil(yMin / step) * step; ty <= yMax + step * 1e-9; ty += step) {
      var tyScreen = worldToScreen(0, ty).y;
      if (tyScreen < p.y + 8 || tyScreen > p.y + p.h - 6) continue;
      s.fillText(formatTick(ty, step), p.x - 9, tyScreen);
    }
    s.restore();
  }

  function drawAxisLabels(s) {
    var p = state.plot;
    s.save();
    s.font = 'bold 11px ' + monoFont();
    s.fillStyle = COLORS.ink;
    s.textAlign = 'right';
    s.textBaseline = 'bottom';
    s.fillText('Re', p.x + p.w - 2, p.y + p.h + 34);
    s.textAlign = 'left';
    s.textBaseline = 'top';
    s.fillText('Im', p.x + 7, p.y + 6);
    s.restore();
  }

  function drawAsymptotes(s) {
    var asym = state.locus.asymptotes;
    if (!asym || asym.count <= 0 || !asym.centroid) return;
    var c = asym.centroid;
    var cScreen = worldToScreen(c.re, c.im);
    var diagonal = Math.hypot(state.plot.w, state.plot.h) * state.view.upp * 1.6 + 1;
    s.save();
    s.lineCap = 'round';
    s.setLineDash([9, 7]);
    s.lineDashOffset = 0;
    asym.angles.forEach(function (angle) {
      var ex = cScreen.x + Math.cos(angle) * diagonal / state.view.upp;
      var ey = cScreen.y - Math.sin(angle) * diagonal / state.view.upp;
      s.strokeStyle = COLORS.ink;
      s.lineWidth = 4.2;
      s.beginPath();
      s.moveTo(cScreen.x, cScreen.y);
      s.lineTo(ex, ey);
      s.stroke();
      s.strokeStyle = COLORS.asym;
      s.lineWidth = 2.2;
      s.beginPath();
      s.moveTo(cScreen.x, cScreen.y);
      s.lineTo(ex, ey);
      s.stroke();
    });
    s.restore();
    drawCentroidMark(s, cScreen);
  }

  function drawCentroidMark(s, p) {
    if (!insidePlot(p.x, p.y, 14)) return;
    s.save();
    s.fillStyle = COLORS.breakaway;
    s.strokeStyle = COLORS.ink;
    s.lineWidth = 2;
    s.beginPath();
    s.arc(p.x, p.y, 3.1, 0, Math.PI * 2);
    s.fill();
    s.stroke();
    s.restore();
  }

  function drawRealAxisSegments(s) {
    var segments = state.locus.realSegments;
    if (!segments || !segments.length) return;
    var p = state.plot;
    var y = worldToScreen(0, 0).y;
    if (y < p.y - 2 || y > p.y + p.h + 2) return;
    s.save();
    s.lineCap = 'round';
    segments.forEach(function (seg) {
      var x1 = seg[0] === -Infinity ? p.x - 20 : worldToScreen(seg[0], 0).x;
      var x2 = seg[1] === Infinity ? p.x + p.w + 20 : worldToScreen(seg[1], 0).x;
      if (x2 < x1) { var t = x1; x1 = x2; x2 = t; }
      x1 = clamp(x1, p.x - 20, p.x + p.w + 20);
      x2 = clamp(x2, p.x - 20, p.x + p.w + 20);
      if (x2 - x1 < 0.5) return;
      s.strokeStyle = COLORS.realGlow;
      s.lineWidth = 13;
      s.beginPath();
      s.moveTo(x1, y);
      s.lineTo(x2, y);
      s.stroke();
      s.strokeStyle = COLORS.real;
      s.lineWidth = 2;
      s.setLineDash([2, 5]);
      s.beginPath();
      s.moveTo(x1, y);
      s.lineTo(x2, y);
      s.stroke();
      s.setLineDash([]);
    });
    s.restore();
  }

  function drawBranches(s) {
    var branches = state.locus.branches;
    if (!branches || !branches.length) return;
    s.save();
    s.lineJoin = 'round';
    s.lineCap = 'round';

    // Thick ink outline.
    s.strokeStyle = COLORS.branchInk;
    s.lineWidth = 6.6;
    branches.forEach(function (branch) {
      traceBranch(s, branch);
      s.stroke();
    });

    // Colored comic-book core.
    s.strokeStyle = COLORS.branch;
    s.lineWidth = 3.1;
    branches.forEach(function (branch) {
      traceBranch(s, branch);
      s.stroke();
    });
    s.restore();
  }

  function traceBranch(s, branch) {
    s.beginPath();
    var started = false;
    for (var i = 0; i < branch.length; i++) {
      var z = branch[i].z;
      if (!isFinite(z.re) || !isFinite(z.im)) { started = false; continue; }
      var p = worldToScreen(z.re, z.im);
      if (!started) { s.moveTo(p.x, p.y); started = true; }
      else s.lineTo(p.x, p.y);
    }
  }

  function drawOpenLoopMarkers(s) {
    var locus = state.locus;
    if (!locus) return;

    // Break-away / break-in points.
    locus.breakaways.forEach(function (b) {
      var p = worldToScreen(b.re, 0);
      if (!insidePlot(p.x, p.y, 12)) return;
      s.save();
      s.translate(p.x, p.y);
      s.fillStyle = COLORS.breakaway;
      s.strokeStyle = COLORS.ink;
      s.lineWidth = 2;
      s.beginPath();
      s.moveTo(0, -6.4);
      s.lineTo(6.4, 0);
      s.lineTo(0, 6.4);
      s.lineTo(-6.4, 0);
      s.closePath();
      s.fill();
      s.stroke();
      s.restore();
    });

    // Imaginary-axis crossings.
    locus.crossings.forEach(function (c) {
      [c.im, -c.im].forEach(function (im) {
        if (Math.abs(im) < 1e-12) return;
        var p = worldToScreen(0, im);
        if (!insidePlot(p.x, p.y, 12)) return;
        s.save();
        s.fillStyle = '#fffaf0';
        s.strokeStyle = COLORS.ink;
        s.lineWidth = 3.4;
        s.beginPath();
        s.arc(p.x, p.y, 6.2, 0, Math.PI * 2);
        s.fill();
        s.stroke();
        s.strokeStyle = COLORS.crossing;
        s.lineWidth = 1.8;
        s.beginPath();
        s.arc(p.x, p.y, 6.2, 0, Math.PI * 2);
        s.stroke();
        s.fillStyle = COLORS.crossing;
        s.beginPath();
        s.arc(p.x, p.y, 1.9, 0, Math.PI * 2);
        s.fill();
        s.restore();
      });
    });

    // Open-loop zeros.
    locus.zeros.forEach(function (z) {
      var p = worldToScreen(z.re, z.im);
      if (!insidePlot(p.x, p.y, 16)) return;
      s.save();
      s.fillStyle = COLORS.zeroFill;
      s.strokeStyle = COLORS.ink;
      s.lineWidth = 3;
      s.beginPath();
      s.arc(p.x, p.y, 6.6, 0, Math.PI * 2);
      s.fill();
      s.stroke();
      s.strokeStyle = COLORS.zero;
      s.lineWidth = 1.4;
      s.beginPath();
      s.arc(p.x, p.y, 4.3, 0, Math.PI * 2);
      s.stroke();
      s.restore();
    });

    // Open-loop poles, drawn last so they remain recognizable.
    locus.poles.forEach(function (z) {
      var p = worldToScreen(z.re, z.im);
      if (!insidePlot(p.x, p.y, 16)) return;
      s.save();
      s.strokeStyle = COLORS.ink;
      s.lineWidth = 5.4;
      s.lineCap = 'round';
      s.beginPath();
      s.moveTo(p.x - 6.2, p.y - 6.2);
      s.lineTo(p.x + 6.2, p.y + 6.2);
      s.moveTo(p.x + 6.2, p.y - 6.2);
      s.lineTo(p.x - 6.2, p.y + 6.2);
      s.stroke();
      s.strokeStyle = COLORS.pole;
      s.lineWidth = 2.5;
      s.beginPath();
      s.moveTo(p.x - 6.2, p.y - 6.2);
      s.lineTo(p.x + 6.2, p.y + 6.2);
      s.moveTo(p.x + 6.2, p.y - 6.2);
      s.lineTo(p.x - 6.2, p.y + 6.2);
      s.stroke();
      s.restore();
    });
  }

  function drawDynamic() {
    if (!ctx || !state.cssW) return;
    var w = state.cssW, h = state.cssH;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (staticCanvas.width) ctx.drawImage(staticCanvas, 0, 0, w, h);

    if (!state.locus || !state.view) return;

    // Current closed-loop poles.
    ctx.save();
    ctx.beginPath();
    ctx.rect(state.plot.x, state.plot.y, state.plot.w, state.plot.h);
    ctx.clip();
    state.poles.forEach(function (z) {
      var p = worldToScreen(z.re, z.im);
      if (!insidePlot(p.x, p.y, 28)) return;
      ctx.save();
      // Bullseye marker: leaves the open-loop × visible when K = 0 while
      // still reading clearly as the currently selected closed-loop pole.
      ctx.strokeStyle = COLORS.currentInk;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = COLORS.current;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.current;
      ctx.strokeStyle = COLORS.currentInk;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();

    if (state.hover && state.hover.hit && state.hover.hit.dist <= 18) {
      drawHoverHit(state.hover.hit);
    }

    if (state.drag && state.drag.mode === 'box' && state.drag.box) {
      drawBox(state.drag.box);
    }
  }

  function drawHoverHit(hit) {
    if (!insidePlot(hit.x, hit.y, 30)) return;
    ctx.save();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(hit.x, hit.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.current;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hit.x, hit.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawBox(box) {
    var x = Math.min(box.x1, box.x2);
    var y = Math.min(box.y1, box.y2);
    var w = Math.abs(box.x2 - box.x1);
    var h = Math.abs(box.y2 - box.y1);
    ctx.save();
    ctx.fillStyle = 'rgba(255, 217, 61, 0.28)';
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  function insidePlot(x, y, margin) {
    var p = state.plot;
    margin = margin || 0;
    return x >= p.x - margin && x <= p.x + p.w + margin && y >= p.y - margin && y <= p.y + p.h + margin;
  }

  function monoFont() {
    return '"Courier New", "Cascadia Code", Consolas, monospace';
  }

  function niceStep(raw) {
    if (!isFinite(raw) || raw <= 0) return 1;
    var exp = Math.floor(Math.log10(raw));
    var base = Math.pow(10, exp);
    var f = raw / base;
    var n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return n * base;
  }

  function formatTick(value, step) {
    if (Math.abs(value) < step * 1e-9) return '0';
    var v = core.formatNumber(value, 4);
    return v;
  }

  /* --------------------------------------------------------------- pointer */

  function localPoint(event) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  function onPointerDown(event) {
    if (event.button !== 0) return;
    if (!state.locus) return;
    event.preventDefault();
    var p = localPoint(event);
    if (!insidePlot(p.x, p.y, 8)) return;
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = event.shiftKey ? 'crosshair' : 'grabbing';
    state.drag = {
      mode: event.shiftKey ? 'box' : 'pan',
      startX: p.x,
      startY: p.y,
      lastX: p.x,
      lastY: p.y,
      startView: { cx: state.view.cx, cy: state.view.cy, upp: state.view.upp },
      moved: false,
      box: { x1: p.x, y1: p.y, x2: p.x, y2: p.y }
    };
  }

  function onPointerMove(event) {
    if (!state.locus) return;
    var p = localPoint(event);

    if (state.drag) {
      var dx = p.x - state.drag.startX;
      var dy = p.y - state.drag.startY;
      var dist = Math.hypot(dx, dy);
      if (dist > 3) state.drag.moved = true;

      if (state.drag.mode === 'pan' && state.drag.moved) {
        state.view.cx = state.drag.startView.cx - dx * state.drag.startView.upp;
        state.view.cy = state.drag.startView.cy + dy * state.drag.startView.upp;
        state.viewCustomized = true;
        scheduleStatic();
      } else if (state.drag.mode === 'box') {
        state.drag.box.x2 = p.x;
        state.drag.box.y2 = p.y;
        scheduleDynamic();
      }
      return;
    }

    if (!insidePlot(p.x, p.y, 0)) {
      if (state.hover) {
        state.hover = null;
        coords.textContent = 'Re —   Im —';
        scheduleDynamic();
      }
      return;
    }

    var world = screenToWorld(p.x, p.y);
    var hit = findBranchHit(p.x, p.y);
    state.hover = {
      sx: p.x,
      sy: p.y,
      world: world,
      hit: hit && hit.dist <= 18 ? hit : null
    };
    var text = 'Re ' + fmt(world.re, 4) + '   Im ' + fmt(world.im, 4);
    if (state.hover.hit) text += '   ·   点击选取 K ≈ ' + fmt(state.hover.hit.k, 5);
    coords.textContent = text;
    scheduleDynamic();
  }

  function onPointerUp(event) {
    if (!state.drag) return;
    var drag = state.drag;
    state.drag = null;
    canvas.style.cursor = 'crosshair';
    try { canvas.releasePointerCapture(event.pointerId); } catch (ignore) { /* noop */ }

    if (drag.mode === 'box' && drag.moved) {
      applyBoxZoom(drag.box);
    } else if (drag.mode === 'pan' && !drag.moved) {
      selectBranchAt(drag.startX, drag.startY);
    } else {
      scheduleDynamic();
    }
  }

  function onPointerCancel() {
    state.drag = null;
    canvas.style.cursor = 'crosshair';
    scheduleDynamic();
  }

  function onPointerLeave() {
    if (state.drag) return;
    if (state.hover) {
      state.hover = null;
      coords.textContent = 'Re —   Im —';
      scheduleDynamic();
    }
  }

  function onWheel(event) {
    if (!state.view) return;
    event.preventDefault();
    var p = localPoint(event);
    var factor = Math.exp(event.deltaY * 0.0015);
    factor = clamp(factor, 0.25, 4);
    zoomAtScreen(p.x, p.y, factor);
  }

  function applyBoxZoom(box) {
    var x1 = clamp(Math.min(box.x1, box.x2), state.plot.x, state.plot.x + state.plot.w);
    var x2 = clamp(Math.max(box.x1, box.x2), state.plot.x, state.plot.x + state.plot.w);
    var y1 = clamp(Math.min(box.y1, box.y2), state.plot.y, state.plot.y + state.plot.h);
    var y2 = clamp(Math.max(box.y1, box.y2), state.plot.y, state.plot.y + state.plot.h);
    if (x2 - x1 < 10 || y2 - y1 < 10) { scheduleDynamic(); return; }
    var a = screenToWorld(x1, y1);
    var b = screenToWorld(x2, y2);
    var upp = Math.max(Math.abs(b.re - a.re) / state.plot.w, Math.abs(b.im - a.im) / state.plot.h) * 1.06;
    state.view = {
      cx: (a.re + b.re) / 2,
      cy: (a.im + b.im) / 2,
      upp: clamp(upp, 1e-10, 1e10)
    };
    state.viewCustomized = true;
    scheduleStatic();
  }

  function findBranchHit(sx, sy) {
    var locus = state.locus;
    if (!locus) return null;
    var best = { dist: Infinity, k: 0, x: sx, y: sy };
    for (var b = 0; b < locus.branches.length; b++) {
      var branch = locus.branches[b];
      for (var i = 1; i < branch.length; i++) {
        var p1 = worldToScreen(branch[i - 1].z.re, branch[i - 1].z.im);
        var p2 = worldToScreen(branch[i].z.re, branch[i].z.im);
        if (!isFinite(p1.x) || !isFinite(p2.x)) continue;
        // Skip segments that are completely far outside the viewport.
        if ((p1.x < -200 && p2.x < -200) || (p1.x > state.cssW + 200 && p2.x > state.cssW + 200) ||
            (p1.y < -200 && p2.y < -200) || (p1.y > state.cssH + 200 && p2.y > state.cssH + 200)) continue;
        var vx = p2.x - p1.x, vy = p2.y - p1.y;
        var len2 = vx * vx + vy * vy;
        var t = len2 > 0 ? ((sx - p1.x) * vx + (sy - p1.y) * vy) / len2 : 0;
        t = clamp(t, 0, 1);
        var qx = p1.x + t * vx;
        var qy = p1.y + t * vy;
        var d = Math.hypot(sx - qx, sy - qy);
        if (d < best.dist) {
          best = {
            dist: d,
            k: branch[i - 1].k + t * (branch[i].k - branch[i - 1].k),
            x: qx,
            y: qy
          };
        }
      }
    }
    return best;
  }

  function selectBranchAt(sx, sy) {
    var hit = findBranchHit(sx, sy);
    if (hit && hit.dist <= 18) {
      setK(hit.k);
      flashHint('已选取轨迹点：K = ' + fmtK(hit.k));
    } else {
      flashHint('请点击根轨迹分支以选取对应的 K');
    }
  }

  function flashHint(text) {
    plotHint.textContent = text;
    plotHint.classList.add('is-flash');
    if (state.hintTimer) clearTimeout(state.hintTimer);
    state.hintTimer = setTimeout(function () {
      plotHint.textContent = DEFAULT_HINT;
      plotHint.classList.remove('is-flash');
      state.hintTimer = 0;
    }, 3600);
  }

  function exportPng() {
    if (!state.locus || !state.cssW) return;
    try {
      var link = document.createElement('a');
      var stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      link.download = 'root-locus-' + stamp + '.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      flashHint('图像已导出为 PNG');
    } catch (err) {
      flashHint('导出失败：' + (err && err.message ? err.message : String(err)));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();



