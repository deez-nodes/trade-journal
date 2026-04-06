import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tradesRouter from "./trades";
import statsRouter from "./stats";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tradesRouter);
router.use(statsRouter);

export default router;
