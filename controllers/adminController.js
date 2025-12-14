import { createClient, getAllClients } from "../models/clientLoginModel.js";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import oracledb from "oracledb";
import { getConnection } from "../config/db.js";


dotenv.config();


// ADMIN LOGIN CONTROLLER

export const adminLogin = async (req, res) => {
  const { email, password } = req.body;

  try {
    if (
      email === process.env.ADMIN_EMAIL &&
      password === process.env.ADMIN_PASSWORD
    ) {
      const token = jwt.sign(
        { role: "admin", email },
        process.env.JWT_SECRET,
        { expiresIn: "2h" }
      );

      return res.json({
        message: "Admin login successful",
        token,
      });
    } else {
      return res.status(401).json({ error: "Invalid admin credentials" });
    }
  } catch (err) {
    console.error("Admin login error:", err);
    res.status(500).json({ error: "Server error during admin login" });
  }
};


//  Generate a random password for clients

const generatePassword = () => {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$";
  return Array.from({ length: 8 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join("");
};


// Create new client (admin only)

export const createClientAccount = async (req, res) => {
  const connectionLabel = `[createClientAccount]`;
  try {
    const { name, email, country, code } = req.body;

    // Basic validation
    if (!name || !email || !code) {
      return res
        .status(400)
        .json({ error: "Name, email, and code are required" });
    }

    const username = `${name
      .split(" ")[0]
      .toLowerCase()}_${Math.floor(Math.random() * 1000)}`;
    const password = generatePassword();
    const hashedPassword = await bcrypt.hash(password, 10);

    //  Attempt DB insert
    try {
      await createClient(code, name, email, country, username, hashedPassword);
      console.log(`${connectionLabel} ✅ Client inserted into DB: ${code}`);
    } catch (dbErr) {
      if (dbErr.errorNum === 1) {
        return res.status(400).json({
          error: "Duplicate client code, email, or username — must be unique",
        });
      }
      console.error(`${connectionLabel} Oracle DB Error:`, dbErr);
      return res.status(500).json({ error: "Database insert failed" });
    }

    //  Configure mail transporter safely
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS,
      },
      tls: {
        rejectUnauthorized: false, // avoid self-signed cert error
      },
    });

    //  Attempt to send email
    try {
      await transporter.sendMail({
        from: `"ERP Admin" <${process.env.MAIL_USER}>`,
        to: email,
        subject: "Your Client Account",
        html: `
          <h3>Hello ${name},</h3>
          <p>Your client account has been created successfully.</p>
          <p><b>Username:</b> ${username}<br>
          <b>Password:</b> ${password}</p>
          <p>Use these credentials to log in and view your purchase orders.</p>
          <p>– ERP Team</p>
        `,
      });
      console.log(`${connectionLabel} ✅ Email sent to ${email}`);
    } catch (mailErr) {
      console.warn(
        `${connectionLabel} ⚠️ Email failed to send:`,
        mailErr.message
      );
      return res.json({
        message: "Client created successfully, but email could not be sent.",
      });
    }

    // ✅ Success
    res.json({ message: "Client created & email sent successfully" });
  } catch (err) {
    console.error("❌ Unexpected error in createClientAccount:", err);
    res.status(500).json({ error: "Server error creating client" });
  }
};
// to show all the purchase orders
export const getAllPOs = async (req, res) => {
  try {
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
       FROM PCK_PO_MASTER
       ORDER BY PCK_MASTER_ID DESC`,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    await conn.close();
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching POs:", err);
    res.status(500).json({ error: "Failed to fetch POs" });
  }
};

// to show all the PODetails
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

// Get all clients (for admin dashboard)

export const listAllClients = async (req, res) => {
  try {
    const clients = await getAllClients();
    res.json(clients);
  } catch (err) {
    console.error("Error fetching clients:", err);
    res.status(500).json({ error: "Failed to fetch clients" });
  }
};
