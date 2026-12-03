async function siguienteId(col, prefijo) {
  const docs = await col.find({}, { projection: { _id: 1 } }).toArray();
  const max = docs.reduce((m, d) => {
    const n = parseInt(String(d._id).slice(prefijo.length), 10);
    return Number.isNaN(n) ? m : Math.max(m, n);
  }, 0);
  return prefijo + String(max + 1).padStart(2, '0');
}

module.exports = { siguienteId };
