const { MongoClient } = require('mongodb');

let client;
let db;

async function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri || !process.env.DB_NAME) {
    throw new Error('Faltan MONGODB_URI o DB_NAME');
  }
  client = new MongoClient(uri);
  await client.connect();
  db = client.db(process.env.DB_NAME);
  console.log('Conectado a MongoDB Atlas', process.env.DB_NAME);
}

function getDb() {
  return db;
}

module.exports = { connect, getDb };
