// server.js
const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const path = require("path");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

// ====== Models ======
const User = require("./models/User");
const Entry = require("./models/Entry");

const app = express();

// ====== Config ======
const PORT = 4000;
const MONGO_URI = "mongodb://127.0.0.1:27017/mind_mirror";

mongoose.connect(MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log("✅ MongoDB connected"))
.catch((err) => console.error("Mongo error:", err));

// ====== Middlewares ======
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.static(path.join(__dirname, "public")));
app.use(bodyParser.urlencoded({ extended: true }));

// ====== Simple in-memory session (VERY basic) ======
let currentUser = null;

// ====== Routes ======

// Landing page
app.get("/", (req, res) => {
  res.render("index", { user: currentUser });
});

// Register (GET form)
app.get("/register", (req, res) => {
  res.render("register", { error: null });
});

// Register (POST)
app.post("/register", async (req, res) => {
  const { name, email, password } = req.body;
  try {
    const exists = await User.findOne({ email });
    if (exists) return res.render("register", { error: "Email already exists" });

    const user = new User({ name, email, password });
    await user.save();
    currentUser = user;
    res.redirect("/dashboard");
  } catch (err) {
    console.error(err);
    res.render("register", { error: "Something went wrong" });
  }
});

// Login (GET form)
app.get("/login", (req, res) => {
  res.render("login", { error: null });
});

// Login (POST)
app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email, password });
    if (!user) return res.render("login", { error: "Invalid credentials" });

    currentUser = user;
    res.redirect("/dashboard");
  } catch (err) {
    console.error(err);
    res.render("login", { error: "Something went wrong" });
  }
});

// Logout
app.get("/logout", (req, res) => {
  currentUser = null;
  res.redirect("/");
});

// Dashboard (protected)
app.get("/dashboard", async (req, res) => {
  if (!currentUser) return res.redirect("/login");
  const entries = await Entry.find({ userId: currentUser._id }).sort({ date: -1 });
  res.render("dashboard", { user: currentUser, entries });
});

// Add entry
app.post("/entries", async (req, res) => {
  if (!currentUser) return res.redirect("/login");
  const { date, mood, note } = req.body;
  try {
    const entry = new Entry({ userId: currentUser._id, date, mood, note });
    await entry.save();
    res.redirect("/dashboard");
  } catch (err) {
    console.error(err);
    res.redirect("/dashboard");
  }
});

// Delete entry
app.post("/entries/:id/delete", async (req, res) => {
  if (!currentUser) return res.redirect("/login");
  try {
    await Entry.deleteOne({ _id: req.params.id, userId: currentUser._id });
    res.redirect("/dashboard");
  } catch (err) {
    console.error(err);
    res.redirect("/dashboard");
  }
});

app.get("/blog", (req, res) => {
  res.render("blog");
});

// === Forgot Password === //
// GET form
app.get("/forgot", (req, res) => {
  res.render("forgot", { error: null, success: null });
});

// POST send reset email
app.post("/forgot", async (req, res) => {
  const { email } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) return res.render("forgot", { error: "Email not found", success: null });

    // Create reset token and expiry 1 hour
    const resetToken = crypto.randomBytes(20).toString("hex");
    user.resetToken = resetToken;
    user.resetTokenExpiry = Date.now() + 3600000;
    await user.save();

    // Email transporter setup (replace with your credentials)
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: "your-email@gmail.com", // replace with your email
        pass: "your-app-password", // replace with your app password
      },
    });
    const resetLink = `http://localhost:4000/reset/${resetToken}`;
    await transporter.sendMail({
      to: user.email,
      subject: "Password Reset Request",
      html: `<p>Reset your password <a href="${resetLink}">here</a></p>`
    });

    res.render("forgot", { error: null, success: "Password reset email sent!" });
  } catch (err) {
    console.error(err);
    res.render("forgot", { error: "Something went wrong", success: null });
  }
});

// GET reset form
app.get("/reset/:token", async (req, res) => {
  const user = await User.findOne({
    resetToken: req.params.token,
    resetTokenExpiry: { $gt: Date.now() }
  });
  if (!user) return res.render("reset", { error: "Invalid or expired token", success: null, token: null });

  res.render("reset", { error: null, success: null, token: req.params.token });
});

// POST reset password
app.post("/reset/:token", async (req, res) => {
  const { password } = req.body;
  try {
    const user = await User.findOne({
      resetToken: req.params.token,
      resetTokenExpiry: { $gt: Date.now() }
    });
    if (!user) return res.render("reset", { error: "Invalid or expired token", success: null, token: null });

    user.password = password;
    user.resetToken = undefined;
    user.resetTokenExpiry = undefined;
    await user.save();

    res.render("reset", { error: null, success: "Password reset successful! You can login now.", token: null });
  } catch (err) {
    console.error(err);
    res.render("reset", { error: "Something went wrong", success: null, token: null });
  }
});

// ====== Start Server ======
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
