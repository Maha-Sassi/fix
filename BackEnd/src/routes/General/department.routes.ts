import express from "express";
import {
  createDepartment,
  deleteDepartment,
  getDepartmentById,
  listDepartments,
  updateDepartment
} from "../../controllers/General/department.controller";

const router = express.Router();

router.get("/api/departments", listDepartments);
router.get("/api/departments/:id", getDepartmentById);
router.post("/api/departments", createDepartment);
router.put("/api/departments/:id", updateDepartment);
router.delete("/api/departments/:id", deleteDepartment);

export default router;
