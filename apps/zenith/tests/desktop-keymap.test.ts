import { test } from 'node:test';
import assert from 'node:assert/strict';
import { command, type KeyLike } from '../src/desktop/keys/keymap.ts';

const key = (k: Partial<KeyLike>): KeyLike => ({ key: '', code: '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, typing: false, onButton: false, ...k });
const letter = (l: string, k: Partial<KeyLike> = {}) => key({ key: l, code: `Key${l.toUpperCase()}`, ...k });

test('keys go by place, so an Arabic layout works', () => {
  assert.equal(command(key({ key: 'ص', code: 'KeyW' }), 'shelf')?.command, 'watched');
  assert.equal(command(key({ key: 'ن', code: 'KeyK', ctrlKey: true }), 'app')?.command, 'palette');
  assert.equal(command(key({ key: 'ش', code: 'KeyA', ctrlKey: true }), 'shelf')?.command, 'all');
});

test('a layout where the letter moved uses the letter', () => {
  // AZERTY: W is where Z is
  assert.equal(command(key({ key: 'w', code: 'KeyZ' }), 'shelf')?.command, 'watched');
  assert.equal(command(key({ key: 'z', code: 'KeyW' }), 'shelf'), null);
});

test('the whole app', () => {
  const app = (k: KeyLike) => command(k, 'app')?.command ?? null;
  assert.equal(app(key({ key: ',', code: 'Comma', ctrlKey: true })), 'settings');
  assert.equal(app(letter('b', { ctrlKey: true })), 'sidebar');
  assert.equal(app(key({ key: '2', code: 'Digit2', ctrlKey: true })), 'page2');
  assert.equal(app(key({ key: '5', code: 'Digit5', ctrlKey: true })), null);
  assert.equal(app(key({ key: 'Escape', code: 'Escape' })), 'close');
  assert.equal(app(letter('w')), null); // a shelf's key, not the app's
});

test('a shelf', () => {
  const shelf = (k: KeyLike) => command(k, 'shelf')?.command ?? null;
  const named = (k: string, extra: Partial<KeyLike> = {}) => shelf(key({ key: k, code: k, ...extra }));
  assert.deepEqual(['ArrowLeft', 'ArrowDown', 'Home', 'End', 'Enter', 'Delete', 'ContextMenu', 'Escape'].map((k) => named(k)), ['left', 'down', 'home', 'end', 'open', 'remove', 'menu', 'close']);
  assert.equal(shelf(key({ key: ' ', code: 'Space' })), 'play');
  assert.equal(named('Enter', { ctrlKey: true }), 'openWindow');
  assert.equal(named('F10', { shiftKey: true }), 'menu');
  assert.equal(shelf(letter('c', { ctrlKey: true })), 'copy');
  assert.equal(shelf(letter('f', { ctrlKey: true })), 'find');
  assert.equal(shelf(letter('c')), null);
  assert.equal(shelf(letter('w', { ctrlKey: true })), null); // Ctrl W is not Mark watched
  assert.equal(named('ArrowDown', { ctrlKey: true }), null);
  assert.deepEqual(command(key({ key: 'ArrowDown', code: 'ArrowDown', shiftKey: true }), 'shelf'), { command: 'down', extend: true });
});

test('nothing while typing, except Ctrl K, Escape, and Back and Forward', () => {
  assert.equal(command(letter('w', { typing: true }), 'shelf'), null);
  assert.equal(command(key({ key: 'ArrowLeft', code: 'ArrowLeft', typing: true }), 'shelf'), null);
  assert.equal(command(letter('b', { ctrlKey: true, typing: true }), 'app'), null);
  assert.equal(command(letter('k', { ctrlKey: true, typing: true }), 'app')?.command, 'palette');
  assert.equal(command(key({ key: 'Escape', code: 'Escape', typing: true }), 'app')?.command, 'close');
  assert.equal(command(key({ key: 'ArrowLeft', code: 'ArrowLeft', altKey: true, typing: true }), 'app')?.command, 'back');
});

test('AltGr is not Ctrl Alt: it types a character', () => {
  assert.equal(command(letter('k', { ctrlKey: true, altKey: true }), 'app'), null);
  assert.equal(command(letter('w', { ctrlKey: true, altKey: true }), 'shelf'), null);
});

test('Enter and Space on a button press that button', () => {
  assert.equal(command(key({ key: 'Enter', code: 'Enter', onButton: true }), 'shelf'), null);
  assert.equal(command(key({ key: ' ', code: 'Space', onButton: true }), 'shelf'), null);
  assert.equal(command(key({ key: 'ArrowDown', code: 'ArrowDown', onButton: true }), 'shelf')?.command, 'down');
});

test('holding W, Delete or Space down does it once; arrows go on', () => {
  assert.equal(command(letter('w', { repeat: true }), 'shelf'), null);
  assert.equal(command(key({ key: 'Delete', code: 'Delete', repeat: true }), 'shelf'), null);
  assert.equal(command(key({ key: 'ArrowDown', code: 'ArrowDown', repeat: true }), 'shelf')?.command, 'down');
});

test('Alt ← is back everywhere; on Tonight, Shift ← moves the block', () => {
  const back = key({ key: 'ArrowLeft', code: 'ArrowLeft', altKey: true });
  assert.equal(command(back, 'app')?.command, 'back');
  assert.equal(command(back, 'shelf'), null);
  assert.equal(command(key({ key: 'ArrowLeft', code: 'ArrowLeft', shiftKey: true }), 'tonight')?.command, 'earlier');
  assert.equal(command(key({ key: 'ArrowRight', code: 'ArrowRight', shiftKey: true }), 'tonight')?.command, 'later');
  assert.equal(command(key({ key: 'ArrowLeft', code: 'ArrowLeft' }), 'tonight')?.command, 'left');
  assert.equal(command(key({ key: 'ArrowRight', code: 'ArrowRight' }), 'tonight')?.command, 'right');
  assert.equal(command(key({ key: ' ', code: 'Space' }), 'tonight')?.command, 'play');
  assert.equal(command(key({ key: ' ', code: 'Space', onButton: true }), 'tonight'), null);
  assert.equal(command(key({ key: 'Delete', code: 'Delete' }), 'tonight')?.command, 'remove');
  assert.equal(command(key({ key: 'Escape', code: 'Escape' }), 'tonight')?.command, 'close');
  assert.equal(command(key({ key: 'Delete', code: 'Delete', typing: true }), 'tonight'), null);
  assert.equal(command(key({ key: 'Delete', code: 'Delete', repeat: true }), 'tonight'), null);
});

test('the reader', () => {
  const reader = (k: KeyLike) => command(k, 'reader')?.command ?? null;
  const named = (k: string, extra: Partial<KeyLike> = {}) => reader(key({ key: k, code: k, ...extra }));
  assert.deepEqual(['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageDown', 'PageUp', 'Escape'].map((k) => named(k)), ['left', 'right', 'home', 'end', 'onward', 'backward', 'close']);
  assert.equal(reader(key({ key: ' ', code: 'Space' })), 'onward');
  assert.equal(reader(key({ key: ' ', code: 'Space', shiftKey: true })), 'backward');
  assert.equal(reader(key({ key: ' ', code: 'Space', onButton: true })), null);
  assert.equal(reader(key({ key: '[', code: 'BracketLeft' })), 'chapterBack');
  assert.equal(reader(key({ key: 'د', code: 'BracketRight' })), 'chapterOn'); // Arabic: by place
  assert.equal(reader(letter('f')), 'full');
  assert.equal(reader(letter('f', { repeat: true })), null); // held down it would flicker
  assert.equal(named('ArrowRight', { repeat: true }), 'right');
  assert.equal(reader(letter('f', { ctrlKey: true })), null);
  assert.equal(named('ArrowLeft', { altKey: true }), null); // Alt ← is Back
  assert.equal(named('ArrowLeft', { typing: true }), null);
});
