import express from 'express';
import requireRole from '../../middlewares/requireRole.middlewares.ts';
import { getListModuleStudent, getStudentLesson, lessonCompletion } from './studentModules.ts';
import { getStudentExam, submitStudentExam } from '../exam-threshold/studentExam.ts';

const routeStudentModules = express.Router();

//POV Student
routeStudentModules.get('/list', requireRole(["student"]), getListModuleStudent);
routeStudentModules.get('/lesson/:id', requireRole(["student"]), getStudentLesson);
routeStudentModules.post('/lesson/:id/complete', requireRole(["student"]), lessonCompletion);
routeStudentModules.get('/lesson/:id/exam', requireRole(["student"]), getStudentExam);
routeStudentModules.post('/lesson/:id/exam', requireRole(["student"]), submitStudentExam);

export default routeStudentModules;
