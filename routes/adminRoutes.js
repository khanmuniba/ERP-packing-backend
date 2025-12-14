import express from "express";
import {
  adminLogin,
  createClientAccount,
  getAllPOs,
  getClientPOByNumber,
  listAllClients,
} from "../controllers/adminController.js";
import { verifyAdminToken } from "../middleware/adminAuthMiddleware.js"; 

const router = express.Router();

//  Admin Login 
router.post("/login", adminLogin);
 router.get("/all-pos", getAllPOs);

//  Create a new client
router.post("/create-client", verifyAdminToken, createClientAccount);

// Get all clients (protected)
router.get("/clients", verifyAdminToken, listAllClients);

//PO Details 
router.get("/po/:poNo", getClientPOByNumber);


export default router; 
