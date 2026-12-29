// Run from the repository root with Node.js 20+ using node --test benchmark.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
require('./mnist.js');
require('./model.js');

const model = globalThis.DigitModel;
for (const [name, expected] of [['Original', 9511], ['Tuned', 9514], ['From scratch', 9116]]) {
  test(name + ' reproduces the published MNIST score', () => {
    const {correct, preds, counts} = model.benchmark(model.decode(model.keys[name]));
    assert.equal(preds.length, 10000);
    assert.equal(correct, expected);
    const matrix = new Uint16Array(100);
    preds.forEach((digit, i) => matrix[10 * model.labels[i] + digit]++);
    assert.deepEqual(counts, matrix);
    assert.equal(matrix.reduce((sum, n, i) => sum + (i % 11 === 0 ? n : 0), 0), expected);
  });
}
