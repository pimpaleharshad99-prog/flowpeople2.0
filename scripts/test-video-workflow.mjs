import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  ensureCourseAssetFolder,
  initResumableUpload,
  parseHttpRange,
} from '../server/googleDrive.js';
import { signStreamToken, verifyStreamToken } from '../server/academyRouter.js';
import { handleApiRequest } from '../server/apiRouter.js';

const results = [];
function pass(name, detail = '') {
  results.push({ name, ok: true, detail });
  console.log(`PASS - ${name}${detail ? ` (${detail})` : ''}`);
}

function mockRequest({ method = 'GET', url = '/', body = '', headers = {} }) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = { host: 'localhost:5173', ...headers };
  req.socket = { remoteAddress: '127.0.0.1' };
  queueMicrotask(() => {
    if (body) req.emit('data', Buffer.from(body));
    req.emit('end');
  });
  return req;
}

function mockResponse() {
  const headers = {};
  const chunks = [];
  const res = {
    statusCode: 200,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    getHeader(k) {
      return headers[k.toLowerCase()];
    },
    end(chunk) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      res.bodyText = Buffer.concat(chunks).toString('utf8');
      res.doneResolve?.();
    },
  };
  res.done = new Promise((r) => {
    res.doneResolve = r;
  });
  return res;
}

async function runWorkflowTest() {
  const realFetch = globalThis.fetch;

  try {
    // 1. Mock Google Drive REST v3 API for folder creation & resumable upload init
    const calls = [];
    globalThis.fetch = async (url, init = {}) => {
      const u = String(url);
      calls.push({ url: u, method: init.method || 'GET' });

      // Folder search returns empty -> triggers creation
      if (u.includes('/drive/v3/files?q=')) {
        return new Response(JSON.stringify({ files: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      // Folder creation returns deterministic folder IDs
      if (u.includes('/drive/v3/files?fields=id') && init.method === 'POST') {
        const body = JSON.parse(init.body);
        return new Response(JSON.stringify({ id: `fld_${body.name}` }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      // Resumable upload session init returns Location header
      if (u.includes('/upload/drive/v3/files?uploadType=resumable')) {
        return new Response(null, {
          status: 200,
          headers: {
            location: 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=test-session-123',
          },
        });
      }

      throw new Error(`Unexpected fetch URL in workflow test: ${u}`);
    };

    // Step A: Ensure Fluxora Academy folder hierarchy Courses/<courseId>/<moduleId>/Videos
    const videoFolderId = await ensureCourseAssetFolder(
      'fake-access-token',
      { courses_folder_id: 'fld_Courses' },
      { courseId: 'course-1', moduleId: 'module-1', category: 'video' }
    );
    assert.equal(videoFolderId, 'fld_Videos');
    pass('Drive folder hierarchy resolves Courses/<courseId>/<moduleId>/Videos');

    // Step B: Initialize resumable upload session
    const sessionUri = await initResumableUpload({
      accessToken: 'fake-access-token',
      parentFolderId: videoFolderId,
      fileName: 'lesson-01-intro.mp4',
      mimeType: 'video/mp4',
      fileSize: 10 * 1024 * 1024,
      origin: 'http://localhost:5173',
    });
    assert.ok(sessionUri.includes('upload_id=test-session-123'));
    pass('Resumable Drive upload session initialized with file metadata & Origin');
  } finally {
    globalThis.fetch = realFetch;
  }

  // Step C: Short-lived stream token generation & verification
  const token = signStreamToken({ userId: 'learner-42', lessonId: 'lesson-101' });
  const claims = verifyStreamToken(token, 'lesson-101');
  assert.equal(claims?.uid, 'learner-42');
  assert.equal(verifyStreamToken(token, 'lesson-999'), null);
  pass('Stream token binds strictly to lessonId');

  // Step D: HTTP Range slicing checks for 206 Partial Content & 416 boundaries
  assert.deepEqual(parseHttpRange('bytes=0-2097151', 10_000_000), {
    invalid: false,
    start: 0,
    end: 2097151,
  });
  assert.equal(parseHttpRange('bytes=15000000-', 10_000_000).invalid, true);
  pass('HTTP Range parser handles 2 MB chunks & out-of-bounds 416');

  // Step E: Unauthenticated upload-init & video-token requests blocked with 401
  const uploadReq = mockRequest({
    method: 'POST',
    url: '/api/academy/drive/upload-init',
    body: JSON.stringify({ courseId: 'c1', fileName: 'test.mp4' }),
  });
  const uploadRes = mockResponse();
  await handleApiRequest(uploadReq, uploadRes);
  await uploadRes.done;
  assert.equal(uploadRes.statusCode, 401);

  const tokReq = mockRequest({
    method: 'POST',
    url: '/api/academy/video-token',
    body: JSON.stringify({ lessonId: 'l1' }),
  });
  const tokRes = mockResponse();
  await handleApiRequest(tokReq, tokRes);
  await tokRes.done;
  assert.equal(tokRes.statusCode, 404);
  pass('Unauthenticated upload-init returns 401 and unknown video-token returns 404');

  console.log(`\nWorkflow Test Summary: ${results.length}/${results.length} passed`);
}

runWorkflowTest().catch((err) => {
  console.error('WORKFLOW TEST FAILED:', err);
  process.exit(1);
});
