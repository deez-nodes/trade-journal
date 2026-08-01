import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tradesRouter from "./trades";
import strategiesRouter from "./strategies";
import statsRouter from "./stats";
import agentRouter from "./agent";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tradesRouter);
router.use(strategiesRouter);
router.use(statsRouter);
router.use(agentRouter);

export default router;
