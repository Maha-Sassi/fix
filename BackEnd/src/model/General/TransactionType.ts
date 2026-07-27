import { DataTypes, Model, type Optional } from "sequelize";

export interface TransactionTypeAttributes {
  TransactionType_ID: number;
  TypeName: string;
  UserId?: number | null;
}

export type TransactionTypeCreationAttributes = Optional<TransactionTypeAttributes, "TransactionType_ID">;

export class TransactionType extends Model<TransactionTypeAttributes, TransactionTypeCreationAttributes> implements TransactionTypeAttributes {
  public TransactionType_ID!: number;
  public TypeName!: string;
  public UserId!: number | null;
}

export const initTransactionTypeModel = (sequelize: any) => {
  TransactionType.init(
    {
      TransactionType_ID: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      TypeName: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      UserId: {
        type: DataTypes.INTEGER,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: "TransactionType",
      tableName: "TransactionTypes",
      schema: "dbo",
      timestamps: false
    }
  );

  return TransactionType;
};
