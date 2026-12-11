import { Router } from "express";
import { authMiddleware } from "../../utils/authMiddleware.js";
import { createBtcOrder, getLiveBtc } from "./btc.controller.js";

const router: Router = Router();
router.get("/live", getLiveBtc);
router.post("/order", authMiddleware, createBtcOrder);

export default router;
