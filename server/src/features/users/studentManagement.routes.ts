import express from 'express';
import { studentInscription, studentImportation, studentList } from './studentManagement.ts';

const routeStudentManagement = express.Router();

routeStudentManagement.post('/inscription', studentInscription);

routeStudentManagement.post('/import', studentImportation);

routeStudentManagement.get('/list', studentList)

export default routeStudentManagement;