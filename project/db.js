// src/db.js
const { MongoClient } = require("mongodb");

const uri = process.env.MONGODB_URI; // строка підключення з Atlas
const dbName = process.env.MONGODB_DB_NAME || "test";

let client;
let db;

async function connectToDb() {
  if (db) return db;

  client = new MongoClient(uri);
  await client.connect();
  console.log("✅ Connected to MongoDB Atlas");

  db = client.db(dbName);
  return db;
}

function getDb() {
  if (!db) {
    throw new Error("DB is not initialized. Call connectToDb() first.");
  }
  return db;
}

module.exports = {
  connectToDb,
  getDb,
};
