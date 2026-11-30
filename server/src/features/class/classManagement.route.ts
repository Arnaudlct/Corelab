import express from 'express';
import requireRole from '../../middlewares/requireRole.middlewares.ts';
import {classCreation, classList, individualClass, studentClassRegistration, getListStudentClass, deleteStudentClass, updateClass, getListClassStudent, getListModuleClass, moduleClassRegistration, deleteModuleClass} from './classManagement.ts';

const routeClassManagement = express.Router();


//POV Teacher
routeClassManagement.post('/creation', requireRole(["teacher"]), classCreation);
routeClassManagement.get('/list', requireRole(["teacher"]), classList);
routeClassManagement.get('/list/:id', requireRole(["teacher"]), individualClass);
routeClassManagement.get('/listStudent/:id', requireRole(["teacher"]), getListStudentClass);
routeClassManagement.post('/studentregistration', requireRole(["teacher"]), studentClassRegistration);
routeClassManagement.delete('/delete', requireRole(["teacher"]), deleteStudentClass)
routeClassManagement.put('/modify/:id', requireRole(["teacher"]), updateClass)
routeClassManagement.get('/listModule/:id', requireRole(["teacher"]), getListModuleClass);
routeClassManagement.post('/moduleregistration', requireRole(["teacher"]), moduleClassRegistration);
routeClassManagement.delete('/deleteModule', requireRole(["teacher"]), deleteModuleClass);

//POV Student

routeClassManagement.get('/student/list', requireRole(["student"]), getListClassStudent);

export default routeClassManagement;