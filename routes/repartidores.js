const router = require('express').Router();
const { getDb } = require('../db');
const { siguienteId } = require('../utils');

const col = () => getDb().collection('repartidores');

// El formulario puede mandar "true"/"false" como texto
const aBool = v => v === true || v === 'true';

// READ: todos
router.get('/', async (req, res) => {
  try {
    res.json(await col().find().sort({ _id: 1 }).toArray());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// READ: uno
router.get('/:id', async (req, res) => {
  try {
    const r = await col().findOne({ _id: req.params.id });
    if (!r) return res.status(404).json({ error: 'Repartidor no encontrado' });
    res.json(r);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// CREATE
router.post('/', async (req, res) => {
  try {
    const { nombre, telefono, activo } = req.body;
    if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
    const _id = await siguienteId(col(), 'R');
    await col().insertOne({ _id, nombre, telefono, activo: activo === undefined ? true : aBool(activo) });
    res.status(201).json({ mensaje: 'Repartidor creado', _id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// UPDATE
router.put('/:id', async (req, res) => {
  try {
    const { nombre, telefono, activo } = req.body;
    if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
    const r = await col().updateOne(
      { _id: req.params.id },
      { $set: { nombre, telefono, activo: aBool(activo) } }
    );
    if (r.matchedCount === 0) return res.status(404).json({ error: 'Repartidor no encontrado' });
    res.json({ mensaje: 'Repartidor actualizado' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE (no se elimina si tiene rutas o envíos asignados)
router.delete('/:id', async (req, res) => {
  try {
    const db = getDb();
    const id = req.params.id;
    const rutas = await db.collection('rutas').countDocuments({ repartidor_id: id });
    const envios = await db.collection('envios').countDocuments({ repartidor_id: id });
    if (rutas > 0 || envios > 0) {
      return res.status(409).json({
        error: `No se puede eliminar: tiene ${rutas} ruta(s) y ${envios} envío(s) asignados. Mejor márcalo como inactivo.`
      });
    }
    const r = await col().deleteOne({ _id: id });
    if (r.deletedCount === 0) return res.status(404).json({ error: 'Repartidor no encontrado' });
    res.json({ mensaje: 'Repartidor eliminado' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
