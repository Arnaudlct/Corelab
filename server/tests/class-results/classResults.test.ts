import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { pool, loginAs, insertTestUser, deleteTestUsers, deleteTestData, insertClass, insertModule, insertLesson, enrollStudent, assignModule, resetExamTables } from '../common.ts';
import { classResultsRequest, insertExam, insertResult } from './classResults.helpers.ts';

// Résultats des étudiants d'une classe dans un module, côté prof.
// On vérifie seulement le code de retour de la route.

const teacher = 'test-prof-resultats';
const otherTeacher = 'test-autre-prof-resultats';
const student = 'test-etudiant-resultats';

let classId: number;
let moduleId: number;
let otherModuleId: number;

beforeEach(async () => {
  await resetExamTables();
  await insertTestUser(teacher, 'teacher', 'prof-resultats@corelab.test');
  await insertTestUser(otherTeacher, 'teacher', 'autre-prof-resultats@corelab.test');
  await insertTestUser(student, 'student', 'etudiant-resultats@corelab.test');
  await deleteTestData([teacher, otherTeacher], [student]);

  // Une classe du prof avec un étudiant et un module, et un autre module qui n'est pas dans la classe
  classId = await insertClass(teacher, 'TEST RESULTATS');
  moduleId = await insertModule(teacher, 'Réseaux');
  otherModuleId = await insertModule(teacher, 'Web');
  await enrollStudent(classId, student);
  await assignModule(classId, moduleId);

  loginAs(teacher, 'teacher');
});

afterAll(async () => {
  await resetExamTables();
  await deleteTestData([teacher, otherTeacher], [student]);
  await deleteTestUsers([teacher, otherTeacher, student]);
  await pool.end();
});

describe('GET /class/:classId/module/:moduleId', () => {
  it('200 : la classe avec ses étudiants, même sans QCM passé', async () => {
    expect((await classResultsRequest(classId, moduleId)).status).toBe(200);
  });

  it('200 : avec des notes, réussies et ratées', async () => {
    const lessonId = await insertLesson(moduleId, 'Le modèle OSI');
    const examId = await insertExam(lessonId);
    await insertResult(examId, student, 30);
    await insertResult(examId, student, 80);
    expect((await classResultsRequest(classId, moduleId)).status).toBe(200);
  });

  it('404 : classe introuvable, ou module pas attribué à la classe', async () => {
    expect((await classResultsRequest(999999, moduleId)).status).toBe(404);
    expect((await classResultsRequest(classId, otherModuleId)).status).toBe(404);
  });

  it('403 : la classe d’un autre prof ou un étudiant', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await classResultsRequest(classId, moduleId)).status).toBe(403);
    loginAs(student, 'student');
    expect((await classResultsRequest(classId, moduleId)).status).toBe(403);
  });
});
