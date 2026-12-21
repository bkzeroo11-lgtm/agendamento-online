const { getBooking, saveBooking, reembolsar } = require('../../lib/services');
const { admin } = require('../../lib/auth');
const { REEMBOLSO_NO_SHOW } = require('../../lib/config');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  if (!admin(req, res)) return;

  const { id, acao } = req.body || {};
  const b = await getBooking(String(id || ''));
  if (!b) return res.status(404).json({ error: 'Agendamento não encontrado' });
  if (b.status !== 'pago') return res.status(400).json({ error: 'Só agendamentos pagos podem ser marcados' });

  if (acao === 'compareceu') {
    b.status = 'concluido';
  } else if (acao === 'nao_compareceu') {
    if (Date.now() < Date.parse(`${b.date}T${b.time}:00-03:00`)) {
      return res.status(400).json({ error: 'Só dá para marcar falta depois do horário' });
    }
    const valor = Number((b.preco * REEMBOLSO_NO_SHOW).toFixed(2));
    try {
      await reembolsar(b, valor, 'noshow');
    } catch (e) {
      console.error('noshow/reembolso:', e.message);
      return res.status(502).json({ error: 'Não foi possível fazer o reembolso agora. Tente de novo.' });
    }
    b.status = 'nao_compareceu_reembolsado';
    b.reembolsado = valor;
  } else {
    return res.status(400).json({ error: 'Ação inválida' });
  }

  await saveBooking(b);
  res.json({ status: b.status, reembolsado: b.reembolsado || 0 });
};
