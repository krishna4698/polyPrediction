import { Router } from "express";
import { authMiddleware } from "../../utils/authMiddleware.js";
import { adminMiddleware } from "../../utils/adminMiddleware.js";
import { createBtcOrder, getAdminLiveBtc, getLiveBtc } from "./btc.controller.js";

const router: Router = Router();
router.get("/live", getLiveBtc);
router.get("/admin/live", authMiddleware, adminMiddleware, getAdminLiveBtc);
router.post("/order", authMiddleware, createBtcOrder);

export default router;
