const crypto = require('crypto');

function admin(req, res) {
  const esperado = process.env.ADMIN_PASSWORD || '';
  const recebido = String(req.headers['x-admin-password'] || '');
  const a = Buffer.from(esperado);
  const b = Buffer.from(recebido);
  if (!esperado || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: 'Senha incorreta' });
    return false;
  }
  return true;
}

module.exports = { admin };
