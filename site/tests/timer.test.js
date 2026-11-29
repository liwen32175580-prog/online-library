import test from 'node:test';
import assert from 'node:assert/strict';
import { ReadingTimer } from '../src/client/domain/reading-timer.js';

test('timestamp based timer stays accurate after a background interval', () => {
  const timer = new ReadingTimer(1500);
  timer.start(1000);
  assert.equal(timer.snapshot(61_000).elapsed, 60);
  assert.equal(timer.snapshot(61_000).remaining, 1440);
});

test('paused time is excluded and completion caps at target', () => {
  const timer = new ReadingTimer(60);
  timer.start(1000);
  timer.pause(21_000);
  assert.equal(timer.snapshot(101_000).elapsed, 20);
  timer.start(101_000);
  assert.deepEqual(timer.snapshot(200_000), { elapsed: 60, remaining: 0, status: 'complete' });
});

test('reset returns a fresh idle timer and active timer cannot change duration', () => {
  const timer = new ReadingTimer(60);
  timer.start(1000);
  assert.throws(() => timer.reset(120), /进行/);
  timer.finish(31_000);
  timer.reset(120);
  assert.deepEqual(timer.snapshot(99_000), { elapsed: 0, remaining: 120, status: 'idle' });
});

test('repeated pauses preserve fractional seconds instead of discarding reading time', () => {
  const timer = new ReadingTimer(60);
  timer.start(1000);
  timer.pause(1600);
  timer.start(2000);
  timer.pause(2600);
  assert.equal(timer.snapshot(3000).elapsed, 1);
});
