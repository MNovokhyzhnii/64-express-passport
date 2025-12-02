# Express + Passport + MongoDB Atlas

Express server that uses Passport local strategy for session-based auth and reads data from MongoDB Atlas to render an articles page.

## Prerequisites
- Node.js 18+
- MongoDB Atlas cluster + a database with an `articles` collection (any schema, see example below)

## Setup
1) Install deps:
```bash
cd express-passport
npm install
```
2) Create `.env` in `express-passport/`:
```
MONGO_URI=your_atlas_connection_string
SESSION_SECRET=replace_me
PORT=3000
```
3) Seed a few articles (example via Mongo shell or Atlas UI):
```javascript
db.articles.insertMany([
  { title: "First post", body: "Atlas data is now rendered by Express." },
  { title: "Second post", body: "Secure routes still use Passport sessions." }
]);
```
4) Start the server:
```bash
npm start
```
Then open `http://localhost:3000/articles` to see the data rendered as HTML.

## Routes
- `POST /register` – body `{ email, password }`; creates user in MongoDB and logs them in (plain-text passwords for demo only).
- `POST /login` – Passport local auth using email/password.
- `POST /logout` – destroys the session.
- `GET /protected` – requires an authenticated session.
- `GET /articles` – reads all docs from the `articles` collection and renders a simple grid.
- `GET /` – short usage hint.

## Notes
- Passwords are stored as plain text for training purposes; add hashing before production use.
- Ensure `MONGO_URI` points to Atlas with network access allowed for your IP.
