import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { getSupabaseAdmin } from './supabase.js';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_API_URL = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email';
const MAX_VERCEL_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MB chunk for Range fallback under Vercel 4.5 MB limit

function getEncryptionKey() {
  const raw =
    process.env.DRIVE_TOKEN_ENCRYPTION_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'dev-fallback-key-never-use-in-prod';
  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptToken(plain) {
  if (!plain) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptToken(payload) {
  if (!payload || !payload.includes('.')) return '';
  const [ivB64, tagB64, dataB64] = payload.split('.');
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(ivB64, 'base64')
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

function getOAuthConfig(req) {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID || '';
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET || '';
  const proto = req?.headers['x-forwarded-proto'] || 'http';
  const host = req?.headers['x-forwarded-host'] || req?.headers.host || 'localhost:5173';
  const redirectUri =
    process.env.GOOGLE_OAUTH_REDIRECT_URI || `${proto}://${host}/api/academy/drive/callback`;
  return { clientId, clientSecret, redirectUri, configured: Boolean(clientId && clientSecret) };
}

export function signOAuthState(adminId) {
  const payload = Buffer.from(
    JSON.stringify({ adminId, ts: Date.now(), nonce: crypto.randomBytes(8).toString('hex') })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getEncryptionKey()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyOAuthState(state) {
  if (!state || !state.includes('.')) return null;
  const [payload, sig] = state.split('.');
  const expected = crypto.createHmac('sha256', getEncryptionKey()).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.adminId || Date.now() - data.ts > 15 * 60 * 1000) return null;
    return data;
  } catch {
    return null;
  }
}

export function buildDriveAuthUrl(req, adminId) {
  const cfg = getOAuthConfig(req);
  if (!cfg.configured) {
    throw new Error('GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET are required on the server.');
  }
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    scope: DRIVE_SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    state: signOAuthState(adminId),
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeAndConnectDrive(req, code, adminId) {
  const cfg = getOAuthConfig(req);
  if (!cfg.configured) throw new Error('Google OAuth env vars missing.');

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: cfg.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokens = await tokenRes.json();
  if (!tokenRes.ok || !tokens.access_token) {
    throw new Error(tokens.error_description || tokens.error || 'OAuth code exchange failed.');
  }

  let email = '';
  try {
    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const info = await userRes.json();
    email = info.email || '';
  } catch {}

  const folders = await ensureRootFolderStructure(tokens.access_token);
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from('academy_drive_connections')
    .select('id, refresh_token_encrypted')
    .limit(1)
    .maybeSingle();

  const encryptedRefresh = tokens.refresh_token
    ? encryptToken(tokens.refresh_token)
    : existing?.refresh_token_encrypted || '';

  if (!encryptedRefresh) {
    throw new Error('Google did not return a refresh token. Re-consent with prompt=consent.');
  }

  const record = {
    connected_email: email,
    root_folder_id: folders.rootId,
    courses_folder_id: folders.coursesId,
    projects_folder_id: folders.projectsId,
    certificates_folder_id: folders.certificatesId,
    refresh_token_encrypted: encryptedRefresh,
    token_scope: tokens.scope || DRIVE_SCOPE,
    status: 'connected',
    connected_by: adminId,
    connected_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  if (existing?.id) {
    await supabase.from('academy_drive_connections').update(record).eq('id', existing.id);
  } else {
    await supabase.from('academy_drive_connections').insert([record]);
  }

  return { connectedEmail: email, folders };
}

export async function getDriveAccessContext() {
  const supabase = getSupabaseAdmin();
  const { data: conn, error } = await supabase
    .from('academy_drive_connections')
    .select('*')
    .eq('status', 'connected')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !conn || !conn.refresh_token_encrypted) {
    throw new Error('Google Drive is not connected. Connect Drive in Academy Settings first.');
  }

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID || '';
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET || '';
  if (!clientId || !clientSecret) {
    throw new Error('Google OAuth credentials missing on server.');
  }

  const refreshToken = decryptToken(conn.refresh_token_encrypted);
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    await supabase
      .from('academy_drive_connections')
      .update({ status: 'error', updated_at: new Date().toISOString() })
      .eq('id', conn.id);
    throw new Error('Failed to refresh Google Drive access token.');
  }

  return { accessToken: data.access_token, connection: conn };
}

export async function findOrCreateFolder(accessToken, name, parentId = null) {
  const qParts = [
    `name = '${name.replace(/'/g, "\\'")}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    `trashed = false`,
  ];
  if (parentId) qParts.push(`'${parentId}' in parents`);

  const searchUrl = `${DRIVE_API_URL}/files?q=${encodeURIComponent(qParts.join(' and '))}&fields=files(id,name)&pageSize=1`;
  const listRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const listData = await listRes.json();
  if (listRes.ok && listData.files?.length > 0) {
    return listData.files[0].id;
  }

  const createRes = await fetch(`${DRIVE_API_URL}/files?fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  const created = await createRes.json();
  if (!createRes.ok || !created.id) {
    throw new Error(created.error?.message || `Failed to create Drive folder ${name}`);
  }
  return created.id;
}

export async function ensureRootFolderStructure(accessToken) {
  const rootId = await findOrCreateFolder(accessToken, 'Fluxora Academy');
  const [coursesId, projectsId, certificatesId] = await Promise.all([
    findOrCreateFolder(accessToken, 'Courses', rootId),
    findOrCreateFolder(accessToken, 'Student Projects', rootId),
    findOrCreateFolder(accessToken, 'Certificates', rootId),
  ]);
  return { rootId, coursesId, projectsId, certificatesId };
}

export async function ensureCourseAssetFolder(accessToken, connection, { courseId, moduleId, category }) {
  const coursesRoot = connection.courses_folder_id || (await ensureRootFolderStructure(accessToken)).coursesId;
  const courseFolder = await findOrCreateFolder(accessToken, courseId, coursesRoot);
  if (!moduleId) return courseFolder;

  const moduleFolder = await findOrCreateFolder(accessToken, moduleId, courseFolder);
  if (category === 'video') {
    return findOrCreateFolder(accessToken, 'Videos', moduleFolder);
  }
  const resFolder = await findOrCreateFolder(accessToken, 'Resources', moduleFolder);
  const subName =
    category === 'prompt' ? 'Prompts' : category === 'template' ? 'Templates' : 'PDFs';
  return findOrCreateFolder(accessToken, subName, resFolder);
}

export async function ensureStudentProjectFolder(accessToken, connection, userId, courseId) {
  const projectsRoot = connection.projects_folder_id || (await ensureRootFolderStructure(accessToken)).projectsId;
  const userFolder = await findOrCreateFolder(accessToken, userId, projectsRoot);
  return findOrCreateFolder(accessToken, courseId, userFolder);
}

export async function ensureCertificateFolder(accessToken, connection, courseId) {
  const certsRoot = connection.certificates_folder_id || (await ensureRootFolderStructure(accessToken)).certificatesId;
  return findOrCreateFolder(accessToken, courseId, certsRoot);
}

/**
 * Initialize a Google Drive resumable upload session so large videos stream directly from browser with progress.
 */
export async function initResumableUpload({
  accessToken,
  parentFolderId,
  fileName,
  mimeType,
  fileSize,
  origin,
}) {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Upload-Content-Type': mimeType || 'application/octet-stream',
  };
  if (fileSize > 0) headers['X-Upload-Content-Length'] = String(fileSize);
  if (origin) headers['Origin'] = origin;

  const res = await fetch(`${DRIVE_UPLOAD_URL}?uploadType=resumable&fields=id,name,mimeType,size`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: fileName,
      mimeType: mimeType || 'application/octet-stream',
      parents: [parentFolderId],
    }),
  });

  const sessionUri = res.headers.get('location');
  if (!res.ok || !sessionUri) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Failed to initialize resumable upload: ${res.status} ${errText}`);
  }
  return sessionUri;
}

/**
 * Upload a server-generated buffer (e.g. certificate PDF or smaller resource) directly to Drive.
 */
export async function uploadBufferToDrive({ accessToken, parentFolderId, fileName, mimeType, buffer }) {
  const sessionUri = await initResumableUpload({
    accessToken,
    parentFolderId,
    fileName,
    mimeType,
    fileSize: buffer.length,
  });

  const putRes = await fetch(sessionUri, {
    method: 'PUT',
    headers: {
      'Content-Type': mimeType,
      'Content-Length': String(buffer.length),
    },
    body: buffer,
  });

  const uploaded = await putRes.json().catch(() => ({}));
  if (!putRes.ok || !uploaded.id) {
    throw new Error(uploaded.error?.message || `Drive upload failed (${putRes.status})`);
  }
  return uploaded;
}

export async function deleteDriveFile(accessToken, fileId) {
  if (!fileId) return;
  const res = await fetch(`${DRIVE_API_URL}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 404) {
    const text = await res.text().catch(() => '');
    throw new Error(`Drive delete failed (${res.status}): ${text}`);
  }
}

export function parseHttpRange(rangeHeader, totalSize) {
  if (!rangeHeader) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return { invalid: true };

  let start = match[1] ? Number(match[1]) : 0;
  let end = match[2] ? Number(match[2]) : totalSize ? totalSize - 1 : undefined;

  if (match[1] === '' && match[2] !== '' && totalSize) {
    const suffix = Number(match[2]);
    start = Math.max(0, totalSize - suffix);
    end = totalSize - 1;
  }

  if (totalSize && (Number.isNaN(start) || start >= totalSize || (end !== undefined && end < start))) {
    return { invalid: true };
  }
  if (totalSize && end !== undefined && end >= totalSize) {
    end = totalSize - 1;
  }
  return { invalid: false, start, end };
}

/**
 * Stream a private Google Drive file (video or downloadable PDF) with HTTP Range / 206 support.
 * Never buffers entire video files in server memory.
 */
export async function streamDriveFile({ fileId, req, res, forceDownloadFileName = null }) {
  const { accessToken } = await getDriveAccessContext();

  // Fetch file metadata for accurate Content-Length / MIME / Range boundary checks
  const metaRes = await fetch(
    `${DRIVE_API_URL}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!metaRes.ok) {
    res.statusCode = metaRes.status === 404 ? 404 : 502;
    return res.end(JSON.stringify({ error: 'Private Drive file unavailable.' }));
  }
  const meta = await metaRes.json();
  const totalSize = Number(meta.size || 0);
  const mimeType = meta.mimeType || 'video/mp4';

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Content-Type', mimeType);
  if (forceDownloadFileName) {
    const safeName = forceDownloadFileName.replace(/["\r\n]/g, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  }

  const incomingRange = req.headers.range;
  const parsed = parseHttpRange(incomingRange, totalSize);
  if (parsed?.invalid) {
    res.statusCode = 416;
    if (totalSize) res.setHeader('Content-Range', `bytes */${totalSize}`);
    return res.end();
  }

  if (req.method === 'HEAD') {
    res.statusCode = 200;
    if (totalSize) res.setHeader('Content-Length', String(totalSize));
    return res.end();
  }

  // Cap un-ranged video chunks to 2 MB on serverless so HTML5 <video> smoothly requests 206 slices
  let driveRange = incomingRange;
  if (!forceDownloadFileName && !driveRange && totalSize > MAX_VERCEL_CHUNK_BYTES) {
    driveRange = `bytes=0-${MAX_VERCEL_CHUNK_BYTES - 1}`;
  } else if (driveRange && parsed && totalSize && parsed.end - parsed.start + 1 > MAX_VERCEL_CHUNK_BYTES * 2) {
    const cappedEnd = Math.min(totalSize - 1, parsed.start + MAX_VERCEL_CHUNK_BYTES - 1);
    driveRange = `bytes=${parsed.start}-${cappedEnd}`;
  }

  const driveRes = await fetch(`${DRIVE_API_URL}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(driveRange ? { Range: driveRange } : {}),
    },
  });

  if (!driveRes.ok && driveRes.status !== 206) {
    res.statusCode = driveRes.status === 416 ? 416 : 502;
    return res.end();
  }

  res.statusCode = driveRes.status;
  const contentRange = driveRes.headers.get('content-range');
  const contentLength = driveRes.headers.get('content-length');
  if (contentRange) res.setHeader('Content-Range', contentRange);
  if (contentLength) res.setHeader('Content-Length', contentLength);

  if (!driveRes.body) {
    return res.end();
  }
  const nodeStream = Readable.fromWeb(driveRes.body);
  return nodeStream.pipe(res);
}
