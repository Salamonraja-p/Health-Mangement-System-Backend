import { Router } from "express";
import healthRouter from "./health.routes.js";
import authRouter from "./auth.routes.js";
import aiRoutes from "./ai.routes.js";


const router = Router();

router.use("/health", healthRouter);
router.use("/auth", authRouter);
router.use("/ai", aiRoutes);
export default router;
