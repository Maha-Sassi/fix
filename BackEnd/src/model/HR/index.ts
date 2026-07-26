const { sequelize } = require("../../config/database");

import { initEmployeeModel, Employee } from "./Employee";
import { initHolidayModel, Holiday } from "./Holiday";
import { initTimeSheetModel, TimeSheet } from "./TimeSheet";
import { initTimeSheetCodeModel, TimeSheetCode } from "./TimeSheetCode";
import { initVacationModel, Vacation } from "./Vacation";

initTimeSheetCodeModel(sequelize);
initHolidayModel(sequelize);
initEmployeeModel(sequelize);
initVacationModel(sequelize);
initTimeSheetModel(sequelize);

TimeSheet.belongsTo(Employee, {
  foreignKey: "ID_Employee",
  targetKey: "ID_Employee",
  as: "Employee",
  constraints: false
});

Vacation.belongsTo(TimeSheetCode, {
  foreignKey: "Id_CodeTimeSheet",
  targetKey: "ID",
  as: "TimeSheetCode",
  constraints: false
});

export {
  sequelize,
  Employee,
  Holiday,
  TimeSheet,
  TimeSheetCode,
  Vacation
};
