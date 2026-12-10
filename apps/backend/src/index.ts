import express from "express"
import cors from "cors"
import cookieParser from "cookie-parser"
import {prisma} from "db"
import orderRoute from "./modules/order/order.route.js"
import marketRoute from "./modules/market/market.route.js"
import authRoute from "./modules/auth/auth.routes.js"
import myPositions  from  "./modules/position/position.route.js"
import { authMiddleware } from "./utils/authMiddleware.js"
import { attachWebsocket } from "./ws.js"
import walletRoute from "./modules/wallet/wallet.route.js"
import btcRoute from "./modules/btc/btc.route.js"
import { startBtcFeed } from "./modules/btc/btc.feed.js"
const app = express();

// credentials:true + a specific origin are REQUIRED for the httpOnly auth
// cookie to be sent from the browser (a wildcard "*" origin can't carry cookies).
app.use(cors({ origin: "http://localhost:5173", credentials: true }));

app.use(express.json());
app.use(cookieParser());
app.use("/", authRoute)
app.use("/order", orderRoute )
app.use("/market", marketRoute )
app.use("/positions", myPositions)
app.use("/wallet", walletRoute)
app.use("/btc", btcRoute)
app.get("/health", (req, res)=>{
    return res.send("running")
})

const server = app.listen(3000)
attachWebsocket(server)
startBtcFeed()
console.log("server is running on port 3000");

