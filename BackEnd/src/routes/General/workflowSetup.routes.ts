import express from "express";
import { authenticate } from "../../middleware/authenticate";

import {
  createWorkflowSetup,
  deleteWorkflowSetup,
  getWorkflowSetupById,
  listWorkflowSetup,
  updateWorkflowSetup
} from "../../controllers/General/workflowSetup.controller";


const router = express.Router();


// List
router.get(
  "/workflow-setup",
  listWorkflowSetup
);


// Get By ID
router.get(
  "/workflow-setup/:id",
  getWorkflowSetupById
);


// Create
router.post(
  "/workflow-setup",
  authenticate,
  createWorkflowSetup
);


// Update
router.put(
  "/workflow-setup/:id",
  authenticate,
  updateWorkflowSetup
);


// Delete
router.delete(
  "/workflow-setup/:id",
  authenticate,
  deleteWorkflowSetup
);


export default router;