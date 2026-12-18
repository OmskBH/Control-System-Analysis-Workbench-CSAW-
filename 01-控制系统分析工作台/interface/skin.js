(function () {
  'use strict';

  var STAGE_W = 1660;
  var STAGE_H = 1220;

  var stage = document.getElementById('skinStage');
  var frame = document.getElementById('appFrame');
  var image = document.getElementById('skinImage');
  var viewport = document.querySelector('.skin-viewport');

  var params = new URLSearchParams(window.location.search);
  var exportMode = params.get('export') === '1';

  var frameParams = new URLSearchParams();
  frameParams.set('overlay', '1');
  ['expression', 'K', 'kMax'].forEach(function (key) {
    if (params.has(key)) frameParams.set(key, params.get(key));
  });

  var skin = {
    stage: stage,
    frame: frame,
    image: image,
    fit: fit,
    ready: false,
    exportMode: exportMode,
    size: { width: STAGE_W, height: STAGE_H }
  };
  window.__SKIN__ = skin;

  function fit() {
    if (exportMode) {
      stage.style.transform = 'none';
      stage.style.left = '0px';
      stage.style.top = '0px';
      viewport.style.height = STAGE_H + 'px';
      return;
    }
    var pad = 18;
    var scale = Math.min(1, (window.innerWidth - pad * 2) / STAGE_W);
    scale = Math.max(0.2, scale);
    var w = STAGE_W * scale;
    var h = STAGE_H * scale;
    stage.style.transform = 'scale(' + scale + ')';
    stage.style.left = Math.max(0, (window.innerWidth - w) / 2) + 'px';
    stage.style.top = pad + 'px';
    viewport.style.height = (h + pad * 2) + 'px';
  }

  function markReady() {
    stage.classList.add('is-ready');
    skin.ready = true;
  }

  window.addEventListener('resize', fit);
  window.addEventListener('load', fit);
  setTimeout(fit, 300);

  if (exportMode) {
    document.body.classList.add('skin-export');
    stage.style.transform = 'none';
    stage.style.left = '0px';
    stage.style.top = '0px';
    viewport.style.height = STAGE_H + 'px';
  } else {
    fit();
  }

  if (image) {
    // Avoid showing an old cached skin immediately after ui.png is replaced.
    image.src = 'ui.png?v=' + Date.now();
    image.addEventListener('load', fit);
    image.addEventListener('error', function () {
      image.alt = 'ui.png 加载失败：请确认 interface/ui.png 存在';
    });
  }

  if (frame) {
    frame.src = '../index.html?' + frameParams.toString();
    frame.addEventListener('load', markReady);
    // If the iframe was already loaded from cache when this script runs.
    try {
      if (frame.contentDocument && frame.contentDocument.readyState === 'complete') markReady();
    } catch (ignore) { /* same-origin will be readable on http:// */ }
    setTimeout(markReady, 1500);
  }
})();
