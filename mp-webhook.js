const { cmd, mp, getBooking, saveBooking, reembolsar } = require('../lib/services');

// Confirma um pagamento aprovado. Nunca confia no corpo da notificação: sempre consulta o pagamento no Mercado Pago.
async function processarAprovado(b) {
  if (b.status === 'cancelado') {
    // Cliente cancelou antes de pagar, mas o Pix foi pago depois: devolve tudo
    await reembolsar(b, null, 'cancelado');
    b.status = 'reembolsado_cancelado';
    return saveBooking(b);
  }
  if (b.status !== 'aguardando_pagamento') return; // já processado

  const chave = `slot:${b.date}:${b.time}`;
  const atual = await cmd('GET', chave);
  let ficou = atual === b.id;
  if (!ficou && atual === null) ficou = (await cmd('SET', chave, b.id, 'NX')) === 'OK';

  if (ficou) {
    await cmd('PERSIST', chave); // horário fica reservado de forma permanente
    b.status = 'pago';
    b.pagoEm = Date.now();
    return saveBooking(b);
  }

  // O horário foi perdido (a reserva expirou e outro cliente pegou): devolve tudo
  await reembolsar(b, null, 'conflito');
  b.status = 'reembolsado_conflito';
  return saveBooking(b);
}

module.exports = async (req, res) => {
  try {
    const q = req.query || {};
    const corpo = req.body || {};
    const tipo = q.type || corpo.type;
    const pagamentoId = q['data.id'] || (corpo.data && corpo.data.id) || q.id;

    if ((!tipo || tipo === 'payment') && pagamentoId) {
      const p = await mp(`/v1/payments/${encodeURIComponent(pagamentoId)}`);
      const b = p.external_reference ? await getBooking(p.external_reference) : null;
      if (b && p.status === 'approved' && String(p.id) === b.paymentId) await processarAprovado(b);
    }
  } catch (e) {
    console.error('webhook:', e.message);
  }
  res.status(200).end();
};
