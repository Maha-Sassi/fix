import express from "express";
import {
  listTimesheets,
  saveTimesheets
} from "../../controllers/HR/timesheet.controller";

const router = express.Router();

router.get("/api/timesheets", listTimesheets);
router.post("/api/timesheets", saveTimesheets);
router.post("/api/timesheets/save", saveTimesheets);

export default router;
