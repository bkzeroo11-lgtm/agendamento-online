const crypto = require('crypto');
const { cmd, mp, saveBooking } = require('../lib/services');
const { SERVICOS, HOLD_S, reservavel } = require('../lib/config');

const soDigitos = s => String(s || '').replace(/\D/g, '');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  res.setHeader('Cache-Control', 'no-store');

  const { serviceId, date, time, nome, email, telefone, aceitou } = req.body || {};
  const svc = SERVICOS.find(s => s.id === serviceId);
  const nomeLimpo = String(nome || '').trim().slice(0, 80);
  const mail = String(email || '').trim().slice(0, 120);
  const tel = soDigitos(telefone);

  if (!svc) return res.status(400).json({ error: 'Serviço inválido' });
  if (!reservavel(date, time)) return res.status(400).json({ error: 'Horário indisponível. Escolha outro.' });
  if (nomeLimpo.length < 2) return res.status(400).json({ error: 'Informe seu nome' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return res.status(400).json({ error: 'E-mail inválido' });
  if (tel.length < 10 || tel.length > 11) return res.status(400).json({ error: 'WhatsApp inválido' });
  if (aceitou !== true) return res.status(400).json({ error: 'Aceite as regras de cancelamento para continuar' });

  const id = crypto.randomUUID();
  const chave = `slot:${date}:${time}`;

  // Trava o horário de forma atômica: só um cliente consegue
  const travou = await cmd('SET', chave, id, 'NX', 'EX', HOLD_S);
  if (travou !== 'OK') return res.status(409).json({ error: 'Esse horário acabou de ser reservado. Escolha outro.' });

  let pagamento;
  try {
    const expira = new Date(Date.now() + HOLD_S * 1000 - 3 * 3600000).toISOString().slice(0, 23) + '-03:00';
    pagamento = await mp('/v1/payments', {
      method: 'POST',
      idem: id,
      body: {
        transaction_amount: svc.preco,
        description: `${svc.nome} - ${date} ${time}`,
        payment_method_id: 'pix',
        payer: { email: mail, first_name: nomeLimpo.split(' ')[0] },
        external_reference: id,
        notification_url: `https://${req.headers.host}/api/mp-webhook`,
        date_of_expiration: expira
      }
    });
  } catch (e) {
    await cmd('DEL', chave);
    console.error('book/MP:', e.message);
    return res.status(502).json({ error: 'Não foi possível gerar o Pix agora. Tente de novo.' });
  }

  await saveBooking({
    id, serviceId: svc.id, servico: svc.nome, preco: svc.preco,
    nome: nomeLimpo, email: mail, telefone: tel, date, time,
    status: 'aguardando_pagamento', paymentId: String(pagamento.id), criadoEm: Date.now()
  });
  await cmd('SADD', `bookings:${date}`, id);

  const td = (pagamento.point_of_interaction && pagamento.point_of_interaction.transaction_data) || {};
  res.json({
    id,
    valor: svc.preco,
    copiaECola: td.qr_code,
    qrBase64: td.qr_code_base64,
    expiraEm: pagamento.date_of_expiration
  });
};
