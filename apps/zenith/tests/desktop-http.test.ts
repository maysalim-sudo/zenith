import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeBody, requestFor } from '../src/lib/desktopHttp.ts';

const PAGE = 'http://tauri.localhost';

test('requests to the web go through Rust, with method, headers and body', () => {
  const r = requestFor('https://api.example.com/x', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer t' }, body: '{"a":1}' }, PAGE);
  assert.deepEqual(r, { url: 'https://api.example.com/x', method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer t' }, body: '{"a":1}' });
});

test('Headers objects and the default GET are handled', () => {
  const h = new Headers({ Referer: 'https://site.test/', 'User-Agent': 'UA' });
  const r = requestFor(new URL('https://site.test/page'), { headers: h }, PAGE);
  assert.equal(r?.method, 'GET');
  assert.equal(r?.headers.referer, 'https://site.test/');
  assert.equal(r?.headers['user-agent'], 'UA');
});

test("the app's own files and non-web addresses stay with the page", () => {
  assert.equal(requestFor('http://tauri.localhost/_expo/static/js/app.js', {}, PAGE), null);
  assert.equal(requestFor('/assets/x.png', {}, PAGE), null);
  assert.equal(requestFor('data:text/plain,hi', {}, PAGE), null);
  assert.equal(requestFor('blob:http://tauri.localhost/1', {}, PAGE), null);
});

test('answers: text stays text, base64 becomes bytes, bodiless statuses have none', () => {
  assert.equal(decodeBody({ status: 200, body: 'hello', base64: false }), 'hello');
  assert.deepEqual([...(decodeBody({ status: 200, body: 'aGk=', base64: true }) as Uint8Array)], [104, 105]);
  assert.equal(decodeBody({ status: 204, body: '', base64: false }), null);
  assert.equal(decodeBody({ status: 304, body: '', base64: false }), null);
});

test("Tauri's own messages stay with the page (on Windows they are http://ipc.localhost)", () => {
  assert.equal(requestFor('http://ipc.localhost/http_request', { method: 'POST', body: '{}' }, PAGE), null);
  assert.equal(requestFor('http://zstream.localhost/x', {}, PAGE), null);
  assert.notEqual(requestFor('http://localhost:5000/api', {}, PAGE), null);
});
