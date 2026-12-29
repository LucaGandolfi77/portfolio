import test from 'node:test';
import assert from 'node:assert/strict';
import {
  modPow, gcd, egcdIter, modInv, isProbablyPrime, generateKeypair,
  rsaEncryptInt, rsaDecryptInt, rsaCrtDecrypt,
  isqrt, trialDivision, fermatFactor, pollardRho, factorize,
  caesarShift, vigenere, atbash, railFence, xorText, xorHex,
  italianScore, bruteForceCaesar, frequencyAnalysis,
  derivePbkdf2, deriveHkdf, sha256Hex, findPow,
  bytesToBigInt, bigIntToBytes, bigIntToText, toHexBytes, fromHexBytes
} from '../js/crypto-core.js';

const P = 61n, Q = 53n, N = 3233n, PHI = 3120n, E = 17n, D = 2753n;

test('modular arithmetic: modPow, gcd, egcd and modInv', () => {
  assert.equal(modPow(2n, 10n, 1000n), 24n);
  assert.equal(modPow(4n, 13n, 497n), 445n);
  assert.equal(gcd(1071n, 462n), 21n);
  const eg = egcdIter(240n, 46n);
  assert.equal(eg.g, 2n);
  assert.equal(240n * eg.x + 46n * eg.y, 2n);
  assert.equal(modInv(E, PHI), D);
  assert.equal(modInv(4n, 8n), null);
});

test('Miller-Rabin recognises primes and composites', () => {
  for (const p of [2n, 3n, 5n, 61n, 53n, 65537n, 104729n]) assert.equal(isProbablyPrime(p), true, String(p));
  for (const c of [0n, 1n, 4n, 9n, 561n, 1105n, 3233n]) assert.equal(isProbablyPrime(c), false, String(c));
});

test('key generation produces valid small keypairs', async () => {
  const k = await generateKeypair(32);
  assert.equal(k.n, k.p * k.q);
  assert.equal(k.phi, (k.p - 1n) * (k.q - 1n));
  assert.equal(gcd(k.e, k.phi), 1n);
  assert.equal((k.e * k.d) % k.phi, 1n);
  assert.ok(isProbablyPrime(k.p) && isProbablyPrime(k.q));
});

test('textbook RSA round-trip and CRT decryption agree', () => {
  const key = { p: P, q: Q, n: N, e: E, d: D, phi: PHI };
  for (const m of [2n, 42n, 65n, 1000n, N - 1n]) {
    const c = rsaEncryptInt(m, key.e, key.n);
    assert.equal(rsaDecryptInt(c, key.d, key.n), m);
    const crt = rsaCrtDecrypt(c, key);
    assert.equal(crt.m, m);
    assert.equal(crt.dp, D % (P - 1n));
    assert.equal(crt.dq, D % (Q - 1n));
    assert.equal(crt.qInv, modInv(Q, P));
  }
});

test('byte / bigint / hex helpers round-trip', () => {
  assert.equal(toHexBytes(new Uint8Array([0, 15, 255])), '000fff');
  assert.deepEqual([...fromHexBytes('000fff')], [0, 15, 255]);
  assert.equal(bytesToBigInt(new Uint8Array([1, 0])), 256n);
  assert.deepEqual([...bigIntToBytes(256n)], [1, 0]);
  assert.equal(bigIntToText(bytesToBigInt(new TextEncoder().encode('ciao'))), 'ciao');
});

test('factorization lab: trial, Fermat, Pollard rho and factorize', () => {
  assert.equal(isqrt(15n), 3n);
  assert.equal(isqrt(16n), 4n);
  assert.deepEqual(trialDivision(10403n).factor, 101n);
  assert.equal(trialDivision(65537n).factor, null);
  const fermat = fermatFactor(1009n * 1013n);
  assert.equal(fermat.factor, 1009n);
  assert.equal(fermat.other, 1013n);
  const rho = pollardRho(10403n, { maxSteps: 5000 });
  assert.equal(rho.factor * rho.other, 10403n);
  assert.ok(rho.factor === 101n || rho.factor === 103n);
  const auto = factorize(10403n);
  assert.equal(auto.factor * auto.other, 10403n);
  assert.equal(factorize(7n).factor, null);
});

test('classical ciphers encrypt and decrypt', () => {
  assert.equal(caesarShift('abc XYZ', 3), 'def ABC');
  assert.equal(caesarShift(caesarShift('perché', 7), -7), 'perché');
  assert.equal(vigenere('ATTACKATDAWN', 'LEMON'), 'LXFOPVEFRNHR');
  assert.equal(vigenere('LXFOPVEFRNHR', 'LEMON', true), 'ATTACKATDAWN');
  assert.equal(atbash('abcXYZ'), 'zyxCBA');
  assert.equal(atbash(atbash('Ciao 2026!')), 'Ciao 2026!');
  const rails = railFence('WEAREDISCOVEREDFLEEATONCE', 3);
  assert.equal(rails, 'WECRLTEERDSOEEFEAOCAIVDEN');
  assert.equal(railFence(rails, 3, true), 'WEAREDISCOVEREDFLEEATONCE');
  const enc = xorText('hello', 'key');
  assert.equal(xorHex(enc, 'key'), 'hello');
});

test('frequency analysis and Caesar brute force rank the plaintext first', () => {
  const plain = 'questa e una frase italiana con molte vocali e lettere comuni per il test';
  const shifted = caesarShift(plain, 7);
  const ranking = bruteForceCaesar(shifted);
  assert.equal(ranking[0].sh, 7);
  assert.ok(italianScore(plain) > italianScore('zzz qqq xxx'));
  const freq = frequencyAnalysis(plain);
  assert.ok(freq.total > 40);
  assert.ok(freq.rows[0].pct >= freq.rows[freq.rows.length - 1].pct);
});

test('KDF, SHA-256 and proof-of-work helpers', async () => {
  const salt = new TextEncoder().encode('salt');
  const pb = await derivePbkdf2('password', salt, 1000);
  assert.equal(pb.length, 32);
  const pb2 = await derivePbkdf2('password', salt, 1000);
  assert.deepEqual([...pb], [...pb2]);
  const hk = await deriveHkdf('secret', 'salt', 'info');
  assert.equal(hk.length, 32);
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const pow = await findPow('abc', 8);
  assert.equal(pow.hash.startsWith('00'), true);
  assert.equal(pow.hash, await sha256Hex('abc' + pow.nonce));
  assert.equal(pow.attempts, pow.nonce + 1);
});
