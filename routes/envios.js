const router = require('express').Router();
const { getDb } = require('../db');
const { siguienteId } = require('../utils');

const col = () => getDb().collection('envios');
const ESTADOS = ['pendiente', 'en_ruta', 'entregado', 'devuelto'];

// Convierte el JSON (todo texto) a los tipos correctos de la colección
function armarDoc(b) {
  return {
    cliente_id: b.cliente_id,
    repartidor_id: b.repartidor_id,
    ruta_id: b.ruta_id,
    estado: b.estado || 'pendiente',
    costo: Number(b.costo),
    peso_kg: Number(b.peso_kg),
    fecha_envio: new Date(b.fecha_envio),
    fecha_entrega: b.fecha_entrega ? new Date(b.fecha_entrega) : null,
    destino: { departamento: b.departamento, municipio: b.municipio }
  };
}

// Devuelve un mensaje de error o null si todo está bien
async function validar(b) {
  const obligatorios = ['cliente_id', 'repartidor_id', 'ruta_id', 'costo', 'peso_kg', 'fecha_envio', 'departamento', 'municipio'];
  const faltan = obligatorios.filter(k => b[k] === undefined || b[k] === '');
  if (faltan.length) return `Faltan campos obligatorios: ${faltan.join(', ')}`;
  if (!ESTADOS.includes(b.estado || 'pendiente')) return `Estado inválido. Usa: ${ESTADOS.join(', ')}`;
  if (isNaN(Number(b.costo)) || Number(b.costo) < 0) return 'El costo debe ser un número positivo';
  if (isNaN(Number(b.peso_kg)) || Number(b.peso_kg) <= 0) return 'El peso debe ser un número mayor que 0';
  if (isNaN(new Date(b.fecha_envio).getTime())) return 'La fecha de envío no es válida';
  const db = getDb();
  if (!(await db.collection('clientes').findOne({ _id: b.cliente_id }))) return `El cliente ${b.cliente_id} no existe`;
  if (!(await db.collection('repartidores').findOne({ _id: b.repartidor_id }))) return `El repartidor ${b.repartidor_id} no existe`;
  if (!(await db.collection('rutas').findOne({ _id: b.ruta_id }))) return `La ruta ${b.ruta_id} no existe`;
  return null;
}

// READ: todos
router.get('/', async (req, res) => {
  try {
    res.json(await col().find().sort({ _id: 1 }).toArray());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// READ: uno
router.get('/:id', async (req, res) => {
  try {
    const e = await col().findOne({ _id: req.params.id });
    if (!e) return res.status(404).json({ error: 'Envío no encontrado' });
    res.json(e);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// CREATE
router.post('/', async (req, res) => {
  try {
    const error = await validar(req.body);
    if (error) return res.status(400).json({ error });
    const _id = await siguienteId(col(), 'E');
    const codigo_rastreo = 'TRK-' + (1000 + parseInt(_id.slice(1), 10));
    await col().insertOne({ _id, codigo_rastreo, ...armarDoc(req.body) });
    res.status(201).json({ mensaje: 'Envío creado', _id, codigo_rastreo });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// UPDATE
router.put('/:id', async (req, res) => {
  try {
    const error = await validar(req.body);
    if (error) return res.status(400).json({ error });
    const r = await col().updateOne({ _id: req.params.id }, { $set: armarDoc(req.body) });
    if (r.matchedCount === 0) return res.status(404).json({ error: 'Envío no encontrado' });
    res.json({ mensaje: 'Envío actualizado' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE (también elimina sus pagos para no dejar datos huérfanos)
router.delete('/:id', async (req, res) => {
  try {
    const r = await col().deleteOne({ _id: req.params.id });
    if (r.deletedCount === 0) return res.status(404).json({ error: 'Envío no encontrado' });
    const p = await getDb().collection('pagos').deleteMany({ envio_id: req.params.id });
    res.json({ mensaje: `Envío eliminado (${p.deletedCount} pago(s) asociado(s) eliminado(s))` });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
