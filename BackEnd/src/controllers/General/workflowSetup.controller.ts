import { WorkflowSetup } from "../../model/General";


type RequestLike = {
  params?: Record<string, string>;
  body?: Record<string, any>;
  user?: {
    id?: number;
  };
};


type ResponseLike = {
  status: (statusCode:number) => ResponseLike;
  json: (payload:any) => unknown;
};


type NextLike = (error?:unknown) => void;



// =====================================
// List Workflow Setup
// =====================================

export const listWorkflowSetup = async (
  req: RequestLike,
  res: ResponseLike,
  next: NextLike
) => {

  try {

    const rows = await WorkflowSetup.findAll({

      order: [
        ["WorkflowSetup_ID", "DESC"]
      ]

    });


    return res.status(200).json({

      success: true,
      data: rows

    });


  } catch(error) {

    return next(error);

  }

};




// =====================================
// Get Workflow Setup By ID
// =====================================

export const getWorkflowSetupById = async (
  req: RequestLike,
  res: ResponseLike,
  next: NextLike
) => {

  try {


    const row = await WorkflowSetup.findByPk(
      Number(req.params?.id)
    );



    if(!row){

      return res.status(404).json({

        success:false,
        message:"Workflow setup not found"

      });

    }



    return res.status(200).json({

      success:true,
      data:row

    });



  } catch(error){

    return next(error);

  }

};






// =====================================
// Create Workflow Setup
// =====================================

export const createWorkflowSetup = async (
  req: RequestLike,
  res: ResponseLike,
  next: NextLike
) => {


try {


const body = req.body || {};



console.log(
  "CREATE WORKFLOW BODY:",
  body
);



const {

 TransactionType_ID,
 StepNo,
 MinValue,
 MaxValue,
 Comments

} = body;




if(
 !TransactionType_ID ||
 StepNo === undefined ||
 StepNo === null ||
 StepNo === ""
){

 return res.status(400).json({

   success:false,
   message:
   "TransactionType_ID and StepNo are required"

 });

}





// مثال:
// line0,line1,line3
// النتيجة:
// [0,1,3]

const lines = String(StepNo)

.split(",")

.map((x:string)=>

 Number(
   x.replace("line","").trim()
 )

)

.filter((x:number)=>

 !isNaN(x)

);




console.log(
 "LINES:",
 lines
);




const rows:any[] = [];




for(const line of lines){



 const row = await WorkflowSetup.create({



   TransactionType_ID:



   Number(TransactionType_ID),



   StepNo:



   line,



   MinValue:



   MinValue !== undefined &&
   MinValue !== null &&
   MinValue !== ""

   ?

   Number(MinValue)

   :

   null,




   MaxValue:



   MaxValue !== undefined &&
   MaxValue !== null &&
   MaxValue !== ""

   ?

   Number(MaxValue)

   :

   null,




  Comments: Comments || null,

CreatedBy: req.user?.id || 11



 } as any);




 rows.push(row);


}




return res.status(201).json({

 success:true,

 data:rows

});




}catch(error:any){


console.log(
 "CREATE WORKFLOW ERROR:",
 error
);



return res.status(500).json({

 success:false,

 message:error.message

});


}


};








// =====================================
// Update Workflow Setup
// =====================================

export const updateWorkflowSetup = async (
  req: RequestLike,
  res: ResponseLike,
  next: NextLike
) => {


try {


const body = req.body || {};



const id = Number(
 req.params?.id
);




const row = await WorkflowSetup.findByPk(id);




if(!row){


 return res.status(404).json({

   success:false,
   message:"Workflow setup not found"

 });


}





await row.update({



 TransactionType_ID:



 Number(body.TransactionType_ID),





 StepNo:



 Number(

   String(body.StepNo)

   .replace("line","")

 ),






 MinValue:



 body.MinValue !== undefined &&

 body.MinValue !== null &&

 body.MinValue !== ""

 ?

 Number(body.MinValue)

 :

 null,








 MaxValue:



 body.MaxValue !== undefined &&

 body.MaxValue !== null &&

 body.MaxValue !== ""

 ?

 Number(body.MaxValue)

 :

 null,








 Comments:



 body.Comments || null,






ModifiedDate: new Date(),

ModifiedBy: req.user?.id || 11




} as any);






return res.status(200).json({

 success:true,

 data:row

});




}catch(error:any){



console.log(
 "UPDATE WORKFLOW ERROR:",
 error
);



return res.status(500).json({

 success:false,

 message:error.message

});


}


};







// =====================================
// Delete Workflow Setup
// =====================================

export const deleteWorkflowSetup = async (
  req: RequestLike,
  res: ResponseLike,
  next: NextLike
) => {


try {



const id = Number(
 req.params?.id
);




const row = await WorkflowSetup.findByPk(id);




if(!row){


 return res.status(404).json({

   success:false,
   message:"Workflow setup not found"

 });


}





await row.destroy();





return res.status(200).json({

 success:true,

 message:"Workflow setup deleted"

});





}catch(error:any){



return res.status(500).json({

 success:false,

 message:error.message

});


}


};