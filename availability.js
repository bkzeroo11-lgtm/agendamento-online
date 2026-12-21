const { pipe } = require('../lib/services');
const { horarios, reservavel } = require('../lib/config');

module.exports = async (req, res) => {
  const date = String(req.query.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Data inválida' });

  const todos = horarios();
  const valores = await pipe(todos.map(h => ['GET', `slot:${date}:${h}`]));
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    todos,
    indisponiveis: todos.filter((h, i) => valores[i] !== null || !reservavel(date, h))
  });
};
