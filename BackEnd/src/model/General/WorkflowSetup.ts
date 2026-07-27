import { DataTypes, Model, type Optional } from "sequelize";


export interface WorkflowSetupAttributes {

  WorkflowSetup_ID: number;

  TransactionType_ID: number;

  StepNo: number; // FK -> LineLevel.Line_ID

  MinValue?: number | null;

  MaxValue?: number | null;

  Comments?: string | null;

  CreatedDate?: Date | null;

  CreatedBy?: number | null;

  ModifiedDate?: Date | null;

  ModifiedBy?: number | null;

}



export type WorkflowSetupCreationAttributes =
  Optional<
    WorkflowSetupAttributes,
    "WorkflowSetup_ID"
  >;



export class WorkflowSetup
extends Model<
  WorkflowSetupAttributes,
  WorkflowSetupCreationAttributes
>
implements WorkflowSetupAttributes {


  public WorkflowSetup_ID!: number;

  public TransactionType_ID!: number;

  public StepNo!: number;

  public MinValue!: number | null;

  public MaxValue!: number | null;

  public Comments!: string | null;

  public CreatedDate!: Date | null;

  public CreatedBy!: number | null;

  public ModifiedDate!: Date | null;

  public ModifiedBy!: number | null;

}



export const initWorkflowSetupModel = (sequelize:any) => {


  WorkflowSetup.init(

    {


      WorkflowSetup_ID: {

        type: DataTypes.INTEGER,

        primaryKey:true,

        autoIncrement:true

      },


      TransactionType_ID: {

        type: DataTypes.INTEGER,

        allowNull:false

      },


      // FK -> LineLevel.Line_ID
      StepNo: {

        type: DataTypes.INTEGER,

        allowNull:false

      },


      MinValue: {

        type: DataTypes.INTEGER,

        allowNull:true

      },


      MaxValue: {

        type: DataTypes.INTEGER,

        allowNull:true

      },


      Comments: {

        type: DataTypes.STRING(500),

        allowNull:true

      },


    CreatedDate: {
    type: DataTypes.DATE,
    allowNull: true
},


      CreatedBy: {

        type: DataTypes.INTEGER,

        allowNull:true

      },


      ModifiedDate: {

        type: DataTypes.DATE,

        allowNull:true

      },


      ModifiedBy: {

        type: DataTypes.INTEGER,

        allowNull:true

      }


    },

    {

      sequelize,

      modelName:"WorkflowSetup",

      tableName:"WorkflowSetup",

      schema:"dbo",

      timestamps:false

    }

  );


  return WorkflowSetup;

};