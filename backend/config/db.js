
const mongoose = require("mongoose");
const dns = require("dns");

dns.setServers(["1.1.1.1", "8.8.8.8"]);

const connectDB = async () => {
    // Reuse existing MongoDB connection
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    try {
        const connection = await mongoose.connect(
            process.env.MONGO_URI,
            {
                serverSelectionTimeoutMS: 15000
            }
        );

        console.log("----------------------------------");
        console.log("Estateo MongoDB Connected!");
        console.log(`Host: ${connection.connection.host}`);
        console.log(`Database Name: ${connection.connection.name}`);
        console.log("----------------------------------");

        return connection.connection;

    } catch (error) {
        console.error("MongoDB Connection Failed:", error.message);
        throw error;
    }
};

module.exports = connectDB;
