/*
 * Control Systems Studio — numerical core
 * ----------------------------------
 * Pure JavaScript (no DOM, no dependencies).  Polynomials are stored in
 * descending-power order, e.g.  s^3 + 3s^2 + 2s  ->  [1, 3, 2, 0].
 *
 * The core implements:
 *   - a small expression parser producing a rational polynomial N(s)/D(s)
 *   - complex polynomial arithmetic
 *   - a simultaneous Aberth–Ehrlich polynomial root finder
 *   - root-locus sampling, branch matching, asymptotes and real-axis segments
 *   - break-away points, imaginary-axis crossings and stability classification
 *   - Bode magnitude/phase data, gain/phase margins and Nyquist data
 *
 * It is deliberately dependency-free so the tool can run directly from a
 * file:// URL after a simple double-click.
 */
(function (global, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    global.RootLocusCore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * Complex numbers
   * ------------------------------------------------------------------ */

  function C(re, im) {
    return { re: re, im: im || 0 };
  }

  function cAdd(a, b) {
    return C(a.re + b.re, a.im + b.im);
  }

  function cSub(a, b) {
    return C(a.re - b.re, a.im - b.im);
  }

  function cMul(a, b) {
    return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  }

  function cScale(a, s) {
    return C(a.re * s, a.im * s);
  }

  function cDiv(a, b) {
    var d = b.re * b.re + b.im * b.im;
    if (d === 0) return C(NaN, NaN);
    return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
  }

  function cAbs(a) {
    return Math.hypot(a.re, a.im);
  }

  function cNeg(a) {
    return C(-a.re, -a.im);
  }

  function cSqrt(a) {
    if (a.im === 0) {
      if (a.re >= 0) return C(Math.sqrt(a.re), 0);
      return C(0, Math.sqrt(-a.re));
    }
    var r = Math.sqrt(cAbs(a));
    var theta = Math.atan2(a.im, a.re) / 2;
    return C(r * Math.cos(theta), r * Math.sin(theta));
  }

  /* ------------------------------------------------------------------ *
   * Polynomials (descending order, real coefficients)
   * ------------------------------------------------------------------ */

  function polyScale(p, s) {
    return p.map(function (v) { return v * s; });
  }

  function trimPoly(p) {
    if (!p || p.length === 0) return [0];
    var max = 0;
    for (var i = 0; i < p.length; i++) {
      var a = Math.abs(p[i]);
      if (a > max) max = a;
    }
    var eps = Math.max(1, max) * 1e-14;
    var first = 0;
    while (first < p.length - 1 && Math.abs(p[first]) <= eps) first++;
    var out = p.slice(first);
    for (var j = 0; j < out.length; j++) {
      if (Object.is(out[j], -0)) out[j] = 0;
    }
    return out;
  }

  function polyAdd(a, b) {
    var n = Math.max(a.length, b.length);
    var out = new Array(n).fill(0);
    for (var i = 0; i < a.length; i++) out[n - a.length + i] += a[i];
    for (var j = 0; j < b.length; j++) out[n - b.length + j] += b[j];
    return trimPoly(out);
  }

  function polySub(a, b) {
    var n = Math.max(a.length, b.length);
    var out = new Array(n).fill(0);
    for (var i = 0; i < a.length; i++) out[n - a.length + i] += a[i];
    for (var j = 0; j < b.length; j++) out[n - b.length + j] -= b[j];
    return trimPoly(out);
  }

  function polyMul(a, b) {
    if ((a.length === 1 && a[0] === 0) || (b.length === 1 && b[0] === 0)) return [0];
    var out = new Array(a.length + b.length - 1).fill(0);
    for (var i = 0; i < a.length; i++) {
      for (var j = 0; j < b.length; j++) out[i + j] += a[i] * b[j];
    }
    return trimPoly(out);
  }

  function polyDerivative(p) {
    if (p.length <= 1) return [0];
    var n = p.length - 1;
    var out = new Array(n);
    for (var i = 0; i < n; i++) out[i] = p[i] * (n - i);
    return trimPoly(out);
  }

  function polyEvalReal(p, x) {
    var y = 0;
    for (var i = 0; i < p.length; i++) y = y * x + p[i];
    return y;
  }

  function polyEval(p, z) {
    var re = 0, im = 0;
    for (var i = 0; i < p.length; i++) {
      var nr = re * z.re - im * z.im + p[i];
      var ni = re * z.im + im * z.re;
      re = nr;
      im = ni;
    }
    return C(re, im);
  }

  function polyDegree(p) {
    p = trimPoly(p);
    return p.length - 1;
  }

  function isZeroPoly(p) {
    return trimPoly(p).length === 1 && Math.abs(trimPoly(p)[0]) < 1e-300;
  }

  function polyToString(p, variable) {
    variable = variable || 's';
    p = trimPoly(p);
    var parts = [];
    var n = p.length - 1;
    for (var i = 0; i < p.length; i++) {
      var c = p[i];
      if (Math.abs(c) < 1e-14) continue;
      var power = n - i;
      var sign = c < 0 ? ' - ' : (parts.length ? ' + ' : '');
      var a = Math.abs(c);
      var coeff = formatNumber(a, 6);
      var term;
      if (power === 0) term = coeff;
      else {
        var v = coeff === '1' ? '' : coeff;
        term = v + variable + (power === 1 ? '' : '^' + power);
      }
      parts.push(sign + term);
    }
    if (!parts.length) return '0';
    return parts.join('');
  }

  function formatNumber(x, digits) {
    if (!isFinite(x)) return String(x);
    digits = digits || 5;
    if (x === 0) return '0';
    var a = Math.abs(x);
    var s;
    if (a >= 1e5 || a < 1e-4) {
      s = x.toExponential(Math.max(0, digits - 1));
      s = s.replace(/\.?0+e/, 'e').replace('e+', 'e');
      return s;
    }
    s = x.toPrecision(digits);
    if (s.indexOf('e') >= 0) return s.replace('e+', 'e');
    // Strip zeros only after the decimal point; 1000 must stay 1000.
    s = s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    return s === '-0' ? '0' : s;
  }

  function complexToString(z, digits) {
    digits = digits || 4;
    var scale = Math.max(1, cAbs(z));
    var eps = 1e-9 * scale;
    var re = Math.abs(z.re) < eps ? 0 : z.re;
    var im = Math.abs(z.im) < eps ? 0 : z.im;
    if (im === 0) return formatNumber(re, digits);
    var imAbs = formatNumber(Math.abs(im), digits);
    var imPart = (imAbs === '1' ? '' : imAbs) + 'j';
    if (re === 0) return (im < 0 ? '-' : '') + imPart;
    return formatNumber(re, digits) + (im < 0 ? ' - ' : ' + ') + imPart;
  }

  /* ------------------------------------------------------------------ *
   * Polynomial roots — Aberth–Ehrlich with Newton polishing
   * ------------------------------------------------------------------ */

  function solveQuadratic(p) {
    var a = p[0], b = p[1], c = p[2];
    if (Math.abs(a) < 1e-300) return [];
    var disc = b * b - 4 * a * c;
    if (disc >= 0) {
      var sq = Math.sqrt(disc);
      var q = -0.5 * (b + (b >= 0 ? sq : -sq));
      var r1 = q / a;
      var r2 = q === 0 ? -b / (2 * a) : c / q;
      return [C(r1, 0), C(r2, 0)];
    }
    var re = -b / (2 * a);
    var im = Math.sqrt(-disc) / (2 * Math.abs(a));
    return [C(re, im), C(re, -im)];
  }

  function polyNorm(p) {
    var m = 0;
    for (var i = 0; i < p.length; i++) m = Math.max(m, Math.abs(p[i]));
    return m;
  }

  function polyDivmod(a, b) {
    a = trimPoly(a);
    b = trimPoly(b);
    if (b.length === 1 && Math.abs(b[0]) < 1e-300) throw new Error('polynomial division by zero');
    if (a.length < b.length) return { q: [0], r: a };
    var q = new Array(a.length - b.length + 1).fill(0);
    var r = a.slice();
    for (var i = 0; i < q.length; i++) {
      var coeff = r[i] / b[0];
      q[i] = coeff;
      if (coeff !== 0) {
        for (var j = 0; j < b.length; j++) r[i + j] -= coeff * b[j];
      }
    }
    return { q: trimPoly(q), r: trimPoly(r.slice(q.length)) };
  }

  function polyGcd(a, b) {
    a = trimPoly(a);
    b = trimPoly(b);
    var guard = 0;
    while (guard++ < 30) {
      if (polyNorm(b) < 1e-300) break;
      if (b.length === 1) {
        // A non-zero constant is the gcd of two co-prime polynomials.
        a = b;
        break;
      }
      var scale = Math.max(1, polyNorm(a), polyNorm(b));
      var dm = polyDivmod(a, b);
      a = b;
      if (polyNorm(dm.r) <= 1e-12 * scale) break;
      b = trimPoly(dm.r);
      if (Math.abs(b[0]) < 1e-300) break;
      b = trimPoly(b.map(function (v) { return v / b[0]; }));
    }
    var lead = a[0];
    if (Math.abs(lead) < 1e-300) return [1];
    return trimPoly(a.map(function (v) { return v / lead; }));
  }

  function deflateLinear(p, r) {
    var n = p.length - 1;
    var q = new Array(n).fill(0);
    q[0] = p[0];
    for (var i = 1; i < n; i++) q[i] = p[i] + r * q[i - 1];
    return trimPoly(q);
  }

  function deflateQuadratic(p, r) {
    var b = -2 * r.re;
    var c = r.re * r.re + r.im * r.im;
    var n = p.length - 1;
    var q = new Array(Math.max(1, n - 1)).fill(0);
    q[0] = p[0];
    if (q.length >= 2) q[1] = p[1] - b * q[0];
    for (var i = 2; i < q.length; i++) q[i] = p[i] - b * q[i - 1] - c * q[i - 2];
    return trimPoly(q);
  }

  function squareFreePart(p) {
    var dp = polyDerivative(p);
    if (dp.length <= 1) return { part: p, gcdDegree: 0 };
    var g = polyGcd(p, dp);
    if (g.length <= 1) return { part: p, gcdDegree: 0 };
    var dm = polyDivmod(p, g);
    if (polyNorm(dm.r) > 1e-8 * Math.max(1, polyNorm(p))) {
      return { part: p, gcdDegree: 0 };
    }
    return { part: trimPoly(dm.q), gcdDegree: g.length - 1 };
  }

  function countRealMultiplicity(p, r) {
    var work = p.slice();
    var count = 0;
    var scale = Math.max(1, polyNorm(p));
    while (work.length > 1 && count < p.length - 1) {
      var rem = polyEvalReal(work, r);
      if (Math.abs(rem) > 1e-7 * scale) break;
      work = deflateLinear(work, r);
      count++;
    }
    return Math.max(1, count);
  }

  function countComplexMultiplicity(p, r) {
    var work = p.slice();
    var count = 0;
    var scale = Math.max(1, polyNorm(p));
    while (work.length > 2 && count < p.length) {
      var rem = cAbs(polyEval(work, r));
      if (rem > 1e-7 * scale) break;
      work = deflateQuadratic(work, r);
      count += 2;
    }
    return Math.max(2, count);
  }

  function sortRoots(roots) {
    roots.sort(function (a, b) {
      var dr = b.re - a.re;
      if (Math.abs(dr) > 1e-10 * Math.max(1, Math.abs(a.re), Math.abs(b.re))) return dr;
      return b.im - a.im;
    });
    return roots;
  }

  function solveSimple(p) {
    if (p.length <= 1) return [];
    if (p.length === 2) return [C(-p[1] / p[0], 0)];
    if (p.length === 3) return solveQuadratic(p);
    return solveAberth(p);
  }

  function roots(poly) {
    var p = trimPoly(poly);
    if (p.length <= 1) return [];

    // Factor out exact/tiny zero roots before solving the reduced polynomial.
    var scale = 0;
    for (var si = 0; si < p.length; si++) scale = Math.max(scale, Math.abs(p[si]));
    var zeroCount = 0;
    while (p.length > 1 && Math.abs(p[p.length - 1]) <= Math.max(1, scale) * 1e-14) {
      p.pop();
      zeroCount++;
    }

    var result = [];
    if (p.length > 1) {
      var sq = squareFreePart(p);
      if (sq.gcdDegree > 0) {
        var distinct = solveSimple(sq.part);
        var tolScale = 1;
        for (var di = 0; di < distinct.length; di++) tolScale = Math.max(tolScale, cAbs(distinct[di]));
        var complexTol = 1e-7 * tolScale;
        for (var i = 0; i < distinct.length; i++) {
          var r = distinct[i];
          if (Math.abs(r.im) > complexTol) {
            if (r.im < 0) continue;
            var pairMult = countComplexMultiplicity(p, r) / 2;
            var m = Math.max(1, Math.round(pairMult));
            for (var q = 0; q < m; q++) {
              result.push(r);
              result.push(C(r.re, -r.im));
            }
          } else {
            var realR = C(r.re, 0);
            var rm = Math.max(1, countRealMultiplicity(p, r.re));
            for (var q2 = 0; q2 < rm; q2++) result.push(realR);
          }
        }
        // Defensive fallback: the number of roots must equal the degree.
        var want = p.length - 1;
        while (result.length < want && result.length > 0) {
          result.push(result[result.length % Math.max(1, distinct.length)]);
        }
        if (result.length > want) result = result.slice(0, want);
      } else {
        result = solveSimple(p);
      }
    }
    for (var z = 0; z < zeroCount; z++) result.push(C(0, 0));
    return sortRoots(result);
  }

  function solveAberth(p) {
    var n = p.length - 1;
    var lead = p[0];
    if (Math.abs(lead) < 1e-300) return [];
    var monic = p.map(function (v) { return v / lead; });

    // Cauchy bound 1 + max |a_i|, with a floor so the initial circle is sane.
    var bound = 1;
    for (var i = 1; i <= n; i++) bound = Math.max(bound, 1 + Math.abs(monic[i]));
    bound = Math.min(Math.max(bound, 0.75), 1e12);

    var z = new Array(n);
    for (var k = 0; k < n; k++) {
      var ang = (2 * Math.PI * k) / n + 0.6180339887498949;
      var rad = bound * (0.62 + 0.26 * (((k * 37) % n) / Math.max(1, n - 1)));
      z[k] = C(rad * Math.cos(ang), rad * Math.sin(ang));
    }

    var maxIter = 300;
    var converged = false;
    for (var iter = 0; iter < maxIter; iter++) {
      var pv = new Array(n);
      var dpv = new Array(n);
      var zmax = 1;
      for (var q = 0; q < n; q++) {
        pv[q] = polyEval(monic, z[q]);
        dpv[q] = polyEval(polyDerivative(monic), z[q]);
        zmax = Math.max(zmax, cAbs(z[q]));
      }

      var next = new Array(n);
      var maxCorr = 0;

      for (var m = 0; m < n; m++) {
        var corr = null;
        var dpAbs = cAbs(dpv[m]);
        if (dpAbs > 1e-14 * zmax) {
          var w = cDiv(pv[m], dpv[m]);
          var sum = C(0, 0);
          var denomOk = true;
          for (var j = 0; j < n; j++) {
            if (j === m) continue;
            var dz = cSub(z[m], z[j]);
            var dzAbs = cAbs(dz);
            if (dzAbs < 1e-13 * zmax) {
              denomOk = false;
              break;
            }
            sum = cAdd(sum, cDiv(C(1, 0), dz));
          }
          if (denomOk) {
            var denom = cSub(C(1, 0), cMul(w, sum));
            if (cAbs(denom) > 1e-14) {
              corr = cDiv(w, denom);
            } else {
              corr = w;
            }
          } else {
            // Nearly coincident estimates: use the Durand–Kerner step instead.
            var prod = C(1, 0);
            for (var j2 = 0; j2 < n; j2++) {
              if (j2 !== m) prod = cMul(prod, cSub(z[m], z[j2]));
            }
            corr = cDiv(pv[m], prod);
          }
        } else {
          var prod2 = C(1, 0);
          for (var j3 = 0; j3 < n; j3++) {
            if (j3 !== m) prod2 = cMul(prod2, cSub(z[m], z[j3]));
          }
          corr = cDiv(pv[m], prod2);
        }

        if (!corr || !isFinite(corr.re) || !isFinite(corr.im)) corr = C(0, 0);
        var cAbsVal = cAbs(corr);
        if (cAbsVal > 2 * bound) corr = cScale(corr, (2 * bound) / cAbsVal);
        if (cAbsVal > maxCorr) maxCorr = cAbsVal;
        next[m] = cSub(z[m], corr);
      }
      z = next;

      if (maxCorr < 1e-14 * Math.max(1, zmax)) {
        converged = true;
        break;
      }
    }

    // Newton polish.  This substantially improves the residual after Aberth,
    // especially for roots whose imaginary part is tiny but non-zero.
    for (var polish = 0; polish < 8; polish++) {
      var maxDelta = 0;
      for (var r = 0; r < n; r++) {
        var pvr = polyEval(monic, z[r]);
        var dpr = polyEval(polyDerivative(monic), z[r]);
        var da = cAbs(dpr);
        if (da > 1e-16) {
          var delta = cDiv(pvr, dpr);
          var dl = cAbs(delta);
          if (dl > 4 * bound) delta = cScale(delta, (4 * bound) / dl);
          z[r] = cSub(z[r], delta);
          maxDelta = Math.max(maxDelta, dl);
        }
      }
      if (maxDelta < 1e-15) break;
    }

    // If no convergence by any measure, a second pass with more iterations is
    // cheap for our degree range and avoids a visibly wrong locus.
    if (!converged) {
      for (var extra = 0; extra < 120; extra++) {
        var moved = false;
        var zmax2 = 1;
        for (var e = 0; e < n; e++) zmax2 = Math.max(zmax2, cAbs(z[e]));
        for (var e2 = 0; e2 < n; e2++) {
          var pv2 = polyEval(monic, z[e2]);
          var dp2 = polyEval(polyDerivative(monic), z[e2]);
          if (cAbs(dp2) < 1e-15) continue;
          var corr2 = cDiv(pv2, dp2);
          if (cAbs(corr2) > 1e-14 * zmax2) moved = true;
          z[e2] = cSub(z[e2], corr2);
        }
        if (!moved) break;
      }
    }

    return z;
  }

  /* ------------------------------------------------------------------ *
   * Expression parser: rational polynomial arithmetic
   * ------------------------------------------------------------------ */

  function ParseError(message) {
    this.name = 'ParseError';
    this.message = message;
  }
  ParseError.prototype = Object.create(Error.prototype);

  function tokenize(text) {
    var src = String(text)
      .replace(/[−–—]/g, '-')
      .replace(/[×·]/g, '*')
      .replace(/÷/g, '/')
      .replace(/\*\*/g, '^');

    var tokens = [];
    var i = 0;
    while (i < src.length) {
      var ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === 's' || ch === 'S') {
        tokens.push({ type: 's' });
        i++;
        continue;
      }
      if (ch === '.' || /[0-9]/.test(ch)) {
        var rest = src.slice(i);
        var m = /^(?:(?:[0-9]+(?:\.[0-9]*)?)|(?:\.[0-9]+))(?:[eE][+-]?[0-9]+)?/.exec(rest);
        if (!m) throw new ParseError('无法识别数字，位置 ' + (i + 1));
        var value = Number(m[0]);
        if (!isFinite(value)) throw new ParseError('数字超出范围：' + m[0]);
        tokens.push({ type: 'num', value: value });
        i += m[0].length;
        continue;
      }
      if ('+-*/^()'.indexOf(ch) >= 0) {
        tokens.push({ type: ch });
        i++;
        continue;
      }
      throw new ParseError('不支持的字符“' + ch + '”（只支持变量 s、数字、+ - * / ^ 和括号）');
    }

    // Insert implicit multiplication: 2s, 3(s+1), (s+1)(s+2), s^2(...)
    var out = [];
    for (var t = 0; t < tokens.length; t++) {
      var tok = tokens[t];
      if (out.length) {
        var prev = out[out.length - 1];
        var prevEnds = prev.type === 'num' || prev.type === 's' || prev.type === ')';
        var nextStarts = tok.type === 'num' || tok.type === 's' || tok.type === '(';
        if (prevEnds && nextStarts) out.push({ type: '*' });
      }
      out.push(tok);
    }
    return out;
  }

  function ratOne() { return { n: [1], d: [1] }; }
  function ratConst(v) { return { n: [v], d: [1] }; }

  function ratAdd(a, b) {
    return {
      n: polyAdd(polyMul(a.n, b.d), polyMul(b.n, a.d)),
      d: polyMul(a.d, b.d)
    };
  }

  function ratSub(a, b) {
    return {
      n: polySub(polyMul(a.n, b.d), polyMul(b.n, a.d)),
      d: polyMul(a.d, b.d)
    };
  }

  function ratMul(a, b) {
    return { n: polyMul(a.n, b.n), d: polyMul(a.d, b.d) };
  }

  function ratDiv(a, b) {
    if (isZeroPoly(b.n)) throw new ParseError('不能除以 0');
    return { n: polyMul(a.n, b.d), d: polyMul(a.d, b.n) };
  }

  function ratConstantValue(r) {
    var n = trimPoly(r.n);
    var d = trimPoly(r.d);
    if (n.length !== 1 || d.length !== 1) return null;
    if (Math.abs(d[0]) < 1e-300) return null;
    return n[0] / d[0];
  }

  function ratPow(base, exponentRat) {
    var val = ratConstantValue(exponentRat);
    if (val === null || !isFinite(val) || Math.abs(val - Math.round(val)) > 1e-10) {
      throw new ParseError('指数必须是整数常数（例如 s^2、(s+1)^3）');
    }
    var exp = Math.round(val);
    if (Math.abs(exp) > 12) throw new ParseError('指数绝对值不能超过 12');
    if (exp === 0) return ratOne();
    if (exp < 0) {
      if (isZeroPoly(base.n)) throw new ParseError('0 不能取负指数');
      base = { n: base.d, d: base.n };
      exp = -exp;
    }
    var result = ratOne();
    var b = base;
    while (exp > 0) {
      if (exp % 2 === 1) result = ratMul(result, b);
      b = ratMul(b, b);
      exp = Math.floor(exp / 2);
    }
    return result;
  }

  function parseRationalExpression(text) {
    var tokens = tokenize(text);
    if (!tokens.length) throw new ParseError('请输入传递函数，例如 1/(s*(s+1))');
    var pos = 0;

    function peek() { return tokens[pos] ? tokens[pos].type : null; }
    function consume(type) {
      if (!tokens[pos] || tokens[pos].type !== type) {
        throw new ParseError('表达式语法错误：期望“' + type + '”');
      }
      return tokens[pos++];
    }

    function parsePrimary() {
      var t = peek();
      if (t === null) throw new ParseError('表达式意外结束');
      if (t === 'num') {
        var value = consume('num').value;
        return ratConst(value);
      }
      if (t === 's') {
        consume('s');
        return { n: [1, 0], d: [1] };
      }
      if (t === '(') {
        consume('(');
        var inner = parseAddSub();
        if (peek() !== ')') throw new ParseError('缺少右括号“)”');
        consume(')');
        return inner;
      }
      throw new ParseError('表达式语法错误：意外的“' + t + '”');
    }

    function parsePower() {
      var base = parsePrimary();
      if (peek() === '^') {
        consume('^');
        var exponent = parseUnary();
        return ratPow(base, exponent);
      }
      return base;
    }

    function parseUnary() {
      if (peek() === '+') {
        consume('+');
        return parseUnary();
      }
      if (peek() === '-') {
        consume('-');
        var v = parseUnary();
        return { n: polyScale(v.n, -1), d: v.d };
      }
      return parsePower();
    }

    function parseMulDiv() {
      var left = parseUnary();
      while (peek() === '*' || peek() === '/') {
        var op = peek();
        consume(op);
        var right = parseUnary();
        left = op === '*' ? ratMul(left, right) : ratDiv(left, right);
      }
      return left;
    }

    function parseAddSub() {
      var left = parseMulDiv();
      while (peek() === '+' || peek() === '-') {
        var op = peek();
        consume(op);
        var right = parseMulDiv();
        left = op === '+' ? ratAdd(left, right) : ratSub(left, right);
      }
      return left;
    }

    var result = parseAddSub();
    if (pos < tokens.length) {
      throw new ParseError('表达式末尾有多余内容“' + tokens[pos].type + '”');
    }
    return result;
  }

  function validateRational(r, sourceLabel) {
    var n = trimPoly(r.n);
    var d = trimPoly(r.d);
    if (isZeroPoly(d)) throw new ParseError('分母为 0');
    if (isZeroPoly(n)) throw new ParseError('分子不能为 0');
    if (d.length < 2) throw new ParseError('分母必须含 s，且阶数至少为 1');
    if (d.length - 1 > 6) throw new ParseError('分母阶数为 ' + (d.length - 1) + '，最多支持 6 阶');
    if (n.length - 1 > d.length - 1) throw new ParseError('分子阶数不能高于分母阶数');
    for (var i = 0; i < n.length; i++) if (!isFinite(n[i])) throw new ParseError('分子系数不是有限数');
    for (var j = 0; j < d.length; j++) if (!isFinite(d[j])) throw new ParseError('分母系数不是有限数');
    return { num: n, den: d, source: sourceLabel || '' };
  }

  function parseCoeffList(text, label) {
    var s = String(text == null ? '' : text).trim();
    if (!s) throw new ParseError(label + '不能为空');
    s = s.replace(/^\[/, '').replace(/\]$/, '').trim();
    if (!s) throw new ParseError(label + '不能为空');
    var pieces = s.split(/[\s,;，；]+/).filter(function (x) { return x.length > 0; });
    if (!pieces.length) throw new ParseError(label + '不能为空');
    var values = [];
    for (var i = 0; i < pieces.length; i++) {
      var v = Number(pieces[i]);
      if (!isFinite(v)) throw new ParseError(label + '中的“' + pieces[i] + '”不是有效数字');
      values.push(v);
    }
    values = trimPoly(values);
    if (isZeroPoly(values)) throw new ParseError(label + '不能全为 0');
    if (values.length > 7) throw new ParseError(label + '阶数过高（最多 7 个系数，即 6 阶）');
    return values;
  }

  /* ------------------------------------------------------------------ *
   * Transfer-function construction
   * ------------------------------------------------------------------ */

  function parseTransferFunction(input) {
    input = input || {};
    var num, den, expression;
    if (input.mode === 'coeff') {
      num = parseCoeffList(input.numerator, '分子系数');
      den = parseCoeffList(input.denominator, '分母系数');
      if (den.length < 2) throw new ParseError('分母必须含 s，且阶数至少为 1');
      if (den.length - 1 > 6) throw new ParseError('分母最多支持 6 阶');
      if (num.length > den.length) throw new ParseError('分子阶数不能高于分母阶数');
      expression = '(' + polyToString(num) + ') / (' + polyToString(den) + ')';
    } else {
      expression = String(input.expression == null ? '' : input.expression).trim();
      if (!expression) throw new ParseError('请输入传递函数，例如 1/(s*(s+1))');
      var r = parseRationalExpression(expression);
      var v = validateRational(r, expression);
      num = v.num;
      den = v.den;
    }
    var check = validateRational({ n: num, d: den }, expression);
    return {
      num: check.num,
      den: check.den,
      expression: expression,
      numText: polyToString(check.num),
      denText: polyToString(check.den)
    };
  }

  /* ------------------------------------------------------------------ *
   * Root-locus analysis
   * ------------------------------------------------------------------ */

  function polynomialFromCoefficients(num, den, K) {
    var n = Math.max(num.length, den.length);
    var out = new Array(n).fill(0);
    var numPad = n - num.length;
    var denPad = n - den.length;
    for (var i = 0; i < n; i++) {
      var nv = i >= numPad ? num[i - numPad] : 0;
      var dv = i >= denPad ? den[i - denPad] : 0;
      out[i] = dv + K * nv;
    }
    return trimPoly(out);
  }

  function closedLoopPoles(num, den, K) {
    if (!(K > 0)) return roots(den);
    var charPoly = polynomialFromCoefficients(num, den, K);
    var r = roots(charPoly);
    // A component that cancels at a single gain can lower the degree; pad with
    // a very distant root only if the caller absolutely needs n roots.  For
    // display and stability, the roots of the actual characteristic equation
    // are the correct answer.
    return r;
  }

  function asymptoteInfo(poles, zeros) {
    var d = poles.length - zeros.length;
    if (d <= 0) return { count: 0, centroid: null, angles: [] };
    var sp = C(0, 0), sz = C(0, 0);
    for (var i = 0; i < poles.length; i++) sp = cAdd(sp, poles[i]);
    for (var j = 0; j < zeros.length; j++) sz = cAdd(sz, zeros[j]);
    var centroid = C((sp.re - sz.re) / d, (sp.im - sz.im) / d);
    var angles = [];
    for (var k = 0; k < d; k++) angles.push(((2 * k + 1) * Math.PI) / d);
    return { count: d, centroid: centroid, angles: angles };
  }

  function realAxisSegments(poles, zeros) {
    var tolScale = 1;
    for (var i = 0; i < poles.length; i++) tolScale = Math.max(tolScale, cAbs(poles[i]));
    for (var j = 0; j < zeros.length; j++) tolScale = Math.max(tolScale, cAbs(zeros[j]));
    var eps = 1e-7 * tolScale;
    var points = [];
    function add(z) {
      if (Math.abs(z.im) <= eps) points.push(z.re);
    }
    poles.forEach(add);
    zeros.forEach(add);
    points.sort(function (a, b) { return a - b; });
    var unique = [];
    for (var p = 0; p < points.length; p++) {
      if (!unique.length || Math.abs(points[p] - unique[unique.length - 1]) > 1e-7 * Math.max(1, Math.abs(points[p]))) {
        unique.push(points[p]);
      }
    }
    var segments = [];
    for (var idx = 0; idx <= unique.length; idx++) {
      var lo = idx === 0 ? -Infinity : unique[idx - 1];
      var hi = idx === unique.length ? Infinity : unique[idx];
      if (!isFinite(lo) && !isFinite(hi)) continue;
      var mid;
      if (!isFinite(lo)) mid = hi - Math.max(1, Math.abs(hi));
      else if (!isFinite(hi)) mid = lo + Math.max(1, Math.abs(lo));
      else mid = (lo + hi) / 2;
      var count = 0;
      for (var q = 0; q < unique.length; q++) if (unique[q] > mid) count++;
      if (count % 2 === 1) segments.push([lo, hi]);
    }
    return segments;
  }

  function findBreakaways(num, den, poles, zeros, kMax) {
    var dp = polyDerivative(den);
    var np = polyDerivative(num);
    var p = polySub(polyMul(dp, num), polyMul(den, np));
    if (p.length <= 1) return [];
    var rs = roots(p);
    var out = [];
    var scale = 1;
    for (var i = 0; i < poles.length; i++) scale = Math.max(scale, cAbs(poles[i]));
    for (var j = 0; j < zeros.length; j++) scale = Math.max(scale, cAbs(zeros[j]));
    for (var k = 0; k < rs.length; k++) {
      var z = rs[k];
      if (Math.abs(z.im) > 1e-6 * Math.max(1, Math.abs(z.re))) continue;
      var x = z.re;
      var nv = polyEvalReal(num, x);
      var dv = polyEvalReal(den, x);
      if (Math.abs(nv) < 1e-12 * Math.max(1, scale)) continue;
      var K = -dv / nv;
      if (!isFinite(K) || K <= 1e-10) continue;
      if (isFinite(kMax) && K > kMax * (1 + 1e-9)) continue;
      out.push({ re: x, k: K });
    }
    out.sort(function (a, b) { return a.k - b.k; });
    var dedup = [];
    for (var q = 0; q < out.length; q++) {
      var duplicate = false;
      for (var r = 0; r < dedup.length; r++) {
        if (Math.abs(dedup[r].re - out[q].re) < 1e-6 * Math.max(1, Math.abs(out[q].re)) &&
            Math.abs(dedup[r].k - out[q].k) < 1e-6 * Math.max(1, Math.abs(out[q].k))) {
          duplicate = true;
          break;
        }
      }
      if (!duplicate) dedup.push(out[q]);
    }
    return dedup;
  }

  function makeKGrid(kMax, extraKs) {
    var values = [0];
    var N1 = 680;
    var N2 = 300;
    for (var i = 0; i < N1; i++) {
      var t = i / (N1 - 1);
      values.push(kMax * Math.pow(t, 3));
    }
    for (var j = 0; j < N2; j++) values.push((kMax * j) / (N2 - 1));
    if (extraKs) {
      for (var e = 0; e < extraKs.length; e++) {
        var k = extraKs[e];
        if (k > 0 && k <= kMax * (1 + 1e-12)) {
          values.push(k);
          values.push(k * 0.997);
          values.push(k * 1.003);
        }
      }
    }
    values.sort(function (a, b) { return a - b; });
    var out = [];
    for (var q = 0; q < values.length; q++) {
      var v = values[q];
      if (v < 1e-14 * Math.max(1, kMax)) v = 0;
      if (!out.length || Math.abs(v - out[out.length - 1]) > 1e-12 * Math.max(1, Math.abs(v), kMax)) {
        out.push(v);
      }
    }
    return out;
  }

  function permuteRoots(prev, current) {
    var n = current.length;
    if (!n) return [];
    var best = Infinity;
    var bestPerm = null;
    var used = new Array(n).fill(false);
    var perm = new Array(n);
    var limit = 0;
    function rec(i, cost) {
      if (cost >= best) return;
      if (i === n) {
        best = cost;
        bestPerm = perm.slice();
        return;
      }
      for (var j = 0; j < n; j++) {
        if (used[j]) continue;
        var dx = prev[i].re - current[j].re;
        var dy = prev[i].im - current[j].im;
        used[j] = true;
        perm[i] = j;
        rec(i + 1, cost + dx * dx + dy * dy);
        used[j] = false;
      }
    }
    rec(0, 0);
    if (!bestPerm) {
      bestPerm = current.map(function (_, i) { return i; });
    }
    return bestPerm.map(function (idx) { return current[idx]; });
  }

  function countRHP(poles, tol) {
    var c = 0;
    for (var i = 0; i < poles.length; i++) if (poles[i].re > tol) c++;
    return c;
  }

  function findImaginaryCrossings(num, den, kGrid, sampleRoots, kMax) {
    var scale = 1;
    for (var i = 0; i < sampleRoots.length; i++) {
      for (var j = 0; j < sampleRoots[i].length; j++) scale = Math.max(scale, cAbs(sampleRoots[i][j]));
    }
    var tol = 1e-10 * scale;
    var out = [];
    for (var g = 1; g < kGrid.length; g++) {
      var prevK = kGrid[g - 1];
      var curK = kGrid[g];
      var cPrev = countRHP(sampleRoots[g - 1], tol);
      var cCur = countRHP(sampleRoots[g], tol);
      if (cPrev === cCur) continue;

      var lo = prevK, hi = curK, cLo = cPrev;
      for (var b = 0; b < 55; b++) {
        var mid = (lo + hi) / 2;
        var rootsMid = closedLoopPoles(num, den, mid);
        var cMid = countRHP(rootsMid, tol);
        if (cMid === cLo) lo = mid;
        else hi = mid;
      }
      var Kc = (lo + hi) / 2;
      if (!(Kc > 1e-10 * Math.max(1, kMax))) continue;
      var rootsAt = closedLoopPoles(num, den, Kc);
      var found = false;
      for (var r = 0; r < rootsAt.length; r++) {
        var z = rootsAt[r];
        if (Math.abs(z.re) > 2e-5 * scale) continue;
        if (Math.abs(z.im) < 1e-8 * scale) continue;
        if (z.im < 0) continue;
        var duplicate = false;
        for (var o = 0; o < out.length; o++) {
          if (Math.abs(out[o].k - Kc) < 1e-6 * Math.max(1, Kc) &&
              Math.abs(out[o].im - z.im) < 1e-5 * Math.max(1, z.im)) {
            duplicate = true;
            break;
          }
        }
        if (!duplicate) {
          out.push({ k: Kc, im: z.im });
          found = true;
        }
      }
      if (!found) {
        // A transition can be caused by a real root crossing zero; expose it
        // as a zero-frequency crossing rather than silently dropping it.
        for (var r2 = 0; r2 < rootsAt.length; r2++) {
          var z2 = rootsAt[r2];
          if (Math.abs(z2.re) <= 2e-5 * scale && Math.abs(z2.im) < 1e-8 * scale) {
            out.push({ k: Kc, im: 0 });
            break;
          }
        }
      }
    }
    out.sort(function (a, b) { return a.k - b.k; });
    return out;
  }

  function polyMulAsc(a, b) {
    if (!a.length || !b.length) return [0];
    var out = new Array(a.length + b.length - 1).fill(0);
    for (var i = 0; i < a.length; i++) {
      for (var j = 0; j < b.length; j++) out[i + j] += a[i] * b[j];
    }
    return out;
  }

  function polySubAsc(a, b) {
    var n = Math.max(a.length, b.length);
    var out = new Array(n).fill(0);
    for (var i = 0; i < a.length; i++) out[i] += a[i];
    for (var j = 0; j < b.length; j++) out[j] -= b[j];
    return out;
  }

  function ascToDesc(a) {
    var out = [];
    for (var i = a.length - 1; i >= 0; i--) out.push(a[i]);
    return trimPoly(out);
  }

  // Split a real polynomial p(s) into p(jw) = Dr(w) + j*Di(w), with both
  // returned arrays in ascending powers of w.
  function splitJwAsc(poly) {
    var n = poly.length - 1;
    var dr = new Array(n + 1).fill(0);
    var di = new Array(n + 1).fill(0);
    for (var i = 0; i < poly.length; i++) {
      var p = n - i;
      var c = poly[i];
      if (p % 2 === 0) {
        dr[p] += (p % 4 === 0 ? c : -c);
      } else {
        di[p] += (p % 4 === 1 ? c : -c);
      }
    }
    return { dr: dr, di: di };
  }

  /**
   * All non-negative gains for which D(s) + K*N(s) has a root on the
   * imaginary axis.  The K values are obtained analytically:
   *
   *   D(jw) + K N(jw) = 0
   *   =>  Dr*Ni - Di*Nr = 0   (eliminate K)
   *
   * This catches ordinary crossings as well as tangential touches and does
   * not depend on the sampled K grid.
   */
  function findCriticalGains(num, den, poles) {
    var dSplit = splitJwAsc(den);
    var nSplit = splitJwAsc(num);
    var rAsc = polySubAsc(
      polyMulAsc(dSplit.dr, nSplit.di),
      polyMulAsc(dSplit.di, nSplit.dr)
    );
    var rDesc = ascToDesc(rAsc);
    var values = [];

    function addValue(K, im) {
      if (!isFinite(K) || !isFinite(im) || K < -1e-7 || K > 1e12) return;
      if (K < 0) K = 0;
      var kTol = 1e-7 * Math.max(1, Math.abs(K));
      var iTol = 1e-7 * Math.max(1, Math.abs(im));
      for (var i = 0; i < values.length; i++) {
        if (Math.abs(values[i].K - K) <= kTol && Math.abs(values[i].im - im) <= iTol) return;
      }
      values.push({ K: K, im: Math.abs(im) });
    }

    // K = 0 is a marginal operating point when the open-loop system already
    // has a pole on the imaginary axis (integrator, undamped pair, ...).
    var openLoopStability = stabilityInfo(poles);
    if (openLoopStability.status === 'marginal') {
      var axisPoles = poles.filter(function (p) {
        return Math.abs(p.re) <= openLoopStability.tol;
      });
      if (axisPoles.length) {
        axisPoles.forEach(function (p) { addValue(0, Math.abs(p.im)); });
      } else {
        addValue(0, 0);
      }
    }

    if (isZeroPoly(rDesc)) {
      values.sort(function (a, b) { return a.K - b.K || a.im - b.im; });
      return { values: values, continuum: true };
    }

    var wr = roots(rDesc);
    for (var i = 0; i < wr.length; i++) {
      var z = wr[i];
      if (Math.abs(z.im) > 1e-6 * Math.max(1, Math.abs(z.re))) continue;
      var w = z.re;
      var Dv = polyEval(den, C(0, w));
      var Nv = polyEval(num, C(0, w));
      var n2 = Nv.re * Nv.re + Nv.im * Nv.im;
      if (n2 < 1e-24) continue;

      var K = -(Dv.re * Nv.re + Dv.im * Nv.im) / n2;
      if (!isFinite(K) || K < -1e-7 || K > 1e12) continue;
      if (K < 0) K = 0;

      var residual = cAdd(Dv, cScale(Nv, K));
      var resAbs = cAbs(residual);
      var scale = Math.max(1, cAbs(Dv), Math.abs(K) * cAbs(Nv));
      if (resAbs > 1e-6 * scale) continue;

      addValue(K, w);
    }

    // A double root of the resultant can arrive as two values only a few ulps
    // apart; collapse those for the UI.
    var unique = [];
    for (var q = 0; q < values.length; q++) {
      var v = values[q];
      var duplicate = false;
      for (var u = 0; u < unique.length; u++) {
        if (Math.abs(unique[u].K - v.K) <= 1e-6 * Math.max(1, Math.abs(v.K)) &&
            Math.abs(unique[u].im - v.im) <= 1e-6 * Math.max(1, Math.abs(v.im))) {
          duplicate = true;
          break;
        }
      }
      if (!duplicate) unique.push(v);
    }
    unique.sort(function (a, b) { return a.K - b.K || a.im - b.im; });
    return { values: unique, continuum: false };
  }

  function autoKmax(num, den, poles, zeros, breakaways, critical) {
    var d = den.length - num.length;
    var base = 1;
    poles.forEach(function (p) { base = Math.max(base, cAbs(p)); });
    zeros.forEach(function (z) { base = Math.max(base, cAbs(z)); });
    var ratio = Math.abs(den[0] / num[0]);
    if (!isFinite(ratio) || ratio <= 0) ratio = 1;
    var target;
    if (d > 0) {
      target = Math.pow(1.8 * base, d) * ratio;
    } else {
      target = 10 * Math.max(1, ratio);
    }
    if (!isFinite(target) || target <= 0) target = 10;

    // A break-away or re-entry point is a geometrically important gain.  If
    // one lies in the same broad range as the asymptotic estimate, include it
    // (plus a little margin) so the plotted locus actually splits there.
    if (breakaways && breakaways.length) {
      var maxUseful = 0;
      for (var i = 0; i < breakaways.length; i++) {
        var kb = breakaways[i].k;
        if (isFinite(kb) && kb > 0 && kb <= target * 80) maxUseful = Math.max(maxUseful, kb);
      }
      if (maxUseful > 0) target = Math.max(target, maxUseful * 1.18);
    }

    // Keep the first critical gains reachable by the slider whenever they are
    // in a reasonable neighborhood of the automatic range.
    if (critical && critical.values && critical.values.length) {
      var maxCritical = 0;
      for (var c = 0; c < critical.values.length; c++) {
        var kc = critical.values[c].K;
        if (isFinite(kc) && kc > 0 && kc <= target * 1000) maxCritical = Math.max(maxCritical, kc);
      }
      if (maxCritical > 0) target = Math.max(target, maxCritical * 1.12);
    }

    target = Math.min(Math.max(target, 1e-6), 1e12);
    return Math.min(Math.max(niceCeil(target), 1e-6), 1e12);
  }

  function niceCeil(x) {
    if (!isFinite(x) || x <= 0) return 1;
    var exp = Math.floor(Math.log10(x));
    var base = Math.pow(10, exp);
    var f = x / base;
    var n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return n * base;
  }

  function computeDataBounds(poles, zeros, branches, asymptotes, breakaways, crossings) {
    var xs = [], ys = [];
    function addPoint(re, im) {
      if (!isFinite(re) || !isFinite(im)) return;
      xs.push(re);
      ys.push(im);
    }
    poles.forEach(function (p) { addPoint(p.re, p.im); });
    zeros.forEach(function (z) { addPoint(z.re, z.im); });
    addPoint(0, 0);
    for (var b = 0; b < branches.length; b++) {
      var branch = branches[b];
      // Use every point; the fitted view should contain the whole plotted locus.
      for (var i = 0; i < branch.length; i++) addPoint(branch[i].z.re, branch[i].z.im);
    }
    breakaways.forEach(function (b) { addPoint(b.re, 0); });
    crossings.forEach(function (c) { addPoint(0, c.im); addPoint(0, -c.im); });
    if (asymptotes.centroid && asymptotes.count > 0) addPoint(asymptotes.centroid.re, asymptotes.centroid.im);

    if (!xs.length) { xs = [-1, 1]; ys = [-1, 1]; }
    var xMin = Math.min.apply(null, xs);
    var xMax = Math.max.apply(null, xs);
    var yMin = Math.min.apply(null, ys);
    var yMax = Math.max.apply(null, ys);

    var xSpan = xMax - xMin;
    var ySpan = yMax - yMin;
    if (xSpan < 1e-9) { xMin -= 0.5; xMax += 0.5; xSpan = 1; }
    if (ySpan < 1e-9) {
      var yc = (yMin + yMax) / 2;
      yMin = yc - Math.max(0.5, 0.28 * xSpan);
      yMax = yc + Math.max(0.5, 0.28 * xSpan);
      ySpan = yMax - yMin;
    }
    var minY = Math.max(0.28 * xSpan, 0.8);
    if (ySpan < minY) {
      var cy = (yMin + yMax) / 2;
      yMin = cy - minY / 2;
      yMax = cy + minY / 2;
    }
    xMin -= 0.06 * (xMax - xMin);
    xMax += 0.06 * (xMax - xMin);
    yMin -= 0.10 * (yMax - yMin);
    yMax += 0.10 * (yMax - yMin);
    return { xMin: xMin, xMax: xMax, yMin: yMin, yMax: yMax };
  }

  function computeLocus(num, den, options) {
    options = options || {};
    var poles = roots(den);
    var zeros = roots(num);
    var rel = den.length - num.length;
    var allBreakaways = findBreakaways(num, den, poles, zeros, Infinity);
    var critical = findCriticalGains(num, den, poles);
    var kMax = options.kMax;
    if (!(kMax > 0) || !isFinite(kMax)) kMax = autoKmax(num, den, poles, zeros, allBreakaways, critical);
    kMax = Math.min(Math.max(kMax, 1e-6), 1e12);
    var breakaways = allBreakaways.filter(function (b) { return b.k <= kMax * (1 + 1e-9); });

    var asymptotes = asymptoteInfo(poles, zeros);
    var realSegments = realAxisSegments(poles, zeros);
    var kGrid = makeKGrid(kMax, breakaways.map(function (b) { return b.k; }));

    var branches = poles.map(function (p) { return [{ k: 0, z: p }]; });
    var sampleRoots = new Array(kGrid.length);
    var prev = poles.slice();
    sampleRoots[0] = prev;

    for (var g = 1; g < kGrid.length; g++) {
      var K = kGrid[g];
      var current = closedLoopPoles(num, den, K);
      sampleRoots[g] = current;
      if (!current.length) continue;
      if (current.length !== prev.length) {
        // Degree changed.  Re-seed matching for the branches that remain.
        var m = Math.min(current.length, branches.length);
        var matched = permuteRoots(prev.slice(0, m), current.slice(0, m));
        for (var i = 0; i < m; i++) branches[i].push({ k: K, z: matched[i] });
        prev = current;
        continue;
      }
      var ordered = permuteRoots(prev, current);
      for (var j = 0; j < ordered.length; j++) branches[j].push({ k: K, z: ordered[j] });
      prev = ordered;
    }

    var crossings = [];
    if (!critical.continuum) {
      critical.values.forEach(function (c) {
        if (c.K > 0 && c.K <= kMax * (1 + 1e-9)) crossings.push({ k: c.K, im: c.im });
      });
    }
    if (!crossings.length && !critical.continuum) {
      // Fallback for numerically awkward resultants.
      crossings = findImaginaryCrossings(num, den, kGrid, sampleRoots, kMax);
    }
    var bounds = computeDataBounds(poles, zeros, branches, asymptotes, breakaways, crossings);

    return {
      num: num,
      den: den,
      poles: poles,
      zeros: zeros,
      relativeDegree: rel,
      kMax: kMax,
      kGrid: kGrid,
      branches: branches,
      asymptotes: asymptotes,
      realSegments: realSegments,
      breakaways: breakaways,
      crossings: crossings,
      critical: critical,
      bounds: bounds
    };
  }

  /* ------------------------------------------------------------------ *
   * Stability, dominant poles and damping metrics
   * ------------------------------------------------------------------ */

  function stabilityInfo(poles) {
    var scale = 1;
    for (var i = 0; i < poles.length; i++) scale = Math.max(scale, cAbs(poles[i]));
    var tol = 1e-6 * scale;
    var maxRe = -Infinity;
    for (var j = 0; j < poles.length; j++) maxRe = Math.max(maxRe, poles[j].re);
    var status, label, detail;
    if (maxRe > tol) {
      status = 'unstable';
      label = '不稳定';
      detail = '存在右半 s 平面的闭环极点';
    } else if (maxRe >= -tol) {
      status = 'marginal';
      label = '临界稳定';
      detail = '存在位于虚轴上的闭环极点';
    } else {
      status = 'stable';
      label = '稳定';
      detail = '全部闭环极点均位于左半 s 平面';
    }
    return { status: status, label: label, detail: detail, maxRe: maxRe, tol: tol };
  }

  function dominantInfo(poles) {
    var scale = 1;
    for (var i = 0; i < poles.length; i++) scale = Math.max(scale, cAbs(poles[i]));
    var tol = 1e-6 * scale;
    if (!poles.length) {
      return { dominant: [], complex: null, zeta: null, omegaN: null, omegaD: null, realDominant: true };
    }
    var maxRe = -Infinity;
    for (var j = 0; j < poles.length; j++) maxRe = Math.max(maxRe, poles[j].re);
    var dominant = poles.filter(function (p) { return Math.abs(p.re - maxRe) <= tol; });
    var complexPoles = poles.filter(function (p) { return Math.abs(p.im) > 1e-7 * scale; });
    var chosen = null;
    if (complexPoles.length) {
      var best = -Infinity;
      for (var k = 0; k < complexPoles.length; k++) {
        if (complexPoles[k].re > best) {
          best = complexPoles[k].re;
          chosen = complexPoles[k];
        }
      }
    }
    var zeta = null, omegaN = null, omegaD = null;
    if (chosen) {
      var mag = cAbs(chosen);
      if (mag > 1e-14) {
        omegaN = mag;
        omegaD = Math.abs(chosen.im);
        zeta = -chosen.re / mag;
      }
    }
    return {
      dominant: dominant,
      complex: chosen,
      zeta: zeta,
      omegaN: omegaN,
      omegaD: omegaD,
      realDominant: dominant.every(function (p) { return Math.abs(p.im) <= 1e-7 * scale; })
    };
  }

  /* ------------------------------------------------------------------ *
   * Frequency response: Bode / Nyquist
   * ------------------------------------------------------------------ */

  function polyEvalJw(poly, omega) {
    var re = 0, im = 0;
    for (var i = 0; i < poly.length; i++) {
      var nextRe = poly[i] - im * omega;
      var nextIm = re * omega;
      re = nextRe;
      im = nextIm;
    }
    return C(re, im);
  }

  function frequencyResponse(num, den, omega) {
    var n = polyEvalJw(num, omega);
    var d = polyEvalJw(den, omega);
    var dm = cAbs(d);
    if (!isFinite(dm) || dm < 1e-300) {
      return { omega: omega, re: NaN, im: NaN, mag: Infinity, phase: NaN };
    }
    var value = cDiv(n, d);
    return {
      omega: omega,
      re: value.re,
      im: value.im,
      mag: cAbs(value),
      phase: Math.atan2(value.im, value.re) * 180 / Math.PI
    };
  }

  function frequencyBreakpoints(num, den) {
    var rootsAll = roots(den).concat(roots(num));
    var values = [];
    for (var i = 0; i < rootsAll.length; i++) {
      var magnitude = cAbs(rootsAll[i]);
      if (isFinite(magnitude) && magnitude > 1e-9) values.push(magnitude);
    }
    values.sort(function (a, b) { return a - b; });
    return values;
  }

  function unwrapPhase(phase) {
    if (!phase.length) return phase;
    var out = phase.slice();
    for (var i = 1; i < out.length; i++) {
      while (out[i] - out[i - 1] > 180) out[i] -= 360;
      while (out[i] - out[i - 1] < -180) out[i] += 360;
    }
    return out;
  }

  function findCrossings(logOmega, values, target) {
    var hits = [];
    for (var i = 1; i < values.length; i++) {
      var a = values[i - 1] - target;
      var b = values[i] - target;
      if (a === 0) {
        hits.push(10 ** logOmega[i - 1]);
      } else if (a * b < 0) {
        var t = a / (a - b);
        hits.push(10 ** (logOmega[i - 1] + (logOmega[i] - logOmega[i - 1]) * t));
      }
    }
    return hits;
  }

  function wrap180(deg) {
    var value = deg;
    while (value > 180) value -= 360;
    while (value <= -180) value += 360;
    return value;
  }

  /**
   * Compute a dense log-spaced Bode data set plus gain/phase margins.
   * The transfer function is the open-loop G(s); K does not scale it.
   */
  function computeFrequencyResponse(num, den, options) {
    options = options || {};
    var breaks = frequencyBreakpoints(num, den);
    var lo, hi;
    if (breaks.length) {
      lo = Math.max(1e-4, breaks[0] / 1000);
      hi = Math.min(1e7, breaks[breaks.length - 1] * 1000);
    } else {
      lo = 0.01;
      hi = 100;
    }
    if (!(hi > lo)) { lo = 0.01; hi = 100; }

    var sampleCount = Math.max(200, Math.min(1600, options.samples || 720));
    var logs = [];
    for (var i = 0; i < sampleCount; i++) {
      logs.push(Math.log10(lo) + (Math.log10(hi) - Math.log10(lo)) * i / (sampleCount - 1));
    }
    for (var b = 0; b < breaks.length; b++) {
      var lb = Math.log10(breaks[b]);
      if (lb > Math.log10(lo) && lb < Math.log10(hi)) logs.push(lb);
    }
    logs.sort(function (a, c) { return a - c; });
    var unique = [];
    for (var j = 0; j < logs.length; j++) {
      if (!unique.length || Math.abs(logs[j] - unique[unique.length - 1]) > 1e-8) unique.push(logs[j]);
    }
    logs = unique;

    var omega = [], magDb = [], phaseDeg = [], points = [];
    for (var k = 0; k < logs.length; k++) {
      var w = 10 ** logs[k];
      var response = frequencyResponse(num, den, w);
      omega.push(w);
      points.push({ omega: w, re: response.re, im: response.im });
      magDb.push(isFinite(response.mag) && response.mag > 0
        ? 20 * Math.log10(response.mag)
        : -300);
      phaseDeg.push(isFinite(response.phase) ? response.phase : 0);
    }
    phaseDeg = unwrapPhase(phaseDeg);

    var gainCrossings = findCrossings(logs, magDb, 0);
    var phaseCrossings = findCrossings(logs, phaseDeg, -180);
    var margins = {
      gainCrossovers: gainCrossings,
      phaseCrossovers: phaseCrossings,
      gainCrossover: gainCrossings.length ? gainCrossings[0] : null,
      phaseCrossover: phaseCrossings.length ? phaseCrossings[0] : null,
      gainMarginDb: null,
      phaseMarginDeg: null
    };

    if (margins.gainCrossover !== null) {
      var wc = margins.gainCrossover;
      var responseAtWc = frequencyResponse(num, den, wc);
      if (isFinite(responseAtWc.phase)) {
        margins.phaseMarginDeg = wrap180(180 + responseAtWc.phase);
      }
    }
    if (margins.phaseCrossover !== null) {
      var wpc = margins.phaseCrossover;
      var responseAtWpc = frequencyResponse(num, den, wpc);
      if (isFinite(responseAtWpc.mag) && responseAtWpc.mag > 0) {
        margins.gainMarginDb = -20 * Math.log10(responseAtWpc.mag);
      }
    }

    // Number of integrators in G(s), useful for the low-frequency phase.
    var type = 0;
    var d = trimPoly(den);
    for (var t = d.length - 1; t >= 0 && Math.abs(d[t]) <= 1e-12; t--) type++;
    var z = trimPoly(num);
    for (var zt = z.length - 1; zt >= 0 && Math.abs(z[zt]) <= 1e-12; zt--) type--;

    return {
      num: num,
      den: den,
      omega: omega,
      logOmega: logs,
      magDb: magDb,
      phaseDeg: phaseDeg,
      points: points,
      logMin: logs[0],
      logMax: logs[logs.length - 1],
      margins: margins,
      type: type
    };
  }

  /**
   * Straight-line asymptotic Bode magnitude.
   *
   * At low frequency G(s) ~ Klow / s^v (or Klow*s^|v| for v < 0), so the
   * asymptote starts at 20log|Klow| on the omega=1 axis and has slope
   * -v*20 dB/dec. Every real pole/zero bends the slope by -/+20 dB/dec;
   * a complex conjugate pair bends it by -/+40 dB/dec.
   */
  function computeBodeAsymptote(num, den, options) {
    options = options || {};
    function withoutTrailingZeros(poly) {
      var end = poly.length;
      while (end > 1 && Math.abs(poly[end - 1]) <= 1e-12) end--;
      return poly.slice(0, end);
    }
    function trailingZeros(poly) {
      var count = 0;
      for (var i = poly.length - 1; i >= 0 && Math.abs(poly[i]) <= 1e-12; i--) count++;
      return count;
    }

    var n = trimPoly(num);
    var d = trimPoly(den);
    var numZeros = trailingZeros(n);
    var denZeros = trailingZeros(d);
    var type = denZeros - numZeros;
    var nBase = withoutTrailingZeros(n);
    var dBase = withoutTrailingZeros(d);
    var klow = dBase[dBase.length - 1] === 0
      ? 0
      : nBase[nBase.length - 1] / dBase[dBase.length - 1];
    var lowSlope = -type * 20;
    var l1 = Math.abs(klow) > 0 ? 20 * Math.log10(Math.abs(klow)) : -300;

    var corners = [];
    function addCorner(omega, delta, kind) {
      if (!(omega > 1e-9) || !isFinite(omega) || !isFinite(delta)) return;
      for (var i = 0; i < corners.length; i++) {
        if (Math.abs(corners[i].omega - omega) <= 1e-7 * Math.max(1, omega)) {
          corners[i].delta += delta;
          if (corners[i].kind !== kind) corners[i].kind = 'pole-zero';
          return;
        }
      }
      corners.push({ omega: omega, delta: delta, kind: kind });
    }

    var poles = roots(den);
    var zeros = roots(num);
    function addRoot(root, isPole) {
      var tolerance = 1e-7 * Math.max(1, cAbs(root));
      if (Math.abs(root.im) <= tolerance) {
        if (Math.abs(root.re) <= 1e-9) return; // origin is represented by type
        addCorner(Math.abs(root.re), isPole ? -20 : 20, isPole ? 'pole' : 'zero');
      } else if (root.im > 0) {
        addCorner(cAbs(root), isPole ? -40 : 40, isPole ? 'complex-pole' : 'complex-zero');
      }
    }
    poles.forEach(function (root) { addRoot(root, true); });
    zeros.forEach(function (root) { addRoot(root, false); });
    corners.sort(function (a, b) { return a.omega - b.omega; });

    var logMin = isFinite(options.logMin) ? options.logMin : -3;
    var logMax = isFinite(options.logMax) ? options.logMax : 3;
    var inRange = corners.filter(function (corner) {
      var log = Math.log10(corner.omega);
      return log > logMin && log < logMax;
    });

    function valueAt(logOmega) {
      var value = l1 + lowSlope * logOmega;
      for (var i = 0; i < corners.length; i++) {
        var logCorner = Math.log10(corners[i].omega);
        if (logOmega > logCorner) value += corners[i].delta * (logOmega - logCorner);
      }
      return value;
    }

    var points = [{ omega: 10 ** logMin, db: valueAt(logMin) }];
    inRange.forEach(function (corner) {
      points.push({ omega: corner.omega, db: valueAt(Math.log10(corner.omega)) });
    });
    points.push({ omega: 10 ** logMax, db: valueAt(logMax) });

    var slopes = [];
    var slope = lowSlope;
    for (var i = 0; i < points.length - 1; i++) {
      slopes.push({ from: points[i].omega, to: points[i + 1].omega, slope: slope });
      var corner = inRange[i];
      if (corner) slope += corner.delta;
    }

    return {
      klow: klow,
      lowSlope: lowSlope,
      l1: l1,
      type: type,
      corners: inRange,
      allCorners: corners,
      points: points,
      slopes: slopes,
      logMin: logMin,
      logMax: logMax
    };
  }

  /**
   * Nyquist data for G(jw), w from 0..infinity plus its conjugate mirror.
   */
  function computeNyquist(num, den, frequency) {
    frequency = frequency || computeFrequencyResponse(num, den, { samples: 900 });
    var positive = [];
    var type = frequency.type || 0;
    if (type <= 0) {
      var atZero = frequencyResponse(num, den, 0);
      if (isFinite(atZero.re) && isFinite(atZero.im)) {
        positive.push({ omega: 0, re: atZero.re, im: atZero.im });
      }
    }
    for (var i = 0; i < frequency.points.length; i++) {
      var point = frequency.points[i];
      if (isFinite(point.re) && isFinite(point.im)) {
        positive.push({ omega: point.omega, re: point.re, im: point.im });
      }
    }
    var negative = [];
    for (var j = 0; j < positive.length; j++) {
      negative.push({ omega: -positive[j].omega, re: positive[j].re, im: -positive[j].im });
    }

    var all = positive.concat(negative);
    var radii = [];
    for (var k = 0; k < all.length; k++) {
      if (isFinite(all[k].re) && isFinite(all[k].im)) {
        radii.push(Math.hypot(all[k].re, all[k].im));
      }
    }
    radii.sort(function (a, b) { return a - b; });

    // Low-frequency integrator tails can reach hundreds. Keep the central
    // Nyquist shape readable and report that the tail is clipped.
    var p70 = radii.length ? radii[Math.floor(radii.length * 0.70)] : 1;
    var limit = Math.min(5, Math.max(2, p70 * 0.65));
    var xs = [], ys = [], clipped = false;
    for (var m = 0; m < all.length; m++) {
      var point = all[m];
      if (!isFinite(point.re) || !isFinite(point.im)) continue;
      if (Math.hypot(point.re, point.im) > limit) { clipped = true; continue; }
      xs.push(point.re);
      ys.push(point.im);
    }
    var bounds = { xMin: -1.2, xMax: 1.2, yMin: -1, yMax: 1 };
    if (xs.length) {
      bounds.xMin = Math.min(-1.2, Math.min.apply(null, xs));
      bounds.xMax = Math.max(1.2, Math.max.apply(null, xs));
      bounds.yMin = Math.min(-0.8, Math.min.apply(null, ys));
      bounds.yMax = Math.max(0.8, Math.max.apply(null, ys));
      var padX = (bounds.xMax - bounds.xMin) * 0.08 || 0.2;
      var padY = (bounds.yMax - bounds.yMin) * 0.08 || 0.2;
      bounds.xMin -= padX;
      bounds.xMax += padX;
      bounds.yMin -= padY;
      bounds.yMax += padY;
    }
    return {
      positive: positive,
      negative: negative,
      bounds: bounds,
      clipLimit: limit,
      clipped: clipped,
      omegaMin: positive.length ? positive[0].omega : 0,
      omegaMax: positive.length ? positive[positive.length - 1].omega : 0,
      type: type
    };
  }

  /* ------------------------------------------------------------------ *
   * Public API
   * ------------------------------------------------------------------ */

  return {
    C: C,
    cAdd: cAdd,
    cSub: cSub,
    cMul: cMul,
    cDiv: cDiv,
    cAbs: cAbs,
    cScale: cScale,
    cNeg: cNeg,
    cSqrt: cSqrt,
    trimPoly: trimPoly,
    polyAdd: polyAdd,
    polySub: polySub,
    polyMul: polyMul,
    polyDerivative: polyDerivative,
    polyDivmod: polyDivmod,
    polyGcd: polyGcd,
    squareFreePart: squareFreePart,
    polyEval: polyEval,
    polyEvalReal: polyEvalReal,
    polyDegree: polyDegree,
    polyToString: polyToString,
    roots: roots,
    parseRationalExpression: parseRationalExpression,
    parseCoeffList: parseCoeffList,
    parseTransferFunction: parseTransferFunction,
    polynomialFromCoefficients: polynomialFromCoefficients,
    closedLoopPoles: closedLoopPoles,
    asymptoteInfo: asymptoteInfo,
    realAxisSegments: realAxisSegments,
    autoKmax: autoKmax,
    niceCeil: niceCeil,
    computeLocus: computeLocus,
    findCriticalGains: findCriticalGains,
    stabilityInfo: stabilityInfo,
    dominantInfo: dominantInfo,
    frequencyResponse: frequencyResponse,
    computeFrequencyResponse: computeFrequencyResponse,
    computeBodeAsymptote: computeBodeAsymptote,
    computeNyquist: computeNyquist,
    formatNumber: formatNumber,
    complexToString: complexToString
  };
});
