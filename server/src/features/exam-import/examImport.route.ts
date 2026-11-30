import express from 'express';
import requireRole from '../../middlewares/requireRole.middlewares.ts';
import { examImportation } from './examImport.ts';

const routeExamImport = express.Router();

//POV Teacher
routeExamImport.post('/lessons/:id', requireRole(["teacher"]), examImportation);

export default routeExamImport;
