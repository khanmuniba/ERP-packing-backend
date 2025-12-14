import oracledb from "oracledb";
import dotenv from "dotenv";
dotenv.config();

// Always return query results as JS objects
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

oracledb.initOracleClient({
  libDir: "C:\\oraclexe\\app\\oracle\\instantclient-basic-windows.x64-19.29.0.0.0dbru\\instantclient_19_29"
});


// 🔹 Function to get a database connection
export const getConnection = async () => {
  try {
    const connection = await oracledb.getConnection({
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      connectString: process.env.DB_CONNECT_STRING,
    });
    return connection;
  } catch (err) {
    console.error("❌ DB Connection Error:", err);
    throw err;
  }
};


