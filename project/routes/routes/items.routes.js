import express from "express";
import { ObjectId } from "mongodb";
import { getDb } from "../db.js";

const router = express.Router();

router.get("/items/stream", async (req, res, next) => {
  try {
    const db = getDb();
    const limit = Math.min(Number(req.query.limit) || 1000, 5000);
    const skip = Number(req.query.skip) || 0;

    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    const cursor = ddb
      .collection("items")
      .find(
        {},
        { projection: { _id: 1, name: 1, price: 1, category: 1, createdAt: 1 } }
      )
      .skip(skip)
      .limit(limit);

    for await (const doc of cursor) {
      res.write(JSON.stringify(doc) + "\n");
    }
    res.end();
  } catch (err) {
    next(err);
  }
});
