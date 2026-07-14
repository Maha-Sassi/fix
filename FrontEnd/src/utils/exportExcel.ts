export interface ExportColumn<T> {
  header: string;
  value: (row: T) => string | number;
}

const escapeCell = (value: string | number): string => `"${String(value).replace(/"/g, '""')}"`;

export const exportToExcel = <T>(
  filename: string,
  columns: ExportColumn<T>[],
  rows: T[]
): void => {
  const headerLine = columns.map((column) => escapeCell(column.header)).join(",");
  const dataLines = rows.map((row) =>
    columns.map((column) => escapeCell(column.value(row))).join(",")
  );
  const content = `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
  const blob = new Blob([content], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".xls") || filename.endsWith(".xlsx") ? filename : `${filename}.xls`;
  link.click();
  URL.revokeObjectURL(url);
};
