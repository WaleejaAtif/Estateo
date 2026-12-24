require("dotenv").config();

const mongoose = require("mongoose");
const readline = require("readline");
const connectDB = require("./config/db");
const User = require("./models/User");

const ask = (question) => {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            rl.close();
            resolve(answer.trim());
        });
    });
};

const askPassword = () => {
    return new Promise((resolve, reject) => {
        const stdin = process.stdin;
        const stdout = process.stdout;

        if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
            return reject(new Error("Please run this script in a normal PowerShell terminal."));
        }

        let password = "";
        stdout.write("Admin password (minimum 8 characters): ");

        stdin.setRawMode(true);
        stdin.resume();
        stdin.setEncoding("utf8");

        const handleInput = (key) => {
            if (key === "\u0003") {
                stdin.setRawMode(false);
                stdin.pause();
                reject(new Error("Admin setup cancelled."));
                return;
            }

            if (key === "\r" || key === "\n") {
                stdin.removeListener("data", handleInput);
                stdin.setRawMode(false);
                stdin.pause();
                stdout.write("\n");
                resolve(password);
                return;
            }

            if (key === "\u007f" || key === "\b") {
                password = password.slice(0, -1);
                return;
            }

            if (key >= " ") {
                password += key;
            }
        };

        stdin.on("data", handleInput);
    });
};

const requestedRole = process.argv[2] === "super-admin" ? "super_admin" : "admin";

async function createAdmin() {
    try {
        await connectDB();

        console.log(`\n--- Estateo ${requestedRole === "super_admin" ? "Super Admin" : "Admin"} Account Setup ---`);

        const name = await ask("Admin full name: ");
        const email = (await ask("Admin email: ")).toLowerCase();
        const phone = await ask("Admin phone: ");
        const password = await askPassword();

        if (name.length < 2) {
            throw new Error("Name must contain at least 2 characters.");
        }

        if (!/^\S+@\S+\.\S+$/.test(email)) {
            throw new Error("Please enter a valid email address.");
        }

        if (!phone) {
            throw new Error("Phone number is required.");
        }

        if (password.length < 8) {
            throw new Error("Password must contain at least 8 characters.");
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            if (existingUser.role === requestedRole) {
                console.log(`\nA ${requestedRole === "super_admin" ? "super admin" : "admin"} account with this email already exists.`);
            } else {
                console.log("\nThis email already belongs to another account.");
                console.log("Please use a different email. Existing accounts will not be changed.");
            }
            return;
        }

        const admin = new User({
            name,
            email,
            phone,
            password,
            role: requestedRole
        });

        await admin.save();

        console.log("\n==================================");
        console.log(`Estateo ${requestedRole === "super_admin" ? "Super Admin" : "Admin"} Created Successfully!`);
        console.log(`Name: ${admin.name}`);
        console.log(`Email: ${admin.email}`);
        console.log(`Role: ${requestedRole}`);
        console.log("==================================");
        console.log("Your password was saved securely.");
    } catch (error) {
        console.error("\nAdmin Setup Error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

createAdmin();
