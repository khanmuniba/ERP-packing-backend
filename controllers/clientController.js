import oracledb from "oracledb";
import { getConnection } from "../config/db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";


   // CLIENT LOGIN

export const clientLogin = async (req, res) => {
  try {
    console.log("REQ.BODY:", req.body);

    // 👇 SAFEST way to avoid undefined.trim() crash
    const body = req.body || {};
    let username = typeof body.username === "string" ? body.username.trim() : "";
    let password = typeof body.password === "string" ? body.password.trim() : "";

    console.log("📩 Received username:", username);

    if (!username || !password) {
      console.log("❌ Missing username or password");
      return res.status(400).json({ error: "Username and password are required" });
    }

    const conn = await getConnection();

    const result = await conn.execute(
      `SELECT CLIENT_ID, TRIM(CLIENT_USERNAME) AS CLIENT_USERNAME, CLIENT_PASSWORD
       FROM CLIENT_LOGIN
       WHERE TRIM(CLIENT_USERNAME) = :username`,
      [username],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    await conn.close();

    console.log("🔍 DB Rows Returned:", result.rows);

    if (result.rows.length === 0) {
      console.log("❌ User not found");
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const client = result.rows[0];
    const storedHash = client.CLIENT_PASSWORD ? client.CLIENT_PASSWORD.trim() : null;

    if (!storedHash) {
      console.log("❌ Password missing in DB");
      return res.status(401).json({ error: "Invalid credentials" });
    }

    console.log("🔑 Stored hash:", storedHash);

    const isMatch = await bcrypt.compare(password, storedHash);
    console.log("🔐 bcrypt.compare:", isMatch);

    if (!isMatch) {
      console.log("❌ Password mismatch");
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign(
      { clientId: client.CLIENT_ID, username: client.CLIENT_USERNAME },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    return res.json({
      token,
      clientName: client.CLIENT_USERNAME,
      clientId: client.CLIENT_ID,
    });

  } catch (err) {
    console.error("🔥 Login error:", err);
    return res.status(500).json({ error: "Login failed" });
  }
};
// GET ALL POs FOR A LOGGED-IN CLIENT

export const getClientPOs = async (req, res) => {
  try {
    // get client ID from JWT payload
    const clientId = req.user.clientId;  

    console.log("Client ID from token:", clientId);

    const conn = await getConnection();
    const result = await conn.execute(
      `SELECT 
          PCK_MASTER_ID,
          PCK_MASTER_PO,
          PCK_INV_NO,
          PCK_INV_DATE,
          PCK_DESC,
          PCK_SHIPING_ADDRESS,
          PCK_SHIP_TO
       FROM ERP.PCK_PO_MASTER
       WHERE CLIENT_ID = :clientId
       ORDER BY PCK_MASTER_ID DESC`,
      [clientId],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    await conn.close();
    res.json(result.rows);

  } catch (err) {
    console.error("Error fetching client POs:", err);
    res.status(500).json({ error: "Failed to fetch client POs" });
  }
};


export const getClientPOByNumber = async (req, res) => {
  const { poNo } = req.params;

  try {
    const conn = await getConnection();

    /** 1️⃣ Fetch all box data */
    const result = await conn.execute(
      `
      SELECT 
        DSG_CLR_ID,
        P_DESIGN,
        BOX_BCODE,
        CTN AS CARTON_NUMBER,
        CTN_CODE,
        P_SIZE
      FROM ERP.VW_BCODE_DATA
      WHERE PO_NO = :poNo
      ORDER BY DSG_CLR_ID, CARTON_NUMBER, CTN_CODE
      `,
      { poNo },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    const rows = result.rows;

    /** 2️⃣ Detect size (unique) */
    const sizeSet = new Set();
    rows.forEach(r => {
      if (r.P_SIZE) sizeSet.add(r.P_SIZE.trim());
    });

    const finalSize = [...sizeSet].join(", "); // Example: "1 Plaza, 2 Plaza"

    /** 3️⃣ Group by design */
    const grouped = {};

    rows.forEach(r => {
      if (!grouped[r.DSG_CLR_ID]) {
        grouped[r.DSG_CLR_ID] = {
          designId: r.DSG_CLR_ID,
          designName: r.P_DESIGN,
          boxes: []
        };
      }

      grouped[r.DSG_CLR_ID].boxes.push({
        box: r.BOX_BCODE,
        cartonNumber: r.CARTON_NUMBER,
        cartonCode: r.CTN_CODE
      });
    });

    /** 4️⃣ Convert into cleaned UI format */
    const formattedDesigns = Object.values(grouped).map(d => ({
      designId: d.designId,
      designName: d.designName,
      colorCode: "#ccc", // temp color (your frontend replaces with pastel)
      boxes: d.boxes.map(b => {
        let cartonNum;

        if (b.cartonCode && b.cartonNumber)
          cartonNum = `${b.cartonCode}${b.cartonNumber}`;
        else if (b.cartonCode)
          cartonNum = b.cartonCode;
        else if (b.cartonNumber)
          cartonNum = `${b.cartonNumber}`;
        else
          cartonNum = "INSERT";

        return {
          cartonNum,
          boxBarcode: b.box
        };
      })
    }));

    /** 5️⃣ Response */
    return res.json({
      poNo,
      size: finalSize,     // <-- NOW SIZE IS INCLUDED
      designs: formattedDesigns
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "DB error", details: err.message });
  }
};

































