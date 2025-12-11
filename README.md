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

- `POST /register` — body `{ email, password }`; creates user and logs them in (plain-text passwords for demo only).
- `POST /login` — Passport local auth using email/password.
- `POST /logout` — destroys the session.
- `GET /protected` — requires an authenticated session.
- `GET /articles` — reads all docs from the `articles` collection and renders a simple grid.
- `GET /` — short usage hint.

## Items CRUD API (`project/app.js` → `project/routes/items.routes.js`)

Base path: `/items`

- `GET /items?name=Test&fields=name,price,-_id` — find with optional filters (`name`, `category`, `minPrice`, `maxPrice`) and projection via `fields` (`field1,field2,-_id`).  
  **Response 200**: array of documents with requested fields.

- `POST /items/one` — insert one document.  
  **Request**:

  ```bash
  curl -X POST http://localhost:3000/items/one \
    -H "Content-Type: application/json" \
    -d '{"name":"Apple","price":1.99,"category":"fruit","inStock":true}'
  ```

  **Response 201**: `{ "message": "Item inserted", "insertedId": "<id>" }`

- `POST /items/many` — insert multiple documents.  
  **Request**:

  ```bash
  curl -X POST http://localhost:3000/items/many \
    -H "Content-Type: application/json" \
    -d '[{"name":"Orange","price":2.5},{"name":"Milk","price":1.5,"category":"dairy"}]'
  ```

  **Response 201**: `{ "message": "Items inserted", "insertedCount": 2, "insertedIds": { ... } }`

- `PATCH /items/one/:id` — update fields on a single document with `$set`.  
  **Request**:

  ```bash
  curl -X PATCH http://localhost:3000/items/one/<id> \
    -H "Content-Type: application/json" \
    -d '{"price":2.25,"inStock":false}'
  ```

  **Response 200**: `{ "matchedCount": 1, "modifiedCount": 1 }`

- `PATCH /items/many` — update many with a filter.  
  **Request**:

  ```bash
  curl -X PATCH http://localhost:3000/items/many \
    -H "Content-Type: application/json" \
    -d '{ "filter": { "category": "fruit" }, "updates": { "inStock": true } }'
  ```

  **Response 200**: `{ "matchedCount": <n>, "modifiedCount": <n> }`

- `PUT /items/one/:id` — replace a document completely.  
  **Request**:

  ```bash
  curl -X PUT http://localhost:3000/items/one/<id> \
    -H "Content-Type: application/json" \
    -d '{"name":"New item","price":10,"category":"misc"}'
  ```

  **Response 200**: `{ "matchedCount": 1, "modifiedCount": 1 }`

- `DELETE /items/one/:id` — delete one by id.  
  **Response 200**: `{ "deletedCount": 1 }`

- `DELETE /items/many` — delete many matching a filter.  
  **Request**:
  ```bash
  curl -X DELETE http://localhost:3000/items/many \
    -H "Content-Type: application/json" \
    -d '{ "filter": { "inStock": false } }'
  ```
  **Response 200**: `{ "deletedCount": <n> }`

Notes:

- `fields` projection in `GET /items` supports `-` prefix to exclude (e.g., `-description,-_id`).
- `filter` is required for bulk update/delete to avoid accidental collection-wide operations.
