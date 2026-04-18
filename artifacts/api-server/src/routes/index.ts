import { Router, type IRouter } from "express";
import healthRouter from "./health";
import botRouter from "./bot/index.js";
import tasksRouter from "./tasks/index.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/bot", botRouter);
router.use("/tasks", tasksRouter);

export default router;
