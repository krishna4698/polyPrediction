import { Router } from "express";
import { createMarket, listMarkets, getMarket } from "./market.controller.js"
import { authMiddleware } from "../../utils/authMiddleware.js";

const router:Router= Router();
router.get("/", listMarkets)
router.post("/create", authMiddleware, createMarket)
router.get("/:id", getMarket)

export default router;
