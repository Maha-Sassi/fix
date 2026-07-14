import { Op } from "sequelize";
import { Department } from "../../model/General";
import {
  DepartmentPayload,
  normalizeDepartmentPayload,
  validateDepartmentPayload
} from "../../validators/General/department.validator";

type RequestLike = {
  params?: Record<string, string>;
  query?: Record<string, string | undefined>;
  body?: Record<string, unknown>;
};

type ResponseLike = {
  status: (statusCode: number) => ResponseLike;
  json: (payload: Record<string, unknown>) => unknown;
};

type NextLike = (error?: unknown) => void;

const listAttributes = [
  "Id",
  "DepartmentName_Arabic",
  "DepartmentName_English",
  "DepartmentType",
  "AttachedNumber",
  "DepartmentAddress",
  "DepartmentPhone",
  "DepartmentExtenstion"
];

export const listDepartments = async (req: RequestLike, res: ResponseLike, next: NextLike) => {
  try {
    const search = req.query?.search?.trim();
    const where = search
      ? {
          [Op.or]: [
            { DepartmentName_English: { [Op.like]: `%${search}%` } },
            { DepartmentName_Arabic: { [Op.like]: `%${search}%` } },
            { DepartmentType: { [Op.like]: `%${search}%` } },
            { DepartmentAddress: { [Op.like]: `%${search}%` } },
            { DepartmentPhone: { [Op.like]: `%${search}%` } },
            { DepartmentExtenstion: { [Op.like]: `%${search}%` } }
          ]
        }
      : undefined;

    const rows = await Department.findAll({
      where,
      attributes: listAttributes,
      order: [["DepartmentName_English", "ASC"]]
    });

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    return next(error);
  }
};

export const getDepartmentById = async (req: RequestLike, res: ResponseLike, next: NextLike) => {
  try {
    const row = await Department.findByPk(Number(req.params?.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }

    return res.status(200).json({ success: true, data: row });
  } catch (error) {
    return next(error);
  }
};

export const createDepartment = async (req: RequestLike, res: ResponseLike, next: NextLike) => {
  try {
    const payload = normalizeDepartmentPayload({ ...(req.body || {}) } as DepartmentPayload);
    const errors = validateDepartmentPayload(payload);

    if (errors.length) {
      return res.status(400).json({ success: false, errors });
    }

    const row = await Department.create(payload as never);
    return res.status(201).json({ success: true, data: row });
  } catch (error) {
    return next(error);
  }
};

export const updateDepartment = async (req: RequestLike, res: ResponseLike, next: NextLike) => {
  try {
    const row = await Department.findByPk(Number(req.params?.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }

    const payload = normalizeDepartmentPayload({
      ...row.get({ plain: true }),
      ...(req.body || {})
    } as DepartmentPayload);

    const errors = validateDepartmentPayload(payload);
    if (errors.length) {
      return res.status(400).json({ success: false, errors });
    }

    await row.update(payload);
    return res.status(200).json({ success: true, data: row });
  } catch (error) {
    return next(error);
  }
};

export const deleteDepartment = async (req: RequestLike, res: ResponseLike, next: NextLike) => {
  try {
    const row = await Department.findByPk(Number(req.params?.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }

    await row.destroy();
    return res.status(200).json({ success: true, message: "Department deleted" });
  } catch (error) {
    return next(error);
  }
};
