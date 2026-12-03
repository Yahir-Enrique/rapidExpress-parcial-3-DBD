const router = require('express').Router();
const { getDb } = require('../db');

// Arma un filtro de rango { $gte, $lte } solo con lo que el usuario envió
function rango(min, max) {
  if (min === undefined && max === undefined) return null;
  const r = {};
  if (min !== undefined && min !== '') r.$gte = Number(min);
  if (max !== undefined && max !== '') r.$lte = Number(max);
  return Object.keys(r).length ? r : null;
}

// 1) Envíos pendientes o en ruta, por departamento y costo
// GET /api/busquedas/envios?estado=en_ruta&departamento=Usulután&costo_min=5&costo_max=20
router.get('/envios', async (req, res) => {
  try {
    const { estado, departamento, costo_min, costo_max } = req.query;
    const filtro = { estado: { $in: ['pendiente', 'en_ruta'] } };
    if (estado) filtro.estado = estado;
    if (departamento) filtro['destino.departamento'] = departamento;
    const c = rango(costo_min, costo_max);
    if (c) filtro.costo = c;
    const datos = await getDb().collection('envios').find(filtro).sort({ costo: -1 }).toArray();
    res.json(datos);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// 2) Repartidores disponibles por zona asignada
// GET /api/busquedas/repartidores-disponibles?disponible=true&zona=San Miguel
router.get('/repartidores-disponibles', async (req, res) => {
  try {
    const { disponible = 'true', zona } = req.query;
    const pipeline = [
      { $match: { activo: disponible === 'true' } },
      { $lookup: { from: 'rutas', localField: '_id', foreignField: 'repartidor_id', as: 'rutas' } },
      { $match: { 'rutas.0': { $exists: true } } }
    ];
    if (zona) pipeline.push({ $match: { 'rutas.departamento': zona } });
    pipeline.push({
      $project: { nombre: 1, telefono: 1, activo: 1, zonas: '$rutas.departamento', rutas: '$rutas.nombre' }
    });
    res.json(await getDb().collection('repartidores').aggregate(pipeline).toArray());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// 3) Pagos que requieren revisión (por defecto: pendiente o fallido)
// GET /api/busquedas/pagos-revision?estado=fallido&monto_min=5&metodo=tarjeta
router.get('/pagos-revision', async (req, res) => {
  try {
    const { estado, monto_min, monto_max, metodo } = req.query;
    const filtro = { estado: { $in: ['pendiente', 'fallido'] } };
    if (estado) filtro.estado = estado;
    if (metodo) filtro.metodo = metodo;
    const m = rango(monto_min, monto_max);
    if (m) filtro.monto = m;
    res.json(await getDb().collection('pagos').find(filtro).sort({ monto: -1 }).toArray());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// 4) Clientes con más envíos y costos acumulados
// GET /api/busquedas/clientes-top?min_envios=3
router.get('/clientes-top', async (req, res) => {
  try {
    const min = Number(req.query.min_envios) || 1;
    const datos = await getDb().collection('envios').aggregate([
      { $group: { _id: '$cliente_id', total_envios: { $sum: 1 }, costo_acumulado: { $sum: '$costo' } } },
      { $match: { total_envios: { $gte: min } } },
      { $lookup: { from: 'clientes', localField: '_id', foreignField: '_id', as: 'cliente' } },
      { $unwind: '$cliente' },
      { $project: { _id: 0, cliente_id: '$_id', nombre: '$cliente.nombre', total_envios: 1, costo_acumulado: { $round: ['$costo_acumulado', 2] } } },
      { $sort: { total_envios: -1, costo_acumulado: -1 } }
    ]).toArray();
    res.json(datos);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// 5) Repartidores con alto volumen de entregas
// GET /api/busquedas/repartidores-top?min_entregados=2
router.get('/repartidores-top', async (req, res) => {
  try {
    const min = Number(req.query.min_entregados) || 1;
    const datos = await getDb().collection('envios').aggregate([
      { $match: { estado: 'entregado' } },
      { $group: { _id: '$repartidor_id', entregados: { $sum: 1 } } },
      { $match: { entregados: { $gte: min } } },
      { $lookup: { from: 'repartidores', localField: '_id', foreignField: '_id', as: 'repartidor' } },
      { $unwind: '$repartidor' },
      { $project: { _id: 0, repartidor_id: '$_id', repartidor: '$repartidor.nombre', entregados: 1 } },
      { $sort: { entregados: -1 } }
    ]).toArray();
    res.json(datos);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
