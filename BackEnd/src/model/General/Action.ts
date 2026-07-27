import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  Optional,
  Sequelize
} from "sequelize";

export interface ActionAttributes {
  Action_ID: number;
  TransactionType_ID: number;
  ActionName: string;
  UserId?: number | null;
  CreatedDate?: Date | null;
  ModifiedDate?: Date | null;
}

export type ActionCreationAttributes = Optional<
  ActionAttributes,
  "Action_ID" | "UserId" | "CreatedDate" | "ModifiedDate"
>;

export class Action
  extends Model<InferAttributes<Action>, InferCreationAttributes<Action>>
  implements ActionAttributes
{
  declare Action_ID: CreationOptional<number>;
  declare TransactionType_ID: number;
  declare ActionName: string;
  declare UserId: CreationOptional<number | null>;
  declare CreatedDate: CreationOptional<Date | null>;
  declare ModifiedDate: CreationOptional<Date | null>;
}

export const initActionModel = (sequelize: Sequelize): typeof Action => {
  Action.init(
    {
      Action_ID: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true
      },
      TransactionType_ID: {
        type: DataTypes.INTEGER,
        allowNull: false
      },
      ActionName: {
        type: DataTypes.STRING(200),
        allowNull: false
      },
      UserId: {
        type: DataTypes.INTEGER,
        allowNull: true
      },
      CreatedDate: {
        type: DataTypes.DATE,
        allowNull: true
      },
      ModifiedDate: {
        type: DataTypes.DATE,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: "Action",
      tableName: "Action",
      schema: "dbo",
      timestamps: false,
      freezeTableName: true
    }
  );

  return Action;
};