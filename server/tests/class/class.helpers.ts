// Fonctions utilisées par les tests du dossier class/ (gestion des classes et modules d'une classe)
import request from "supertest";
import { appWithSession } from "../common.ts";
import routeClassManagement from "../../src/features/class/classManagement.route.ts";

// Les routes de la gestion des classes, avec la fausse session (loginAs)
export function classApi() {
    return request(appWithSession(['/api/class/Management', routeClassManagement]));
}

/* ----- Classes ----- */

export const createClassRequest = (title: string, description = 'Description') =>
    classApi().post('/api/class/Management/creation').send({ title, description });

export const listClassesRequest = () =>
    classApi().get('/api/class/Management/list');

export const getClassRequest = (classId: unknown) =>
    classApi().get(`/api/class/Management/list/${classId}`);

export const modifyClassRequest = (classId: unknown, title = 'MODIFIEE') =>
    classApi().put(`/api/class/Management/modify/${classId}`).send({ title, description: 'Nouvelle description' });

/* ----- Étudiants d'une classe ----- */

export const listClassStudentsRequest = (classId: unknown) =>
    classApi().get(`/api/class/Management/listStudent/${classId}`);

export const enrollStudentRequest = (classId: unknown, idStudent: string) =>
    classApi().post('/api/class/Management/studentregistration').send({ idStudent, class_id: classId });

export const unenrollStudentRequest = (classId: unknown, idStudent: string) =>
    classApi().delete('/api/class/Management/delete').send({ idStudent, class_id: classId });

export const studentClassesRequest = () =>
    classApi().get('/api/class/Management/student/list');

/* ----- Modules d'une classe ----- */

export const listClassModulesRequest = (classId: unknown) =>
    classApi().get(`/api/class/Management/listModule/${classId}`);

export const addModuleRequest = (classId: unknown, moduleId: unknown) =>
    classApi().post('/api/class/Management/moduleregistration').send({ class_id: classId, module_id: moduleId });

export const removeModuleRequest = (classId: unknown, moduleId: unknown) =>
    classApi().delete('/api/class/Management/deleteModule').send({ class_id: classId, module_id: moduleId });
