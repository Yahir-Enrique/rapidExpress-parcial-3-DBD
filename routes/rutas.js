const router = require('express').Router();
const { getDb } = require('../db');

// Solo lectura: el formulario de envíos la usa para elegir la ruta
router.get('/', async (req, res) => {
  try {
    res.json(await getDb().collection('rutas').find().sort({ _id: 1 }).toArray());
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
