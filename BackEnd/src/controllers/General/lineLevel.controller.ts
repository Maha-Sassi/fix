import { Request, Response } from "express";
import { Op } from "sequelize";
import { LineLevel } from "../../model/General/LineLevel";



export const listLineLevels = async(
req:Request,
res:Response
)=>{

try{


const data = await LineLevel.findAll({

    attributes:[
        "Line_ID",
        "SortLine",
        "EnglishDescription"
    ],


    where:{

        SortLine:{
            [Op.ne]:-1
        }

    },


    order:[
        ["SortLine","DESC"]
    ]

});


res.json(data);


}
catch(error){

res.status(500).json({
    message:"Error loading Line Levels"
});

}


};