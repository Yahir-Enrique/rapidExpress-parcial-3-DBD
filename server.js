const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { connect } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'))); 

app.use('/api/clientes', require('./routes/clientes'));
app.use('/api/repartidores', require('./routes/repartidores'));
app.use('/api/envios', require('./routes/envios'));
app.use('/api/rutas', require('./routes/rutas'));
app.use('/api/busquedas', require('./routes/busquedas'));

// Ruta no encontrada dentro de /api
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

const PORT = process.env.PORT || 3001;
connect()
  .then(() => app.listen(PORT, () => console.log(`🚀 Servidor en http://localhost:${PORT}`)))
  .catch(err => {
    console.error('No se pudo conectar a MongoDB:', err.message);
    process.exit(1);
  });
