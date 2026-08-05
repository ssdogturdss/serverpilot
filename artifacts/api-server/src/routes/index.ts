import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth/index.js";
import proxyRouter from "./proxy/index.js";
import auditRouter from "./audit/index.js";
import openrouterRouter from "./openrouter/index.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(proxyRouter);
router.use(auditRouter);
router.use(openrouterRouter);

export default router;
