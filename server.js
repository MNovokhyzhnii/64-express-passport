// server.js
const express = require("express");
const session = require("express-session");
const cookieParser = require("cookie-parser");
const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;

const app = express();
const PORT = process.env.PORT || 3000;

// ==== "БАЗА ДАНИХ" ДЛЯ ПРИКЛАДУ (в пам'яті) ====
const users = []; // [{ id, email, password }]

// Пошук користувача за email
function findUserByEmail(email) {
  return users.find((u) => u.email === email);
}

function findUserById(id) {
  return users.find((u) => u.id === id);
}

// ==== НАЛАШТУВАННЯ PASSPORT (Local Strategy) ====

// usernameField: 'email' -> беремо логін з поля "email", а не "username"
passport.use(
  new LocalStrategy(
    { usernameField: "email", passwordField: "password" },
    (email, password, done) => {
      const user = findUserByEmail(email);

      if (!user) {
        return done(null, false, { message: "User not found" });
      }

      // Для ДЗ просте порівняння пароля (без хешування)
      if (user.password !== password) {
        return done(null, false, { message: "Wrong password" });
      }

      return done(null, user);
    }
  )
);

// Як зберігаємо користувача в сессії
passport.serializeUser((user, done) => {
  done(null, user.id); // у сессію кладемо тільки id
});

// Як дістаємо користувача з сесії
passport.deserializeUser((id, done) => {
  const user = findUserById(id);
  if (!user) {
    return done(null, false);
  }
  done(null, user);
});

// ==== МІДЛВАРИ ====
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Сесії
app.use(
  session({
    secret: "super_secret_session_key", // заміни на свій
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true, // cookie недоступна з JS в браузері
      secure: false, // true тільки на HTTPS (для локалки має бути false)
      maxAge: 60 * 60 * 1000, // 1 година
    },
  })
);

// Ініціалізація Passport + сесії Passport
app.use(passport.initialize());
app.use(passport.session());

function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  return res.status(401).json({ message: "Not authenticated" });
}

// ==== МАРШРУТИ АВТОРИЗАЦІЇ ====

// Реєстрація
app.post("/register", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  if (findUserByEmail(email)) {
    return res.status(400).json({ message: "User already exists" });
  }

  const newUser = {
    id: users.length + 1,
    email,
    password, // у реальному проекті треба хешувати
  };
  users.push(newUser);

  // одразу логіним користувача після реєстрації
  req.login(newUser, (err) => {
    if (err) {
      return res.status(500).json({ message: "Login after register failed" });
    }
    return res
      .status(201)
      .json({ message: "User registered", userId: newUser.id });
  });
});

// Логін через Passport Local Strategy
app.post("/login", passport.authenticate("local"), (req, res) => {
  // Якщо сюди дійшли — аутентифікація пройшла успішно, сесія створена
  res.json({ message: "Logged in successfully" });
});

// Вихід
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

// Простий кореневий маршрут
app.get("/", (req, res) => {
  res.send("Home route. Use /register, /login, /protected");
});

// ==== СТАРТ СЕРВЕРА ====
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
