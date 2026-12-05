import express from "express"
import { Router } from "express"
import  {myPositions} from "../controllers/position.controller.js";
import { authMiddleware } from "../utils/authMiddleware.js";

const router:Router= Router();

router.get("/", authMiddleware,myPositions)

export default router;
