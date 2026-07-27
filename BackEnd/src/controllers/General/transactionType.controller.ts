import { Op } from "sequelize";
import { TransactionType } from "../../model/General";
import {
  normalizeTransactionTypePayload,
  validateTransactionTypePayload
} from "../../validators/General/transactionType.validator";

type RequestLike = {
  params?: Record<string, string>;
  query?: Record<string, string | undefined>;
  body?: Record<string, unknown>;
  user?: {
    id?: number;
  };
};

type ResponseLike = {
  status: (statusCode: number) => ResponseLike;
  json: (payload: Record<string, unknown>) => unknown;
};

type NextLike = (error?: unknown) => void;

const listAttributes = ["TransactionType_ID", "TypeName", "UserId"];

export const listTransactionTypes = async (req: RequestLike, res: ResponseLike, next: NextLike) => {
  try {
    const search = req.query?.search?.trim();
    const where = typeof search === "string" && search.length > 0
      ? {
          TypeName: { [Op.like]: `%${search}%` }
        }
      : undefined;

    const rows = await TransactionType.findAll({
      where,
      attributes: listAttributes,
      order: [["TypeName", "ASC"]]
    });

    return res.status(200).json({
      success: true,
      data: rows
    });
  } catch (error) {
    return next(error);
  }
};

export const getTransactionTypeById = async (req: RequestLike, res: ResponseLike, next: NextLike) => {
  try {
    const row = await TransactionType.findByPk(Number(req.params?.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Transaction type not found" });
    }

    return res.status(200).json({ success: true, data: row });
  } catch (error) {
    return next(error);
  }
};

export const createTransactionType = async (req: RequestLike, res: ResponseLike, next: NextLike) => {
  try {
    const currentUserId = Number(req.user?.id);
    if (!Number.isInteger(currentUserId) || currentUserId <= 0) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const payload = normalizeTransactionTypePayload({
      ...(req.body || {}),
      UserId: currentUserId
    });
    const errors = validateTransactionTypePayload(payload);

    if (errors.length) {
      return res.status(400).json({ success: false, errors });
    }

    const row = await TransactionType.create(payload as never);
    return res.status(201).json({ success: true, data: row });
  } catch (error) {
    return next(error);
  }
};

export const updateTransactionType = async (req: RequestLike, res: ResponseLike, next: NextLike) => {
  try {
    const row = await TransactionType.findByPk(Number(req.params?.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Transaction type not found" });
    }

    const payload = normalizeTransactionTypePayload({
      ...(row.get({ plain: true }) as unknown as Record<string, unknown>),
      ...(req.body || {})
    });

    const errors = validateTransactionTypePayload(payload);
    if (errors.length) {
      return res.status(400).json({ success: false, errors });
    }

    await row.update(payload);
    return res.status(200).json({ success: true, data: row });
  } catch (error) {
    return next(error);
  }
};

export const deleteTransactionType = async (req: RequestLike, res: ResponseLike, next: NextLike) => {
  try {
    const row = await TransactionType.findByPk(Number(req.params?.id));
    if (!row) {
      return res.status(404).json({ success: false, message: "Transaction type not found" });
    }

    await row.destroy();
    return res.status(200).json({ success: true, message: "Transaction type deleted" });
  } catch (error) {
    return next(error);
  }
};
