import { Router } from "express";
import { getLiveBtc } from "./btc.controller.js";

const router: Router = Router();
router.get("/live", getLiveBtc);

export default router;
