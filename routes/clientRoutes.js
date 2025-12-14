
import express from "express";
import {
  clientLogin,
  
  getClientPOByNumber,
  
  getClientPOs,
  
  
} from "../controllers/clientController.js";


// import { verifyToken } from "../middleware/authMiddleware.js";
import { authClient } from "../middleware/authClient.js";

const router = express.Router();

router.post("/login", clientLogin);


router.get("/orders", authClient, getClientPOs);

router.get("/po/:poNo", getClientPOByNumber);



export default router;
