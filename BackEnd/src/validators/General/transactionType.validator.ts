export type TransactionTypePayload = {
  TypeName?: string;
  UserId?: number | null;
};

export const normalizeTransactionTypePayload = (payload: TransactionTypePayload) => ({
  TypeName: typeof payload?.TypeName === "string" ? payload.TypeName.trim() : "",
  UserId: payload?.UserId == null ? null : Number(payload.UserId)
});

export const validateTransactionTypePayload = (payload: TransactionTypePayload) => {
  const errors: string[] = [];

  if (!String(payload.TypeName || "").trim()) {
    errors.push("TypeName is required");
  }

  return errors;
};
