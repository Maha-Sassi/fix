import express from "express";
import {
  createAction,
  deleteAction,
  getActionById,
  listActions,
  updateAction
} from "../../controllers/General/Action.controller";
import { authenticate } from "../../middleware/authenticate";

const router = express.Router();

router.get("/actions", listActions);
router.get("/actions/:id", getActionById);
router.post("/actions", authenticate, createAction);
router.put("/actions/:id", authenticate, updateAction);
router.delete("/actions/:id", authenticate, deleteAction);

export default router;
