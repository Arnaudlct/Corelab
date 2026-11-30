import express from 'express';
import requireRole from '../../middlewares/requireRole.middlewares.ts';
import { getExamThreshold, updateExamThreshold } from './thresholdUpdate.ts';

// Routes TEMPORAIRES : modifier le seuil de réussite d'un QCM (voir thresholdUpdate.ts)
const routeThresholdUpdate = express.Router();

//POV Teacher
routeThresholdUpdate.get('/lesson/:id', requireRole(["teacher"]), getExamThreshold);
routeThresholdUpdate.put('/lesson/:id', requireRole(["teacher"]), updateExamThreshold);

export default routeThresholdUpdate;
