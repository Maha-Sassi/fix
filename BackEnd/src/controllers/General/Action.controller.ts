import { Op } from "sequelize";
import { Action } from "../../model/General";


type RequestLike = {
  params?: Record<string, string>;
  query?: Record<string, string | undefined>;
  body?: Record<string, unknown>;
  user?: {
    id?: number;
  };
};

type ResponseLike = {
  status: (statusCode: number) => ResponseLike;
  json: (payload: Record<string, unknown>) => unknown;
};

type NextLike = (error?: unknown) => void;



export const listActions = async (

req: RequestLike,

res: ResponseLike,

next: NextLike

) => {

try {

const { transactionTypeId, search } = req.query || {};

 

const where: any = {};

 

if (transactionTypeId) {

where.TransactionType_ID = Number(transactionTypeId);

}



if (search) {

where.ActionName = {

[Op.like]: `%${search}%`

};

}

const rows = await Action.findAll({

where

});

 

return res.status(200).json({

success: true,

data: rows

});

 

} catch (error) {

return next(error);

}

};




export const getActionById = async (
  req: RequestLike,
  res: ResponseLike,
  next: NextLike
) => {

  try {

    const row = await Action.findByPk(
      Number(req.params?.id)
    );


    if (!row) {
      return res.status(404).json({
        success:false,
        message:"Action not found"
      });
    }


    return res.status(200).json({
      success:true,
      data:row
    });


  } catch(error) {
    return next(error);
  }

};




export const createAction = async (
  req: RequestLike,
  res: ResponseLike,
  next: NextLike
) => {

  try {

    const userId = Number(req.user?.id);


    const row = await Action.create({
      ...req.body,
      UserId:userId
    } as never);


    return res.status(201).json({
      success:true,
      data:row
    });


  } catch(error) {
    return next(error);
  }

};




export const updateAction = async (
  req: RequestLike,
  res: ResponseLike,
  next: NextLike
) => {

  try {

    const row = await Action.findByPk(
      Number(req.params?.id)
    );


    if (!row) {
      return res.status(404).json({
        success:false,
        message:"Action not found"
      });
    }


    const payload = {
      ...(req.body || {})
    };


    await row.update(payload as any);


    return res.status(200).json({
      success:true,
      data:row
    });


  } catch(error) {
    return next(error);
  }

};




export const deleteAction = async (
  req: RequestLike,
  res: ResponseLike,
  next: NextLike
) => {

  try {

    const row = await Action.findByPk(
      Number(req.params?.id)
    );


    if (!row) {
      return res.status(404).json({
        success:false,
        message:"Action not found"
      });
    }


    await row.destroy();


    return res.status(200).json({
      success:true,
      message:"Action deleted"
    });


  } catch(error) {
    return next(error);
  }

};