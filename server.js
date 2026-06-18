const express = require("express");
const nodemailer = require("nodemailer");
const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcrypt");
const path = require("path");

const app = express();

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname)); // Serve all static files

// SQLite Database (for signup/login)
const db = new sqlite3.Database("users.db", (err) => {
    if (err) console.error("Database error:", err);
    else console.log("Connected to SQLite database: users.db");
});

db.run(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )
`);

// Nodemailer Transporter
const transporter = nodemailer.createTransport({  // Fixed typo: createTransport, not createTransporter
    service: "gmail",
    auth: {
        user: "bscsa.must31@gmail.com",
        pass: "xxhppkpfmdrtfgcd"
    }
});

transporter.verify((err) => {
    if (err) console.error("SMTP Error:", err);
    else console.log("Email transporter ready");
});

// === ROUTES ===

app.get("/", (req, res) => res.redirect("/index.html"));

// Cleaner URLs for signup/login
app.get("/signup", (req, res) => res.sendFile(path.join(__dirname, "signup.html")));
app.get("/login", (req, res) => res.sendFile(path.join(__dirname, "login.html")));

// Backward compatibility
app.get("/signup.html", (req, res) => res.sendFile(path.join(__dirname, "signup.html")));
app.get("/login.html", (req, res) => res.sendFile(path.join(__dirname, "login.html")));

// === CONTACT FORM POST (THIS WAS MISSING!) ===
app.post("/send-message", async (req, res) => {
    const { name, email, message } = req.body;

    const mailOptions = {
        from: `"Contact Form" <bscsa.must31@gmail.com>`,
        to: "bscsa.must31@gmail.com",
        replyTo: email,
        subject: `New Message from ${name || "Visitor"}`,
        text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log("Contact email sent!");
        res.redirect("/contacts.html?status=success");
    } catch (error) {
        console.error("Contact email failed:", error);
        res.redirect("/contacts.html?status=error");
    }
});

// === SIGNUP POST ===
app.post("/signup", async (req, res) => {
    const { name, email, password } = req.body;

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(
            "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
            [name, email, hashedPassword],
            function (err) {
                if (err) {
                    console.error("Signup DB error:", err);
                    return res.redirect("/signup?error=Email+already+exists");
                }

                // Welcome email
                const mailOptions = {
                    from: `"Your Shop" <bscsa.must31@gmail.com>`,
                    to: email,
                    subject: "Welcome! Registration Successful",
                    text: `Hi ${name},\n\nThank you for signing up!\n\nBest regards,\nYour Shop Team`
                };

                transporter.sendMail(mailOptions, (error) => {
                    if (error) console.error("Welcome email failed:", error);
                });

                res.redirect("/signup?success=registered");
            }
        );
    } catch (err) {
        console.error(err);
        res.redirect("/signup?error=Server+error");
    }
});

// === LOGIN POST ===
app.post("/login", (req, res) => {
    const { email, password } = req.body;

    db.get("SELECT * FROM users WHERE email = ?", [email], async (err, user) => {
        if (err || !user) {
            return res.redirect("/login?error=Invalid+email+or+password");
        }

        const match = await bcrypt.compare(password, user.password);
        if (match) {
            const mailOptions = {
                from: `"Your Shop" <bscsa.must31@gmail.com>`,
                to: email,
                subject: "Login Successful",
                text: `Hi ${user.name},\n\nYou have successfully logged in.\n\nBest regards,\nYour Shop Team`
            };

            transporter.sendMail(mailOptions, (error) => {
                if (error) console.error("Login email failed:", error);
            });

            res.redirect("/login?success=loggedin");
        } else {
            res.redirect("/login?error=Invalid+email+or+password");
        }
    });
});

// Server start
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`Open home: http://localhost:${PORT}/index.html`);
});