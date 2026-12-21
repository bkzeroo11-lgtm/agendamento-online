// Fonte única da verdade para preços e regras. O servidor é quem define o valor cobrado.
const SERVICOS = [
  {id:'degrade', nome:'Degradê', preco:30, dur:30, desc:'Baixo, médio ou alto, com acabamento na navalha.'},
  {id:'degrade-navalhado', nome:'Degradê navalhado', preco:35, dur:40, desc:'Degradê com risco na navalha, bem marcado.'},
  {id:'social', nome:'Social clássico', preco:25, dur:30, desc:'Topo na tesoura e acabamento limpo.'},
  {id:'social-degrade', nome:'Social + degradê', preco:30, dur:30, desc:'Topo social com lateral em degradê.'},
  {id:'moicano', nome:'Moicano / disfarçado', preco:35, dur:40, desc:'Moicano com lateral raspada.'},
  {id:'freestyle', nome:'Freestyle / desenho', preco:45, dur:50, desc:'Desenho personalizado no degradê.'},
  {id:'americano', nome:'Americano / taper fade', preco:35, dur:40, desc:'Taper fade com topo volumoso.'},
  {id:'barba', nome:'Barba terapia', preco:25, dur:30, desc:'Toalha quente, navalha e óleo.'},
  {id:'barba-corte', nome:'Barba + corte', preco:50, dur:60, desc:'Corte completo com barba.'},
  {id:'sobrancelha', nome:'Sobrancelha', preco:10, dur:15, desc:'Na navalha, riscada ou alinhada.'},
  {id:'pigmentacao', nome:'Pigmentação', preco:20, dur:30, desc:'Cobre falhas e dá volume.'},
  {id:'combo', nome:'Combo degradê + barba + sobrancelha', preco:50, dur:60, desc:'O combo mais pedido. Economiza R$ 15.', destaque:true}
];

const ABRE = 9 * 60;          // 09:00
const FECHA = 21 * 60;        // 21:00 (último início às 20:30)
const PASSO = 30;             // minutos entre horários
const ANTECEDENCIA_MIN = 30;  // não aceita agendamento com menos de 30 min de antecedência
const HOLD_S = 1800;          // 30 min: tempo para pagar o Pix (mínimo aceito pelo Mercado Pago)
const CANCEL_ATE_MIN = 120;   // cancelamento com 2 horas ou mais de antecedência devolve 100%
const REEMBOLSO_NO_SHOW = 0.7; // não comparecer devolve 70%

const pad = n => String(n).padStart(2, '0');

function horarios() {
  const lista = [];
  for (let m = ABRE; m < FECHA; m += PASSO) lista.push(pad(Math.floor(m / 60)) + ':' + pad(m % 60));
  return lista;
}

// Retorna o instante (ms) do início do horário em São Paulo, ou null se inválido.
function inicioSlot(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [y, m, d] = date.split('-').map(Number);
  if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0) return null; // domingo fechado
  const [hh, mm] = time.split(':').map(Number);
  const min = hh * 60 + mm;
  if (min < ABRE || min >= FECHA || min % PASSO) return null;
  const t = Date.parse(`${date}T${time}:00-03:00`);
  return isNaN(t) ? null : t;
}

function reservavel(date, time) {
  const t = inicioSlot(date, time);
  return t !== null && t >= Date.now() + ANTECEDENCIA_MIN * 60000;
}

module.exports = { SERVICOS, horarios, inicioSlot, reservavel, HOLD_S, CANCEL_ATE_MIN, REEMBOLSO_NO_SHOW };
