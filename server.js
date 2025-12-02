require("dotenv").config();
const express = require("express");
const session = require("express-session");
const cookieParser = require("cookie-parser");
const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;
const mongoose = require("mongoose");

const app = express();
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || "dev_session_secret";
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  throw new Error("MONGO_URI is required. Add it to your .env file.");
}

mongoose.set("strictQuery", true);

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
  },
  { timestamps: true }
);

const articleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    body: { type: String, required: true },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
const Article = mongoose.model("Article", articleSchema);

passport.use(
  new LocalStrategy(
    { usernameField: "email", passwordField: "password" },
    async (email, password, done) => {
      try {
        const user = await User.findOne({ email }).exec();

        if (!user) {
          return done(null, false, { message: "User not found" });
        }

        // NOTE: passwords are stored in plain text for demo purposes only
        if (user.password !== password) {
          return done(null, false, { message: "Wrong password" });
        }

        return done(null, user);
      } catch (err) {
        return done(err);
      }
    }
  )
);

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id).exec();
    if (!user) {
      return done(null, false);
    }
    return done(null, user);
  } catch (err) {
    return done(err);
  }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false,
      maxAge: 60 * 60 * 1000,
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  return res.status(401).json({ message: "Not authenticated" });
}

app.post("/register", async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    const existing = await User.findOne({ email }).exec();
    if (existing) {
      return res.status(400).json({ message: "User already exists" });
    }

    const newUser = await User.create({ email, password });

    req.login(newUser, (err) => {
      if (err) {
        return next(err);
      }
      return res
        .status(201)
        .json({ message: "User registered", userId: newUser.id });
    });
  } catch (err) {
    return next(err);
  }
});

app.post("/login", passport.authenticate("local"), (req, res) => {
  res.json({ message: "Logged in successfully" });
});

app.post("/logout", (req, res, next) => {
  req.logout((err) => {
    if (err) {
      return next(err);
    }
    req.session.destroy(() => {
      res.clearCookie("connect.sid");
      res.json({ message: "Logged out" });
    });
  });
});

app.get("/protected", ensureAuthenticated, (req, res) => {
  res.json({
    message: "This is protected route",
    user: {
      id: req.user.id,
      email: req.user.email,
    },
  });
});

app.get("/articles", async (req, res, next) => {
  try {
    const articles = await Article.find().sort({ createdAt: -1 }).lean();
    const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Articles</title>
    <style>
      body { font-family: Arial, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 32px; }
      h1 { margin-top: 0; color: #93c5fd; }
      .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; padding: 0; list-style: none; }
      .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 16px; box-shadow: 0 10px 40px rgba(0,0,0,0.28); }
      .title { font-size: 18px; font-weight: 700; margin: 0 0 8px; color: #bfdbfe; }
      .body { margin: 0; color: #cbd5e1; line-height: 1.5; }
      .empty { color: #94a3b8; margin-top: 12px; }
      footer { margin-top: 32px; color: #94a3b8; font-size: 14px; }
      a { color: #93c5fd; }
    </style>
  </head>
  <body>
    <h1>Articles</h1>
    ${
      articles.length
        ? `<ul class="grid">${articles
            .map(
              (a) =>
                `<li class="card"><p class="title">${a.title}</p><p class="body">${a.body}</p></li>`
            )
            .join("")}</ul>`
        : '<p class="empty">No articles found. Add some documents to the "articles" collection.</p>'
    }
    <footer>Protected route: <a href="/protected">/protected</a></footer>
  </body>
</html>`;
    res.send(page);
  } catch (err) {
    return next(err);
  }
});

app.get("/", (req, res) => {
  res.send(
    "Home route. Use /register, /login, /protected, or view articles at /articles"
  );
});

app.use((err, req, res, next) => {
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(500).json({ message: "Internal server error" });
});

async function start() {
  try {
    await mongoose.connect(MONGO_URI);
    // eslint-disable-next-line no-console
    console.log("Connected to MongoDB Atlas");
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start server", err);
    process.exit(1);
  }
}

start();
