// Fonctions utilisées par les tests du dossier users/ (étudiants et profs)
import request from "supertest";
import { pool, appWithSession, loginAs } from "../common.ts";
import requireRole from "../../src/middlewares/requireRole.middlewares.ts";
import routeStudentManagement from "../../src/features/users/studentManagement.routes.ts";
import routeTeacherManagement from "../../src/features/users/teacherManagement.route.ts";

// Les routes étudiants et profs, montées avec les mêmes requireRole que dans app.ts, avec la fausse session
export function usersApi() {
    return request(appWithSession(
        ['/api/students', requireRole(['teacher']), routeStudentManagement],
        ['/api/teachers', requireRole(['admin']), routeTeacherManagement],
    ));
}

// Se connecter avec un rôle (fausse session) : l'id ne sert pas pour ces routes
export function loginAsRole(role: string) {
    loginAs(`test-${role}-routes`, role);
}

// Tous les comptes créés par ces tests ont un email en @routes.corelab.test
export const routesEmail = (name: string) => `${name}@routes.corelab.test`;

export async function deleteRoutesUsers() {
    await pool.query(`DELETE FROM "user" WHERE email LIKE '%@routes.corelab.test'`);
}

export const registerStudentRequest = (body: object) =>
    usersApi().post('/api/students/inscription').send(body);

export const importStudentsRequest = (rows: unknown) =>
    usersApi().post('/api/students/import').send(rows as object);

export const listStudentsRequest = () =>
    usersApi().get('/api/students/list');

export const listTeachersRequest = () =>
    usersApi().get('/api/teachers/list');
