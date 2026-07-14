import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField
} from "@mui/material";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { departmentsApi } from "../../api/departments.api";

const schema = z.object({
  departmentNameArabic: z.string().trim().min(1, "Arabic name is required"),
  departmentNameEnglish: z.string().trim().min(1, "English name is required"),
  departmentType: z.enum([
    "Coordinator",
    "Manager",
    "Member",
    "Division",
    "Top management",
    "Section",
    "Unit"
  ], {
    error: "Department type is required"
  }),
  attachedNumber: z.string().optional(),
  departmentAddress: z.string().optional(),
  departmentPhone: z.string().optional(),
  departmentExtenstion: z.string().optional()
});

type DepartmentFormValues = z.infer<typeof schema>;

export interface DepartmentEditTarget {
  id: number;
  departmentNameArabic: string;
  departmentNameEnglish: string;
  departmentType: "Coordinator" | "Manager" | "Member" | "Division" | "Top management" | "Section" | "Unit";
  attachedNumber: string;
  departmentAddress: string;
  departmentPhone: string;
  departmentExtenstion: string;
}

interface DepartmentEditDialogProps {
  open: boolean;
  mode: "create" | "edit";
  department: DepartmentEditTarget | null;
  onClose: () => void;
  onSaved: () => void;
}

const emptyValues: DepartmentFormValues = {
  departmentNameArabic: "",
  departmentNameEnglish: "",
  departmentType: "Manager",
  attachedNumber: "",
  departmentAddress: "",
  departmentPhone: "",
  departmentExtenstion: ""
};

export const DepartmentEditDialog = ({
  open,
  mode,
  department,
  onClose,
  onSaved
}: DepartmentEditDialogProps) => {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<DepartmentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues
  });

  useEffect(() => {
    if (!open) {
      return;
    }

    reset(
      mode === "edit" && department
        ? {
            departmentNameArabic: department.departmentNameArabic,
            departmentNameEnglish: department.departmentNameEnglish,
          departmentType: department.departmentType || "Manager",
            attachedNumber: department.attachedNumber,
            departmentAddress: department.departmentAddress,
            departmentPhone: department.departmentPhone,
            departmentExtenstion: department.departmentExtenstion
          }
        : emptyValues
    );
    setSubmitError(null);
  }, [department, mode, open, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    setSubmitError(null);

    const attachedNumber =
      values.attachedNumber?.trim() === "" ? null : Number(values.attachedNumber);

    const payload = {
      DepartmentName_Arabic: values.departmentNameArabic,
      DepartmentName_English: values.departmentNameEnglish,
      DepartmentType: values.departmentType,
      AttachedNumber: Number.isNaN(attachedNumber) ? null : attachedNumber,
      DepartmentAddress: values.departmentAddress?.trim() ?? "",
      DepartmentPhone: values.departmentPhone?.trim() ?? "",
      DepartmentExtenstion: values.departmentExtenstion?.trim() ?? ""
    };

    try {
      const response =
        mode === "create"
          ? await departmentsApi.create(payload)
          : await departmentsApi.update(String(department?.id), payload);

      const result = response.data as { success?: boolean; message?: string; errors?: string[] };

      if (!result.success) {
        setSubmitError(
          result.errors?.join(", ") ||
            result.message ||
            `Failed to ${mode === "create" ? "create" : "update"} department`
        );
        return;
      }

      onSaved();
      onClose();
    } catch {
      setSubmitError(`Failed to ${mode === "create" ? "create" : "update"} department`);
    } finally {
      setSaving(false);
    }
  });

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{mode === "create" ? "New Department" : "Edit Department"}</DialogTitle>
      <DialogContent>
        <Stack component="form" spacing={2} mt={1} onSubmit={onSubmit}>
          {submitError ? <Alert severity="error">{submitError}</Alert> : null}
          <TextField
            label="Department Name (EN)"
            size="small"
            {...register("departmentNameEnglish")}
            error={Boolean(errors.departmentNameEnglish)}
            helperText={errors.departmentNameEnglish?.message}
          />
          <TextField
            label="Department Name (AR)"
            size="small"
            {...register("departmentNameArabic")}
            error={Boolean(errors.departmentNameArabic)}
            helperText={errors.departmentNameArabic?.message}
          />
          <TextField
            label="Department Type"
            size="small"
            select
            SelectProps={{ native: true }}
            {...register("departmentType")}
            error={Boolean(errors.departmentType)}
            helperText={errors.departmentType?.message}
          >
            <option value="Manager">Manager</option>
            <option value="Member">Member</option>
            <option value="Top management">Top management</option>
            <option value="Division">Division</option>
            <option value="Coordinator">Coordinator</option>
            <option value="Section">Section</option>
            <option value="Unit">Unit</option>
          </TextField>
          <TextField
            label="Attached Number"
            size="small"
            type="number"
            {...register("attachedNumber")}
            error={Boolean(errors.attachedNumber)}
            helperText={errors.attachedNumber?.message}
          />
          <TextField
            label="Address"
            size="small"
            {...register("departmentAddress")}
            error={Boolean(errors.departmentAddress)}
            helperText={errors.departmentAddress?.message}
          />
          <TextField
            label="Phone"
            size="small"
            {...register("departmentPhone")}
            error={Boolean(errors.departmentPhone)}
            helperText={errors.departmentPhone?.message}
          />
          <TextField
            label="Extension"
            size="small"
            {...register("departmentExtenstion")}
            error={Boolean(errors.departmentExtenstion)}
            helperText={errors.departmentExtenstion?.message}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={onSubmit} disabled={saving}>
          {saving ? "Saving..." : mode === "create" ? "Create" : "Save"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
