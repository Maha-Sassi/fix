import { DataTypes, Model, Optional } from "sequelize";


export interface LineLevelAttributes {

    Line_ID:number;

    SortLine:number;

    ArabicDescription:string;

    EnglishDescription:string;

}


export type LineLevelCreationAttributes =
Optional<
LineLevelAttributes,
"Line_ID"
>;



export class LineLevel
extends Model<
LineLevelAttributes,
LineLevelCreationAttributes
>
implements LineLevelAttributes {


    public Line_ID!:number;

    public SortLine!:number;

    public ArabicDescription!:string;

    public EnglishDescription!:string;

}



export const initLineLevelModel = (sequelize:any)=>{


    LineLevel.init(

    {

        Line_ID:{
            type:DataTypes.INTEGER,
            primaryKey:true,
            autoIncrement:true
        },


        SortLine:{
            type:DataTypes.INTEGER,
            allowNull:false
        },


        ArabicDescription:{
            type:DataTypes.STRING(200),
            allowNull:true
        },


        EnglishDescription:{
            type:DataTypes.STRING(200),
            allowNull:false
        }

    },

    {

        sequelize,

        modelName:"LineLevel",

        tableName:"LineLevel",

        schema:"dbo",

        timestamps:false

    }

    );


    return LineLevel;

};