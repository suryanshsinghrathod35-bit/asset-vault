import { Router, type IRouter } from "express";
import healthRouter from "./health";
import estimateRouter from "./estimate";

const router: IRouter = Router();

router.use(healthRouter);
router.use(estimateRouter);

export default router;
