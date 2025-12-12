# Express + Passport + MongoDB Atlas

Two entry points live in this repo:

- `server.js`: Passport local strategy with sessions + Mongoose for the `articles` page.
- `project/app.js`: MongoDB driver CRUD API for an `items` collection (insert/update/replace/delete/find with projection).

## Prerequisites

- Node.js 18+
- MongoDB Atlas cluster

## Environment

- Auth server (`server.js`): `MONGO_URI`, `SESSION_SECRET`, optional `PORT` (defaults 3000).
- Items API (`project/app.js`): `MONGODB_URI`, optional `MONGODB_DB_NAME` (defaults `test`), optional `PORT` (defaults 3000).

Create `.env` in the repo root. Example for both apps:

```
MONGO_URI=your_atlas_connection_string_for_articles
SESSION_SECRET=replace_me
MONGODB_URI=your_atlas_connection_string_for_items
MONGODB_DB_NAME=test
PORT=3000
```

## Run

```bash
npm install

# Auth + articles app
npm start

# Items CRUD API (in another terminal; can override PORT)
node project/app.js
```

## Auth + Articles routes (`server.js`)

- `POST /register` - body `{ email, password }`; creates user and logs them in (plain-text passwords for demo only).
- `POST /login` - Passport local auth using email/password.
- `POST /logout` - destroys the session.
- `GET /protected` - requires an authenticated session.
- `GET /articles` - reads all docs from the `articles` collection and renders a simple grid.
- `GET /` - short usage hint.

## Items CRUD API (`project/app.js` & `project/routes/items.routes.js`)

Base path: `/items`

- `GET /items?name=Test&fields=name,price,-_id` - find with optional filters (`name`, `category`, `minPrice`, `maxPrice`) and projection via `fields` (`field1,field2,-_id`).  
  **Response 200**: array of documents with requested fields.

- `POST /items/one` - insert one document.  
  **Request**:

  ```bash
  curl -X POST http://localhost:3000/items/one \
    -H "Content-Type: application/json" \
    -d '{"name":"Apple","price":1.99,"category":"fruit","inStock":true}'
  ```

  **Response 201**: `{ "message": "Item inserted", "insertedId": "<id>" }`

- `POST /items/many` - insert multiple documents.  
  **Request**:

  ```bash
  curl -X POST http://localhost:3000/items/many \
    -H "Content-Type: application/json" \
    -d '[{"name":"Orange","price":2.5},{"name":"Milk","price":1.5,"category":"dairy"}]'
  ```

  **Response 201**: `{ "message": "Items inserted", "insertedCount": 2, "insertedIds": { ... } }`

- `PATCH /items/one/:id` - update fields on a single document with `$set`.  
  **Request**:

  ```bash
  curl -X PATCH http://localhost:3000/items/one/<id> \
    -H "Content-Type: application/json" \
    -d '{"price":2.25,"inStock":false}'
  ```

  **Response 200**: `{ "matchedCount": 1, "modifiedCount": 1 }`

- `PATCH /items/many` - update many with a filter.  
  **Request**:

  ```bash
  curl -X PATCH http://localhost:3000/items/many \
    -H "Content-Type: application/json" \
    -d '{ "filter": { "category": "fruit" }, "updates": { "inStock": true } }'
  ```

  **Response 200**: `{ "matchedCount": <n>, "modifiedCount": <n> }`

- `PUT /items/one/:id` - replace a document completely.  
  **Request**:

  ```bash
  curl -X PUT http://localhost:3000/items/one/<id> \
    -H "Content-Type: application/json" \
    -d '{"name":"New item","price":10,"category":"misc"}'
  ```

  **Response 200**: `{ "matchedCount": 1, "modifiedCount": 1 }`

- `DELETE /items/one/:id` - delete one by id.  
  **Response 200**: `{ "deletedCount": 1 }`

- `DELETE /items/many` - delete many matching a filter.  
  **Request**:
  ```bash
  curl -X DELETE http://localhost:3000/items/many \
    -H "Content-Type: application/json" \
    -d '{ "filter": { "inStock": false } }'
  ```
  **Response 200**: `{ "deletedCount": <n> }`

## Items API: Cursor + Aggregation routes

- `GET /items/stream?limit=1000&skip=0` - streams documents as NDJSON using a MongoDB cursor (no large in-memory array). The stream stops after `limit` docs (max 5000) and respects `skip`.  
  **Test:**  
  ```bash
  curl -N "http://localhost:3000/items/stream?limit=50&skip=10"
  ```
  **Response 200:** one JSON object per line with `_id,name,price,category,createdAt`.

- `GET /items/stats/category-prices?minPrice=0&maxPrice=100` - aggregation pipeline grouped by `category`; returns total items, rounded average price, min/max price, and unique name count. Optional `minPrice`/`maxPrice` bounds apply to `price` before grouping.  
  **Test:**  
  ```bash
  curl "http://localhost:3000/items/stats/category-prices?minPrice=1"
  ```
  **Response 200:**  
  ```json
  [
    {
      "category": "fruit",
      "totalItems": 12,
      "avgPrice": 2.14,
      "minPrice": 1.02,
      "maxPrice": 4.5,
      "uniqueNamesCount": 5
    }
  ]
  ```

### Testing flow for new routes

1) Seed data (one-off):  
```bash
curl -X POST http://localhost:3000/items/many \
  -H "Content-Type: application/json" \
  -d '[{"name":"Apple","price":1.5,"category":"fruit"},{"name":"Orange","price":2.0,"category":"fruit"},{"name":"Milk","price":3.0,"category":"dairy"}]'
```
2) Verify streaming cursor does not buffer all docs:  
```bash
curl -N "http://localhost:3000/items/stream?limit=2"
```
3) Verify aggregation results:  
```bash
curl "http://localhost:3000/items/stats/category-prices"
curl "http://localhost:3000/items/stats/category-prices?minPrice=2&maxPrice=5"
```
Expect grouped stats with average/min/max per category.

Notes:

- `fields` projection in `GET /items` supports `-` prefix to exclude (e.g., `-description,-_id`).
- `filter` is required for bulk update/delete to avoid accidental collection-wide operations.
