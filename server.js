import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

import adminRoutes from "./routes/adminRoutes.js";
import clientRoutes from "./routes/clientRoutes.js";



const app = express();

app.use(cors({ origin: "*" })); 
app.use(express.json());

app.use("/api/admin", adminRoutes);

app.use("/api/client", clientRoutes);


app.get("/", (req, res) => {
  res.send("🚀 Packing Dashboard Backend is Running!");
});
app.get("/test", (req, res) => res.send("OK"));


const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
