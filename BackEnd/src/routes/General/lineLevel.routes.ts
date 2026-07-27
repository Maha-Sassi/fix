import express from "express";

import {
    listLineLevels
} from "../../controllers/General/lineLevel.controller";


const router = express.Router();


 

router.get(   "/line-levels",  listLineLevels);



export default router;