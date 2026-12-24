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

async function promoteToSuperAdmin() {
    try {
        await connectDB();

        console.log("\n--- Promote Existing Account to Super Admin ---");

        const email = (await ask("Account email: ")).toLowerCase();
        if (!email) {
            throw new Error("Email is required.");
        }

        const user = await User.findOne({ email });
        if (!user) {
            console.log("\nNo account found with this email.");
            return;
        }

        console.log(`\nFound account:`);
        console.log(`Name: ${user.name}`);
        console.log(`Email: ${user.email}`);
        console.log(`Current role: ${user.role}`);
        console.log(`Status: ${user.accountStatus}`);

        if (user.role === "super_admin") {
            console.log("\nThis account is already a super admin.");
            return;
        }

        const confirm = await ask("\nPromote this account to super_admin? Type YES to confirm: ");
        if (confirm !== "YES") {
            console.log("Promotion cancelled.");
            return;
        }

        user.role = "super_admin";
        if (user.accountStatus !== "active") {
            user.accountStatus = "active";
        }
        await user.save();

        console.log("\n==================================");
        console.log("Account promoted to Super Admin.");
        console.log(`Name: ${user.name}`);
        console.log(`Email: ${user.email}`);
        console.log("Role: super_admin");
        console.log("==================================");
    } catch (error) {
        console.error("\nPromotion Error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

promoteToSuperAdmin();
