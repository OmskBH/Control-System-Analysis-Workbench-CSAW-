/*
 * Run with:  node tests/core.test.js
 * The browser UI uses exactly the same RootLocusCore implementation.
 */
'use strict';

const assert = require('assert');
const core = require('../rootlocus-core.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('ok   ' + name);
  } catch (err) {
    console.error('FAIL ' + name);
    throw err;
  }
}
function close(a, b, eps) {
  assert.ok(Math.abs(a - b) <= (eps || 1e-6), a + ' != ' + b);
}
function closeComplex(z, re, im, eps) {
  close(z.re, re, eps);
  close(z.im, im, eps);
}

test('expression parser handles implicit multiplication', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '1/(s*(s+1))' });
  assert.deepStrictEqual(tf.num, [1]);
  assert.deepStrictEqual(tf.den, [1, 1, 0]);
  const tf2 = core.parseTransferFunction({ mode: 'expr', expression: '(s+2)/(s^2+2*s+5)' });
  assert.deepStrictEqual(tf2.num, [1, 2]);
  assert.deepStrictEqual(tf2.den, [1, 2, 5]);
  const tf3 = core.parseTransferFunction({ mode: 'expr', expression: '1/(2s(s+1))' });
  assert.deepStrictEqual(tf3.den, [2, 2, 0]);
});

test('coefficient input accepts brackets and whitespace', () => {
  const tf = core.parseTransferFunction({
    mode: 'coeff',
    numerator: '[1]',
    denominator: '[1, 3, 2, 0]'
  });
  assert.deepStrictEqual(tf.num, [1]);
  assert.deepStrictEqual(tf.den, [1, 3, 2, 0]);
});

test('input validation rejects invalid orders and syntax', () => {
  assert.throws(() => core.parseTransferFunction({ mode: 'expr', expression: '1/(s^7+1)' }), /6 阶/);
  assert.throws(() => core.parseTransferFunction({ mode: 'expr', expression: '1/(s+1)^2)^' }), /括号|语法|意外|多余/);
  assert.throws(() => core.parseTransferFunction({ mode: 'coeff', numerator: '[1,0,0]', denominator: '[1,1]' }), /分子阶数/);
  assert.throws(() => core.parseTransferFunction({ mode: 'coeff', numerator: '[1]', denominator: '[0,0]' }), /不能全为 0/);
});

test('quadratic roots and repeated roots are accurate', () => {
  const r = core.roots([1, 1, 6]);
  closeComplex(r[0], -0.5, Math.sqrt(23) / 2);
  closeComplex(r[1], -0.5, -Math.sqrt(23) / 2);
  const rr = core.roots([1, 6, 15, 20, 15, 6, 1]); // (s+1)^6
  assert.strictEqual(rr.length, 6);
  rr.forEach((z) => closeComplex(z, -1, 0, 1e-8));
});

test('second-order locus has the expected geometry', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '1/(s*(s+1))' });
  const L = core.computeLocus(tf.num, tf.den, {});
  assert.strictEqual(L.poles.length, 2);
  assert.strictEqual(L.zeros.length, 0);
  assert.strictEqual(L.asymptotes.count, 2);
  close(L.asymptotes.centroid.re, -0.5);
  assert.deepStrictEqual(L.realSegments, [[-1, 0]]);
  assert.strictEqual(L.breakaways.length, 1);
  close(L.breakaways[0].re, -0.5);
  close(L.breakaways[0].k, 0.25);
  assert.strictEqual(L.crossings.length, 0);

  const p0 = core.closedLoopPoles(tf.num, tf.den, 0);
  closeComplex(p0[0], 0, 0);
  closeComplex(p0[1], -1, 0);
  const p1 = core.closedLoopPoles(tf.num, tf.den, 1);
  closeComplex(p1[0], -0.5, Math.sqrt(3) / 2);
  closeComplex(p1[1], -0.5, -Math.sqrt(3) / 2);
});

test('third-order locus finds break-away and jw crossing', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '1/(s*(s+1)*(s+2))' });
  const L = core.computeLocus(tf.num, tf.den, {});
  assert.strictEqual(L.asymptotes.count, 3);
  close(L.asymptotes.centroid.re, -1);
  assert.deepStrictEqual(L.realSegments, [[-Infinity, -2], [-1, 0]]);
  assert.strictEqual(L.breakaways.length, 1);
  close(L.breakaways[0].re, -0.4226497308);
  close(L.breakaways[0].k, 0.3849001795);
  assert.strictEqual(L.crossings.length, 1);
  close(L.crossings[0].k, 6, 1e-4);
  close(L.crossings[0].im, Math.SQRT2, 1e-4);
});

test('critical gains are found analytically', () => {
  const third = core.parseTransferFunction({ mode: 'expr', expression: '1/(s*(s+1)*(s+2))' });
  const L3 = core.computeLocus(third.num, third.den, {});
  assert.ok(L3.critical && !L3.critical.continuum);
  assert.strictEqual(L3.critical.values.length, 2);
  assert.strictEqual(L3.critical.values[0].K, 0);
  close(L3.critical.values[1].K, 6, 1e-9);
  close(L3.critical.values[1].im, Math.SQRT2, 1e-7);

  const fourth = core.parseTransferFunction({ mode: 'expr', expression: '1/(s*(s+1)*(s+2)*(s+3))' });
  const L4 = core.computeLocus(fourth.num, fourth.den, {});
  const positive4 = L4.critical.values.filter((x) => x.K > 0);
  assert.strictEqual(positive4.length, 1);
  close(positive4[0].K, 10, 1e-7);
  close(positive4[0].im, 1, 1e-7);

  const noCrossing = core.parseTransferFunction({ mode: 'expr', expression: '(s+2)/(s^2+2*s+5)' });
  assert.strictEqual(core.computeLocus(noCrossing.num, noCrossing.den, {}).critical.values.length, 0);

  const continuum = core.parseTransferFunction({ mode: 'expr', expression: '1/(s^2+1)' });
  assert.strictEqual(core.computeLocus(continuum.num, continuum.den, {}).critical.continuum, true);
});

test('stability classification crosses at the imaginary axis', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '1/(s*(s+1)*(s+2))' });
  assert.strictEqual(core.stabilityInfo(core.closedLoopPoles(tf.num, tf.den, 5.9)).status, 'stable');
  assert.strictEqual(core.stabilityInfo(core.closedLoopPoles(tf.num, tf.den, 6)).status, 'marginal');
  assert.strictEqual(core.stabilityInfo(core.closedLoopPoles(tf.num, tf.den, 6.1)).status, 'unstable');
});

test('damping ratio and natural frequency match the complex pair', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '1/(s*(s+1))' });
  const d = core.dominantInfo(core.closedLoopPoles(tf.num, tf.den, 1));
  close(d.zeta, 0.5);
  close(d.omegaN, 1);
  close(d.omegaD, Math.sqrt(3) / 2);
  assert.strictEqual(d.realDominant, false);
});

test('auto gain includes a re-entry point and finite-zero geometry', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '(s+2)/(s^2+2*s+5)' });
  const L = core.computeLocus(tf.num, tf.den, {});
  assert.ok(L.kMax >= 10);
  assert.strictEqual(L.zeros.length, 1);
  close(L.zeros[0].re, -2);
  assert.strictEqual(L.asymptotes.count, 1);
  close(L.asymptotes.centroid.re, 0);
  assert.strictEqual(L.breakaways.length, 1);
  close(L.breakaways[0].re, -4.2360679775);
  close(L.breakaways[0].k, 6.472135955);
  assert.deepStrictEqual(L.realSegments, [[-Infinity, -2]]);
});

test('6th-order system is supported', () => {
  const tf = core.parseTransferFunction({
    mode: 'expr',
    expression: '1/(s*(s+1)*(s+2)*(s+3)*(s+4)*(s+5))'
  });
  const L = core.computeLocus(tf.num, tf.den, {});
  assert.strictEqual(L.poles.length, 6);
  assert.strictEqual(L.branches.length, 6);
  assert.ok(L.branches[0].length > 800);
  assert.ok(isFinite(L.kMax));
  const p = core.closedLoopPoles(tf.num, tf.den, L.kMax * 0.01);
  assert.strictEqual(p.length, 6);
});

test('number formatting preserves integer trailing zeros', () => {
  assert.strictEqual(core.formatNumber(1000, 4), '1000');
  assert.strictEqual(core.formatNumber(100, 4), '100');
  assert.strictEqual(core.formatNumber(1.2, 4), '1.2');
});

test('frequency response matches first-order Bode values', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '1/(s+1)' });
  const atOne = core.frequencyResponse(tf.num, tf.den, 1);
  close(atOne.mag, Math.SQRT1_2, 1e-9);
  close(atOne.phase, -45, 1e-9);
  close(20 * Math.log10(atOne.mag), -3.0102999566, 1e-7);

  const atTen = core.frequencyResponse(tf.num, tf.den, 10);
  close(atTen.mag, 1 / Math.sqrt(101), 1e-9);
  close(atTen.phase, -84.2894068625, 1e-7);

  const F = core.computeFrequencyResponse(tf.num, tf.den, {});
  assert.ok(F.omega.length >= 700);
  assert.ok(F.logMax > F.logMin);
  assert.strictEqual(F.type, 0);
});

test('Bode margins match the third-order crossing example', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '1/(s*(s+1)*(s+2))' });
  const F = core.computeFrequencyResponse(tf.num, tf.den, {});
  close(F.margins.gainCrossover, 0.4457423746, 1e-7);
  close(F.margins.phaseCrossover, Math.SQRT2, 1e-7);
  close(F.margins.gainMarginDb, 15.5630250077, 1e-7);
  close(F.margins.phaseMarginDeg, 53.4112055649, 1e-7);
  assert.strictEqual(F.type, 1);
});

test('asymptotic Bode corners and piecewise slopes', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '1/(s*(s+1)*(s+2))' });
  const F = core.computeFrequencyResponse(tf.num, tf.den, {});
  const A = core.computeBodeAsymptote(tf.num, tf.den, { logMin: F.logMin, logMax: F.logMax });
  close(A.klow, 0.5, 1e-12);
  close(A.lowSlope, -20, 1e-12);
  close(A.l1, -6.0205999133, 1e-9);
  assert.deepStrictEqual(A.corners.map((c) => c.omega), [1, 2]);
  assert.deepStrictEqual(A.slopes.map((s) => s.slope), [-20, -40, -60]);
  close(A.points[0].db, 53.9794000867, 1e-9);
  close(A.points[A.points.length - 1].db, -198.0618, 1e-3);

  const first = core.parseTransferFunction({ mode: 'expr', expression: '1/(s+1)' });
  const F1 = core.computeFrequencyResponse(first.num, first.den, {});
  const A1 = core.computeBodeAsymptote(first.num, first.den, { logMin: F1.logMin, logMax: F1.logMax });
  close(A1.lowSlope, 0, 1e-12);
  assert.deepStrictEqual(A1.corners.map((c) => c.omega), [1]);
});

test('first-order Nyquist starts at the DC gain', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '1/(s+1)' });
  const F = core.computeFrequencyResponse(tf.num, tf.den, {});
  const N = core.computeNyquist(tf.num, tf.den, F);
  close(N.positive[0].re, 1, 1e-9);
  close(N.positive[0].im, 0, 1e-9);
  assert.ok(N.bounds.xMin < -1 && N.bounds.xMax > 1);
});

test('Nyquist data includes both frequency halves and finite bounds', () => {
  const tf = core.parseTransferFunction({ mode: 'expr', expression: '1/(s*(s+1)*(s+2))' });
  const F = core.computeFrequencyResponse(tf.num, tf.den, {});
  const N = core.computeNyquist(tf.num, tf.den, F);
  assert.strictEqual(N.positive.length, N.negative.length);
  assert.ok(N.positive.length > 500);
  close(N.negative[0].re, N.positive[0].re, 1e-12);
  close(N.negative[0].im, -N.positive[0].im, 1e-12);
  assert.ok(N.bounds.xMin < -1 && N.bounds.xMax > 0);
  assert.ok(N.bounds.yMin < 0 && N.bounds.yMax > 0);
  assert.strictEqual(N.clipped, true);
});

console.log('\n' + passed + ' tests passed.');
