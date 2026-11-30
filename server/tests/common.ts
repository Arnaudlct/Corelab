// Fonctions communes à tous les dossiers de tests.
// Chaque dossier a aussi son propre fichier <dossier>.helpers.ts pour ce qui ne sert qu'à lui.
//
// Deux façons de se connecter dans les tests :
// 1. Une vraie connexion Better Auth (comptes student / teacher / admin ci-dessous, agentConnected)
// 2. Une fausse session posée à la main (loginAs + appWithSession) : plus rapide,
//    requireAuth est remplacé mais requireRole reste le vrai middleware du dépôt.

import express, { type RequestHandler } from "express";
import request from "supertest";
import pool from "../src/database/db.ts";
import { auth } from "../src/lib/auth.ts";
import app from "../app.ts";

export { pool, app };

/* ===================== Comptes Better Auth (vraie connexion) ===================== */

export const student = {
    name: "Student",
    email: "student@corelab.test",
    password: "student974!",
    role: "student" as const
};

export const teacher = {
    name : "teacher",
    email : "teacher@corelab.test",
    password : "TeacherTest974!",
    role : "teacher" as const
}

export const admin = {
    name : "admin",
    email : "admin@corelab-test.com",
    password : "AdminTest974!",
    role : "admin" as const
}

export const teacherTest = {
    name: "teacher test inscription",
    email: "teachertest@corelab.test",
    password : "teacher.test974!",
    role: "teacher" as const
}

export const studentTest = {
    name : "student test inscription",
    email: "studenttest@corelab.com",
    password : "student.test974!",
    role: "student" as const
}

export const origin = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

// À lancer avant et après les tests qui utilisent ces comptes
export async function beforeTest() {
    await deleteTestUser(student.email);
    await deleteTestUser(admin.email);
    await deleteTestUser(teacher.email);
    await deleteTestUser(teacherTest.email);
    await insertUser();
}

export async function afterTest() {
    await deleteTestUser(student.email);
    await deleteTestUser(admin.email);
    await deleteTestUser(teacher.email);
    await deleteTestUser(teacherTest.email);
    await pool.end();
}

export async function deleteTestUser(email: string) {
    await pool.query(`DELETE FROM "user" WHERE email = $1`, [email]);
}

export async function insertUser() {
    await auth.api.createUser({ body : {...admin} })
    await auth.api.createUser({ body : {...student} })
    await auth.api.createUser({ body : {...teacher} })
}

// Inscription par l'URL directe de Better Auth (sans session)
export async function inscriptionUserWithoutSession(name : string, email: string, password: string) {
    return request(app).post("/api/auth/sign-up/email").set("Origin", origin).send({name, email, password});
}

// Connexion : renvoie la réponse (avec ou sans cookie de session)
export async function connexionUser(email : string, password: string) {
    return request(app).post("/api/auth/sign-in/email").set("Origin", origin).send({email, password});
}

// Un "agent" supertest connecté : il garde le cookie de session pour les requêtes suivantes
export async function agentConnected(email : string, password: string) {
    const agent = request.agent(app);
    const res = await agent.post("/api/auth/sign-in/email").set("Origin", origin).send({email, password});
    if (res.status !== 200)
        console.log ("L'agent ne s'est pas connecté")
    return agent;
}

// Le cookie de session Better Auth d'une réponse (undefined s'il n'y en a pas)
export function sessionCookieOf(res: request.Response) {
    return res.get("Set-Cookie")?.find((cookie) => cookie.includes("session_token"));
}

/* ===================== Fausse session (sans Better Auth) ===================== */

type TestSession = { user: { id: string; role: string } };
let currentSession: TestSession | null = null;

// La personne connectée pour les prochaines requêtes faites avec appWithSession
export function loginAs(id: string, role: string) {
    currentSession = { user: { id, role } };
}

export function appWithSession(...mounts: Array<[string, ...RequestHandler[]]>) {
    const testApp = express()
        .use(express.json())
        .use((_req, res, next) => {
            res.locals.session = currentSession;
            next();
        });
    for (const [path, ...handlers] of mounts) {
        testApp.use(path, ...handlers);
    }
    return testApp;
}

export async function insertTestUser(id: string, role: string, email: string, name: string = id) {
    await pool.query(
        `INSERT INTO "user" (id, name, email, "emailVerified", role) VALUES ($1, $2, $3, true, $4) ON CONFLICT (id) DO NOTHING`,
        [id, name, email, role]
    );
}

export async function deleteTestUsers(ids: string[]) {
    await pool.query(`DELETE FROM "user" WHERE id = ANY($1)`, [ids]);
}

export async function insertClass(teacherId: string, title: string, description: string | null = null): Promise<number> {
    const result = await pool.query(
        `INSERT INTO class (class_title, description, created_by) VALUES ($1, $2, $3) RETURNING class_id`,
        [title, description, teacherId]
    );
    return result.rows[0].class_id;
}

// Un module créé par un prof, renvoie son id
export async function insertModule(teacherId: string, title: string): Promise<number> {
    const result = await pool.query(
        `INSERT INTO module (module_title, created_by) VALUES ($1, $2) RETURNING module_id`,
        [title, teacherId]
    );
    return result.rows[0].module_id;
}

// Une leçon dans un module, renvoie son id
export async function insertLesson(moduleId: number, title: string, content: string | null = null): Promise<number> {
    const result = await pool.query(
        `INSERT INTO lessons (lesson_title, lesson_content, module_id) VALUES ($1, $2, $3) RETURNING lesson_id`,
        [title, content, moduleId]
    );
    return result.rows[0].lesson_id;
}

// Inscrire un étudiant dans une classe
export async function enrollStudent(classId: number, studentId: string) {
    await pool.query(`INSERT INTO users_class (class_id, user_id) VALUES ($1, $2)`, [classId, studentId]);
}

// Attribuer un module à une classe
export async function assignModule(classId: number, moduleId: number) {
    await pool.query(`INSERT INTO module_class (class_id, module_id) VALUES ($1, $2)`, [classId, moduleId]);
}

// Supprimer les classes et les modules de ces profs (et tout ce qui en dépend), et les inscriptions de ces étudiants
export async function deleteTestData(teacherIds: string[], studentIds: string[] = []) {
    await pool.query(`DELETE FROM users_class WHERE user_id = ANY($1)`, [studentIds]);
    await pool.query(`DELETE FROM module_class WHERE class_id IN (SELECT class_id FROM class WHERE created_by = ANY($1))`, [teacherIds]);
    await pool.query(`DELETE FROM class WHERE created_by = ANY($1)`, [teacherIds]);
    await pool.query(`DELETE FROM module WHERE created_by = ANY($1)`, [teacherIds]);
}

// Vider toutes les tables des examens (un result_exam laissé en base bloquerait les autres tests : RESTRICT)
export async function resetExamTables() {
    await pool.query(`TRUNCATE module, lessons, exams, mcq_questions, mcq_choices, result_exam RESTART IDENTITY CASCADE`);
}
