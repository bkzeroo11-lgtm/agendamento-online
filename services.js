// Redis (Upstash REST API), sem dependências.
const URL_REDIS = process.env.UPSTASH_REDIS_REST_URL;
const TOKEN_REDIS = process.env.UPSTASH_REDIS_REST_TOKEN;
const headers = { Authorization: 'Bearer ' + TOKEN_REDIS, 'Content-Type': 'application/json' };

async function cmd(...args) {
  const r = await fetch(URL_REDIS, { method: 'POST', headers, body: JSON.stringify(args) });
  const j = await r.json();
  if (j.error) throw new Error('Redis: ' + j.error);
  return j.result;
}

async function pipe(comandos) {
  if (!comandos.length) return [];
  const r = await fetch(URL_REDIS + '/pipeline', { method: 'POST', headers, body: JSON.stringify(comandos) });
  const j = await r.json();
  return j.map(x => { if (x.error) throw new Error('Redis: ' + x.error); return x.result; });
}

// Mercado Pago
const BASE_MP = 'https://api.mercadopago.com';

async function mp(path, { method = 'GET', body, idem } = {}) {
  const h = { Authorization: 'Bearer ' + process.env.MP_ACCESS_TOKEN, 'Content-Type': 'application/json' };
  if (idem) h['X-Idempotency-Key'] = idem;
  const r = await fetch(BASE_MP + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`MP ${r.status}: ${j.message || JSON.stringify(j)}`);
  return j;
}

// Agendamentos: cada um guardado em booking:<id>
async function getBooking(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = await cmd('GET', 'booking:' + id);
  return r ? JSON.parse(r) : null;
}

async function saveBooking(b) {
  await cmd('SET', 'booking:' + b.id, JSON.stringify(b));
}

// Devolve o valor (ou tudo, se valor for null). A chave de idempotência evita reembolso duplicado.
async function reembolsar(b, valor, tipo) {
  return mp(`/v1/payments/${b.paymentId}/refunds`, {
    method: 'POST',
    body: valor ? { amount: valor } : {},
    idem: `refund-${b.id}-${tipo}`
  });
}

module.exports = { cmd, pipe, mp, getBooking, saveBooking, reembolsar };
