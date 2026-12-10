const CRM_API = 'https://openapi.keycrm.app/v1/pipelines/cards';
const MAX_BODY_BYTES = 2048;
const MAX_REQUESTS = 5;
const RATE_WINDOW = 15 * 60;
const ATTEMPT_RETENTION = 7 * 24 * 60 * 60;
const LEASE_SECONDS = 30;
const UUID_V4 = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
const encoder = new TextEncoder();

function json(status, payload, headers = {}) {
  return Response.json(payload, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

const failure = (status, code, headers) => json(status, { ok: false, code }, headers);

async function readSubmission(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES) return null;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(MAX_BODY_BYTES);
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    buffer.set(value, length);
    length += value.length;
  }
  const fields = JSON.parse(new TextDecoder().decode(buffer.subarray(0, length)));
  if (!fields || typeof fields.name !== 'string' || typeof fields.phone !== 'string'
    || typeof fields.requestId !== 'string' || !UUID_V4.test(fields.requestId)) return null;

  const name = fields.name.trim().replace(/\s+/gu, ' ');
  const formattedPhone = fields.phone.trim();
  if (!name || name.length > 80 || /\p{Cc}/u.test(name) || !/^\+?[\d\s().-]+$/.test(formattedPhone)) return null;
  const digits = formattedPhone.replace(/\D/g, '');
  const international = formattedPhone.startsWith('+') || digits.startsWith('00');
  const number = !formattedPhone.startsWith('+') && digits.startsWith('00') ? digits.slice(2) : digits;
  if (number.length < 7 || number.length > 15 || /^(\d)\1+$/.test(number)) return null;
  let phone = number;
  if (international || /^380\d{9}$/.test(number)) phone = `+${number}`;
  else if (/^0\d{9}$/.test(number)) phone = `+38${number}`;
  return { name, phone, requestId: fields.requestId.toLowerCase() };
}

function settings(env) {
  if (!env.DB || !env.CONSULTATION_HASH_KEY || !env.KEYCRM_API_KEY
    || !/^[1-9]\d*$/.test(env.KEYCRM_PIPELINE_ID || '')
    || !/^\d+:[\w-]+$/.test(env.TELEGRAM_BOT_TOKEN || '')
    || !/^-[1-9]\d*$/.test(env.TELEGRAM_SALES_CHAT_ID || '')) return null;
  return {
    db: env.DB,
    hashSecret: env.CONSULTATION_HASH_KEY,
    crmKey: env.KEYCRM_API_KEY,
    pipeline: Number(env.KEYCRM_PIPELINE_ID),
    source: /^[1-9]\d*$/.test(env.KEYCRM_SOURCE_ID || '') ? Number(env.KEYCRM_SOURCE_ID) : undefined,
    telegramToken: env.TELEGRAM_BOT_TOKEN,
    chatId: env.TELEGRAM_SALES_CHAT_ID,
    topic: /^[1-9]\d*$/.test(env.TELEGRAM_SALES_TOPIC_ID || '') ? Number(env.TELEGRAM_SALES_TOPIC_ID) : undefined,
  };
}

async function digest(secret, value) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const hash = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function readAttempt(db, requestId) {
  return db.prepare('SELECT signature, crm_id, telegram_id FROM consultation_attempts WHERE request_id = ?').bind(requestId).first();
}

function deliveryComplete(attempt) {
  return Boolean(attempt?.crm_id && attempt.telegram_id);
}

async function postJson(url, payload, headers = {}) {
  const result = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
    body: JSON.stringify(payload),
    redirect: 'manual',
    signal: AbortSignal.timeout(9000),
  });
  if (!result.ok) throw new Error('Lead delivery failed');
  return result.json();
}

async function sendToCrm(config, submission) {
  const card = await postJson(CRM_API, {
    title: 'Консультація · сайт Євромісто',
    contact: { full_name: submission.name, phone: submission.phone },
    pipeline_id: config.pipeline,
    source_id: config.source,
    manager_comment: `Форма «Отримати консультацію» на сайті Gravity × Євромісто. Номер заявки: ${submission.requestId}`,
    utm_source: 'evromisto-site',
    utm_medium: 'contact-form',
  }, { Authorization: `Bearer ${config.crmKey}` });
  const cardId = card?.id ?? card?.data?.id;
  if (!/^[1-9]\d*$/.test(String(cardId))) throw new Error('CRM confirmation unavailable');
  return String(cardId);
}

async function sendToTelegram(config, submission) {
  const result = await postJson(`https://api.telegram.org/bot${config.telegramToken}/sendMessage`, {
    chat_id: config.chatId,
    message_thread_id: config.topic,
    text: `Нова заявка на консультацію · Євромісто\nІм’я: ${submission.name}\nТелефон: ${submission.phone}`,
    link_preview_options: { is_disabled: true },
  });
  if (result?.ok !== true || !Number.isInteger(result.result?.message_id)) throw new Error('Telegram confirmation unavailable');
  return String(result.result.message_id);
}

async function deliver(config, submission, attempt, lease) {
  const { db } = config;
  try {
    const crm = attempt.crm_id ? null : sendToCrm(config, submission).then(id => db.prepare(
      'UPDATE consultation_attempts SET crm_id = ? WHERE request_id = ? AND lease_until = ?'
    ).bind(id, submission.requestId, lease).run());
    const telegram = attempt.telegram_id ? null : sendToTelegram(config, submission).then(id => db.prepare(
      'UPDATE consultation_attempts SET telegram_id = ? WHERE request_id = ? AND lease_until = ?'
    ).bind(id, submission.requestId, lease).run());
    await Promise.allSettled([crm, telegram]);
    const current = await readAttempt(db, submission.requestId);
    return deliveryComplete(current) ? json(201, { ok: true }) : failure(503, 'DELIVERY_PENDING');
  } finally {
    await db.prepare('UPDATE consultation_attempts SET lease_until = 0 WHERE request_id = ? AND lease_until = ?')
      .bind(submission.requestId, lease).run();
  }
}

async function handleSubmission(request, env) {
  if (request.method !== 'POST') return failure(405, 'UNAVAILABLE', { Allow: 'POST' });
  const siteOrigin = env.CONSULTATION_ORIGIN || new URL(request.url).origin;
  const origin = request.headers.get('Origin');
  if (!origin || (origin !== siteOrigin && origin !== env.CONSULTATION_ORIGIN_ALIAS)) {
    return failure(403, 'UNAVAILABLE');
  }
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return failure(400, 'INVALID_INPUT');
  }
  const submission = await readSubmission(request).catch(() => null);
  if (!submission) return failure(400, 'INVALID_INPUT');
  const config = settings(env);
  if (!config) return failure(503, 'UNAVAILABLE');

  try {
    const { db, hashSecret } = config;
    const { requestId, name, phone } = submission;
    const now = Math.floor(Date.now() / 1000);
    const signature = await digest(hashSecret, JSON.stringify([requestId, name, phone]));
    let attempt = await readAttempt(db, requestId);
    if (!attempt) {
      await db.prepare('DELETE FROM consultation_attempts WHERE created_at <= ?').bind(now - ATTEMPT_RETENTION).run();
      const client = await digest(hashSecret, `client:${request.headers.get('CF-Connecting-IP') || 'unknown'}`);
      await db.prepare(`INSERT INTO consultation_attempts (request_id, signature, client_key, created_at)
        SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM consultation_attempts
          WHERE client_key = ? AND created_at > ?) < ?
        ON CONFLICT(request_id) DO NOTHING`)
        .bind(requestId, signature, client, now, client, now - RATE_WINDOW, MAX_REQUESTS).run();
      attempt = await readAttempt(db, requestId);
      if (!attempt) return failure(429, 'RATE_LIMITED', { 'Retry-After': String(RATE_WINDOW) });
    }
    if (signature !== attempt.signature) return failure(400, 'INVALID_INPUT');
    if (deliveryComplete(attempt)) return json(200, { ok: true });

    const lease = now + LEASE_SECONDS;
    const claimed = await db.prepare(`UPDATE consultation_attempts SET lease_until = ?
      WHERE request_id = ? AND lease_until <= ? AND (crm_id IS NULL OR telegram_id IS NULL)`)
      .bind(lease, requestId, now).run();
    if (!claimed.meta.changes) {
      return deliveryComplete(await readAttempt(db, requestId))
        ? json(200, { ok: true }) : failure(503, 'DELIVERY_PENDING', { 'Retry-After': '3' });
    }
    return await deliver(config, submission, await readAttempt(db, requestId), lease);
  } catch {
    return failure(503, 'DELIVERY_PENDING');
  }
}

export async function handleConsultation(request, env) {
  const alias = env.CONSULTATION_ORIGIN_ALIAS;
  if (!alias || request.headers.get('Origin') !== alias) return handleSubmission(request, env);

  if (request.method === 'OPTIONS') {
    const requestedMethod = request.headers.get('Access-Control-Request-Method');
    const requestedHeaders = (request.headers.get('Access-Control-Request-Headers') || '')
      .split(',').map(header => header.trim().toLowerCase()).filter(Boolean);
    const vary = { Vary: 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers' };
    if (requestedMethod !== 'POST' || requestedHeaders.some(header => header !== 'content-type')) {
      return failure(403, 'UNAVAILABLE', vary);
    }
    return new Response(null, {
      status: 204,
      headers: {
        ...vary,
        'Access-Control-Allow-Origin': alias,
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }

  const response = await handleSubmission(request, env);
  response.headers.set('Access-Control-Allow-Origin', alias);
  response.headers.append('Vary', 'Origin');
  return response;
}
