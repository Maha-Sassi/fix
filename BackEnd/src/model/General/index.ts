const { sequelize } = require("../../config/database");

import { initDepartmentModel, Department } from "./Department";
import { initLocationModel, Location } from "./Location";

initLocationModel(sequelize);
initDepartmentModel(sequelize);

export { sequelize, Department, Location };
