const { cmd, getBooking, saveBooking, reembolsar } = require('../lib/services');
const { CANCEL_ATE_MIN } = require('../lib/config');

// Libera o horário só se ainda for deste agendamento
async function liberarHorario(b) {
  const chave = `slot:${b.date}:${b.time}`;
  const atual = await cmd('GET', chave);
  if (atual === b.id) await cmd('DEL', chave);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const b = await getBooking(String(req.query.id || ''));
    if (!b) return res.status(404).json({ error: 'Agendamento não encontrado' });
    return res.json({ id: b.id, status: b.status, servico: b.servico, preco: b.preco, date: b.date, time: b.time, nome: b.nome });
  }

  if (req.method !== 'POST') return res.status(405).end();

  const { id, acao } = req.body || {};
  if (acao !== 'cancelar') return res.status(400).json({ error: 'Ação inválida' });

  const b = await getBooking(String(id || ''));
  if (!b) return res.status(404).json({ error: 'Agendamento não encontrado' });

  if (b.status === 'aguardando_pagamento') {
    b.status = 'cancelado';
    await saveBooking(b);
    await liberarHorario(b);
    return res.json({ status: b.status, mensagem: 'Agendamento cancelado.' });
  }

  if (b.status !== 'pago') return res.status(400).json({ error: 'Este agendamento não pode ser cancelado.' });

  const minutosAteOHorario = (Date.parse(`${b.date}T${b.time}:00-03:00`) - Date.now()) / 60000;
  let mensagem;

  if (minutosAteOHorario >= CANCEL_ATE_MIN) {
    try {
      await reembolsar(b, null, 'cancelamento');
    } catch (e) {
      console.error('cancelar/reembolso:', e.message);
      return res.status(502).json({ error: 'Não foi possível fazer o reembolso agora. Fale com a barbearia pelo WhatsApp.' });
    }
    b.status = 'cancelado_reembolsado';
    mensagem = 'Cancelado. Devolvemos 100% do valor pelo Mercado Pago.';
  } else {
    b.status = 'cancelado_sem_reembolso';
    mensagem = 'Cancelado. Como faltam menos de 2 horas para o horário, o valor não é devolvido.';
  }

  await saveBooking(b);
  await liberarHorario(b);
  res.json({ status: b.status, mensagem });
};
