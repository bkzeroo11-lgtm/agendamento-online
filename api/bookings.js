const { cmd, pipe } = require('../../lib/services');
const { admin } = require('../../lib/auth');

module.exports = async (req, res) => {
  if (!admin(req, res)) return;
  res.setHeader('Cache-Control', 'no-store');

  const date = String(req.query.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Data inválida' });

  const ids = (await cmd('SMEMBERS', `bookings:${date}`)) || [];
  if (!ids.length) return res.json({ bookings: [] });

  const valores = await pipe(ids.map(i => ['GET', 'booking:' + i]));
  const bookings = valores.filter(Boolean).map(v => JSON.parse(v)).sort((a, b) => a.time.localeCompare(b.time));
  res.json({ bookings });
};
