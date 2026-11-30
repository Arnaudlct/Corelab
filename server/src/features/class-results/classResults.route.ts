import express from 'express';
import requireRole from '../../middlewares/requireRole.middlewares.ts';
import { getClassModuleResults } from './classResults.ts';

// Routes TEMPORAIRES : résultats des étudiants d'une classe dans un module (voir classResults.ts)
const routeClassResults = express.Router();

//POV Teacher
routeClassResults.get('/class/:classId/module/:moduleId', requireRole(["teacher"]), getClassModuleResults);

export default routeClassResults;
