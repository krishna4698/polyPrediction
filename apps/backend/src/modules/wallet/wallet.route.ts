import { Router } from "express";
import { authMiddleware } from "../../utils/authMiddleware.js";
import { faucet, getDepositAddress, getDeposits, getWalletBalance } from "./wallet.controller.js";

const router = Router();
router.use(authMiddleware);
router.get("/deposit-address", getDepositAddress);
router.get("/balance", getWalletBalance);
router.get("/deposits", getDeposits);
router.post("/faucet", faucet);

export default router;
