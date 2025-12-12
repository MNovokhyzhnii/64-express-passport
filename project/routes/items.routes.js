// src/routes/items.routes.js
const express = require("express");
const { ObjectId } = require("mongodb");
const { getDb } = require("../db");

const router = express.Router();

function asObjectId(id) {
  try {
    return new ObjectId(id);
  } catch (err) {
    return null;
  }
}

router.get("/stream", async (req, res) => {
  try {
    const db = getDb();
    const collection = db.collection("items");

    const limit = Math.min(Math.max(Number(req.query.limit) || 1000, 1), 5000);
    const skip = Math.max(Number(req.query.skip) || 0, 0);

    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");

    const cursor = collection
      .find(
        {},
        {
          projection: {
            _id: 1,
            name: 1,
            price: 1,
            category: 1,
            createdAt: 1,
          },
        }
      )
      .skip(skip)
      .limit(limit);

    const cleanup = () => cursor.close().catch(() => {});
    req.on("close", cleanup);

    for await (const doc of cursor) {
      res.write(`${JSON.stringify(doc)}\n`);
    }

    cleanup();
    res.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to stream items" });
  }
});

router.get("/stats/category-prices", async (req, res) => {
  try {
    const db = getDb();
    const collection = db.collection("items");

    const match = {};
    const numericBounds = {};
    const minPrice = Number(req.query.minPrice);
    if (Number.isFinite(minPrice)) {
      numericBounds.$gte = minPrice;
    }
    const maxPrice = Number(req.query.maxPrice);
    if (Number.isFinite(maxPrice)) {
      numericBounds.$lte = maxPrice;
    }
    if (Object.keys(numericBounds).length > 0) {
      match.price = numericBounds;
    }

    const pipeline = [];
    if (Object.keys(match).length > 0) {
      pipeline.push({ $match: match });
    }
    pipeline.push(
      {
        $group: {
          _id: "$category",
          totalItems: { $sum: 1 },
          avgPrice: { $avg: "$price" },
          minPrice: { $min: "$price" },
          maxPrice: { $max: "$price" },
          uniqueNames: { $addToSet: "$name" },
        },
      },
      {
        $project: {
          _id: 0,
          category: { $ifNull: ["$_id", "uncategorized"] },
          totalItems: 1,
          avgPrice: { $round: ["$avgPrice", 2] },
          minPrice: 1,
          maxPrice: 1,
          uniqueNamesCount: { $size: "$uniqueNames" },
        },
      },
      { $sort: { totalItems: -1, category: 1 } }
    );

    const stats = await collection.aggregate(pipeline).toArray();
    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to aggregate item stats" });
  }
});

router.get("/", async (req, res) => {
  try {
    const db = getDb();
    const collection = db.collection("items");

    const { name, category, minPrice, maxPrice, fields } = req.query;

    const filter = {};
    if (name) filter.name = name;
    if (category) filter.category = category;
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    const projection = {};
    if (fields) {
      fields
        .split(",")
        .map((f) => f.trim())
        .filter(Boolean)
        .forEach((field) => {
          if (field.startsWith("-")) {
            projection[field.slice(1)] = 0;
          } else {
            projection[field] = 1;
          }
        });
    }

    const options =
      Object.keys(projection).length > 0 ? { projection } : undefined;

    const items = await collection.find(filter, options).toArray();
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch items" });
  }
});

router.post("/one", async (req, res) => {
  try {
    const db = getDb();
    const collection = db.collection("items");

    const doc = req.body;
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
      return res.status(400).json({ error: "Body must be a JSON object" });
    }

    const result = await collection.insertOne(doc);

    res.status(201).json({
      message: "Item inserted",
      insertedId: result.insertedId,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to insert item" });
  }
});

router.post("/many", async (req, res) => {
  try {
    const db = getDb();
    const collection = db.collection("items");

    const docs = req.body;
    if (!Array.isArray(docs) || docs.length === 0) {
      return res
        .status(400)
        .json({ error: "Body must be a non-empty JSON array" });
    }

    const result = await collection.insertMany(docs);

    res.status(201).json({
      message: "Items inserted",
      insertedCount: result.insertedCount,
      insertedIds: result.insertedIds,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to insert many items" });
  }
});

router.patch("/one/:id", async (req, res) => {
  try {
    const db = getDb();
    const collection = db.collection("items");

    const id = asObjectId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "Invalid item id" });
    }

    const updates = req.body;
    if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
      return res.status(400).json({ error: "Body must be a JSON object" });
    }

    const result = await collection.updateOne({ _id: id }, { $set: updates });

    res.json({
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update item" });
  }
});

router.patch("/many", async (req, res) => {
  try {
    const db = getDb();
    const collection = db.collection("items");

    const { filter, updates } = req.body || {};
    if (!filter || typeof filter !== "object") {
      return res.status(400).json({ error: "Body must include a filter" });
    }
    if (!updates || typeof updates !== "object") {
      return res.status(400).json({ error: "Body must include updates" });
    }

    const result = await collection.updateMany(filter, { $set: updates });

    res.json({
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update many items" });
  }
});

router.put("/one/:id", async (req, res) => {
  try {
    const db = getDb();
    const collection = db.collection("items");

    const id = asObjectId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "Invalid item id" });
    }

    const newDoc = req.body;
    if (!newDoc || typeof newDoc !== "object" || Array.isArray(newDoc)) {
      return res.status(400).json({ error: "Body must be a JSON object" });
    }

    const result = await collection.replaceOne({ _id: id }, newDoc);

    res.json({
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to replace item" });
  }
});

router.delete("/one/:id", async (req, res) => {
  try {
    const db = getDb();
    const collection = db.collection("items");

    const id = asObjectId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "Invalid item id" });
    }

    const result = await collection.deleteOne({ _id: id });

    res.json({
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete item" });
  }
});

router.delete("/many", async (req, res) => {
  try {
    const db = getDb();
    const collection = db.collection("items");

    const { filter } = req.body || {};
    if (!filter || typeof filter !== "object") {
      return res.status(400).json({ error: "Body must include a filter" });
    }

    const result = await collection.deleteMany(filter);

    res.json({
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete many items" });
  }
});

module.exports = router;
