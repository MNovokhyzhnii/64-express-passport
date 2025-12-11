// src/app.js
require("dotenv").config();
const express = require("express");
const { connectToDb } = require("./db");
const itemsRouter = require("./routes/items.routes");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get("/", (req, res) => {
  res.send("Items API is running");
});

app.use("/items", itemsRouter);

connectToDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`API server is running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB", err);
    process.exit(1);
  });
