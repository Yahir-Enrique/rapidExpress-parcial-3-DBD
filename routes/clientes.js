const router = require('express').Router();
const { getDb } = require('../db');
const { siguienteId } = require('../utils');

const col = () => getDb().collection('clientes');

// READ: todos
router.get('/', async (req, res) => {
  try {
    res.json(await col().find().sort({ _id: 1 }).toArray());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// READ: uno
router.get('/:id', async (req, res) => {
  try {
    const c = await col().findOne({ _id: req.params.id });
    if (!c) return res.status(404).json({ error: 'Cliente no encontrado' });
    res.json(c);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// CREATE
router.post('/', async (req, res) => {
  try {
    const { nombre, telefono, correo, departamento } = req.body;
    if (!nombre || !correo) {
      return res.status(400).json({ error: 'El nombre y el correo son obligatorios' });
    }
    const _id = await siguienteId(col(), 'C');
    await col().insertOne({ _id, nombre, telefono, correo, departamento });
    res.status(201).json({ mensaje: 'Cliente creado', _id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// UPDATE
router.put('/:id', async (req, res) => {
  try {
    const { nombre, telefono, correo, departamento } = req.body;
    if (!nombre || !correo) {
      return res.status(400).json({ error: 'El nombre y el correo son obligatorios' });
    }
    const r = await col().updateOne(
      { _id: req.params.id },
      { $set: { nombre, telefono, correo, departamento } }
    );
    if (r.matchedCount === 0) return res.status(404).json({ error: 'Cliente no encontrado' });
    res.json({ mensaje: 'Cliente actualizado' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE (no se elimina si tiene envíos o pagos asociados)
router.delete('/:id', async (req, res) => {
  try {
    const db = getDb();
    const id = req.params.id;
    const envios = await db.collection('envios').countDocuments({ cliente_id: id });
    const pagos = await db.collection('pagos').countDocuments({ cliente_id: id });
    if (envios > 0 || pagos > 0) {
      return res.status(409).json({
        error: `No se puede eliminar: el cliente tiene ${envios} envío(s) y ${pagos} pago(s) asociados`
      });
    }
    const r = await col().deleteOne({ _id: id });
    if (r.deletedCount === 0) return res.status(404).json({ error: 'Cliente no encontrado' });
    res.json({ mensaje: 'Cliente eliminado' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
