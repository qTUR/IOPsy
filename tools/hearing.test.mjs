// فحص قواعد السمع: node --experimental-strip-types tools/hearing.test.mjs
import assert from 'node:assert';
import { hearGain } from '../src/hearing.ts';
const zones = [{ id: 'duo1', kind: 'private', x: 9, z: 17, h: 1.5, cap: 2 }, { id: 'table', kind: 'near', x: 13, z: 11, h: 1.5, cap: 2 }, { id: 'stage', kind: 'stage', x: 46, z: 48, h: 2, cap: 4 }];
const v = (mode, inn) => ({ mode, zones, in: inn });
const A = { x: 0, z: 0 }, far = { x: 50, z: 0 }, close = { x: 3, z: 0 };
assert.equal(hearGain(v('global', {}), 'a', A, 'b', far), 1);                        // عام: الكل يسمع
assert.equal(hearGain(v('near', {}), 'a', A, 'b', far), 0);                          // محيطي: البعيد لا يُسمع
assert.equal(hearGain(v('near', {}), 'a', A, 'b', close), 1);
assert.equal(hearGain(v('global', { b: 'duo1' }), 'a', A, 'b', close), 0);           // خاصة: لا يُسمع من خارجها
assert.equal(hearGain(v('global', { a: 'duo1' }), 'a', A, 'b', close), 0);           // ومن داخلها لا يسمع الخارج
assert.equal(hearGain(v('near', { a: 'duo1', b: 'duo1' }), 'a', A, 'b', far), 1);    // معًا: يسمعان بعضهما
assert.equal(hearGain(v('global', { b: 'table' }), 'a', A, 'b', far), 0);            // طاولة: البعيد لا يسمع
assert.equal(hearGain(v('global', { b: 'table' }), 'a', A, 'b', { x: 1, z: 0 }), 1); // والقريب يسمع
const c = { ...v('near', { a: 'duo1', b: 'duo1' }), call: 'adm' };
assert.equal(hearGain(c, 'a', A, 'adm', far), 1);                                    // نداء المدير: يُسمع داخل الجلسة ولو بعيد
assert.equal(hearGain({ ...v('global', { b: 'duo1' }), call: 'adm' }, 'a', A, 'b', close), 1); // والجلسة لم تعد خاصة
assert.equal(hearGain(v('near', { b: 'stage' }), 'a', A, 'b', far), 1);                // المنصة: تُسمع من بعيد في الوضع المحيطي
assert.equal(hearGain(v('near', { a: 'duo1', b: 'stage' }), 'a', A, 'b', far), 0);     // إلا لمن في جلسة خاصة
console.log('hearing ok');
