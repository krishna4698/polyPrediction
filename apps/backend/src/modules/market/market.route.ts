import { Router } from "express";
import { createMarket, listMarkets, getMarket } from "./market.controller.js"
import { authMiddleware } from "../../utils/authMiddleware.js";
import { adminMiddleware } from "../../utils/adminMiddleware.js";

const router:Router= Router();
router.get("/", listMarkets)
router.post("/create", authMiddleware, adminMiddleware, createMarket)
router.get("/:id", getMarket)

export default router;
