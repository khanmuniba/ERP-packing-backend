import { getConnection } from "../config/db.js";


//  Add a new client
export const createClient = async (code, name, email, country, username, hashedPassword) => {
  const conn = await getConnection();
  await conn.execute(
    `INSERT INTO ERP.CLIENT_LOGIN 
      (CLIENT_CODE, CLIENT_NAME, CLIENT_EMAIL, CLIENT_COUNTRY, CLIENT_USERNAME, CLIENT_PASSWORD)
     VALUES (:1, :2, :3, :4, :5, :6)`,
    [code, name, email, country, username, hashedPassword],
    { autoCommit: true }
  );
  await conn.close();
};

//  Get all clients
export const getAllClients = async () => {
  const conn = await getConnection();
  const result = await conn.execute(
    `SELECT CLIENT_ID, CLIENT_CODE, CLIENT_NAME, CLIENT_EMAIL, CLIENT_COUNTRY, CLIENT_USERNAME, CREATED_AT
     FROM ERP.CLIENT_LOGIN
     ORDER BY CLIENT_ID DESC`
  );
  await conn.close();
  return result.rows;
};
