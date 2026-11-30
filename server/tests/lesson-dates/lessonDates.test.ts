import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { pool, loginAs, insertTestUser, deleteTestUsers, deleteTestData, insertClass, insertModule, insertLesson, assignModule, resetExamTables } from '../common.ts';
import { createDateRequest, updateDateRequest, deleteDateRequest } from './lessonDates.helpers.ts';

// Dates de début des leçons par classe, côté prof : choisir (POST), changer (PUT) ou retirer (DELETE) une date.
// On vérifie seulement le code de retour de la route.

const teacher = 'test-prof-dates';
const otherTeacher = 'test-autre-prof-dates';
const student = 'test-etudiant-dates';

let classId: number;
let lessonId: number;
let otherLessonId: number;

beforeEach(async () => {
  await resetExamTables();
  await insertTestUser(teacher, 'teacher', 'prof-dates@corelab.test');
  await insertTestUser(otherTeacher, 'teacher', 'autre-prof-dates@corelab.test');
  await insertTestUser(student, 'student', 'etudiant-dates@corelab.test');
  await deleteTestData([teacher, otherTeacher], [student]);

  // Une classe du prof avec un module attribué, et un autre module qui n'est pas dans la classe
  classId = await insertClass(teacher, 'TEST DATES');
  const moduleId = await insertModule(teacher, 'Réseaux');
  await assignModule(classId, moduleId);
  lessonId = await insertLesson(moduleId, 'Le modèle OSI');

  const otherModuleId = await insertModule(teacher, 'Web');
  otherLessonId = await insertLesson(otherModuleId, 'HTML');

  loginAs(teacher, 'teacher');
});

afterAll(async () => {
  await resetExamTables();
  await deleteTestData([teacher, otherTeacher], [student]);
  await deleteTestUsers([teacher, otherTeacher, student]);
  await pool.end();
});

describe('POST /class/:classId/lesson/:lessonId', () => {
  it('201 : une date choisie', async () => {
    expect((await createDateRequest(classId, lessonId, { available_from: '2026-12-12' })).status).toBe(201);
  });

  it('409 : la leçon a déjà une date pour cette classe', async () => {
    await createDateRequest(classId, lessonId, { available_from: '2026-12-12' });
    expect((await createDateRequest(classId, lessonId, { available_from: '2026-12-20' })).status).toBe(409);
  });

  it('400 : date vide, au mauvais format ou qui n’existe pas', async () => {
    expect((await createDateRequest(classId, lessonId, { available_from: '' })).status).toBe(400);
    expect((await createDateRequest(classId, lessonId, { available_from: '12/12/2026' })).status).toBe(400);
    expect((await createDateRequest(classId, lessonId, { available_from: '2026-02-31' })).status).toBe(400);
  });

  it('404 : leçon introuvable, ou pas dans les modules de la classe', async () => {
    expect((await createDateRequest(classId, 999999, { available_from: '2026-12-12' })).status).toBe(404);
    expect((await createDateRequest(classId, otherLessonId, { available_from: '2026-12-12' })).status).toBe(404);
  });

  it('403 : la classe d’un autre prof ou un étudiant', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await createDateRequest(classId, lessonId, { available_from: '2026-12-12' })).status).toBe(403);
    loginAs(student, 'student');
    expect((await createDateRequest(classId, lessonId, { available_from: '2026-12-12' })).status).toBe(403);
  });
});

describe('PUT /class/:classId/lesson/:lessonId', () => {
  it('200 : la date est changée', async () => {
    await createDateRequest(classId, lessonId, { available_from: '2026-12-12' });
    expect((await updateDateRequest(classId, lessonId, { available_from: '2026-12-20' })).status).toBe(200);
  });

  it('404 : la leçon n’a pas encore de date pour cette classe', async () => {
    expect((await updateDateRequest(classId, lessonId, { available_from: '2026-12-20' })).status).toBe(404);
  });

  it('400 : date vide ou qui n’existe pas', async () => {
    expect((await updateDateRequest(classId, lessonId, { available_from: '' })).status).toBe(400);
    expect((await updateDateRequest(classId, lessonId, { available_from: '2026-02-31' })).status).toBe(400);
  });

  it('403 : la classe d’un autre prof', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await updateDateRequest(classId, lessonId, { available_from: '2026-12-20' })).status).toBe(403);
  });
});

describe('DELETE /class/:classId/lesson/:lessonId', () => {
  it('200 : la date est retirée', async () => {
    await createDateRequest(classId, lessonId, { available_from: '2026-12-12' });
    expect((await deleteDateRequest(classId, lessonId)).status).toBe(200);
  });

  it('404 : leçon introuvable, ou pas dans les modules de la classe', async () => {
    expect((await deleteDateRequest(classId, 999999)).status).toBe(404);
    expect((await deleteDateRequest(classId, otherLessonId)).status).toBe(404);
  });

  it('403 : la classe d’un autre prof ou un étudiant', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await deleteDateRequest(classId, lessonId)).status).toBe(403);
    loginAs(student, 'student');
    expect((await deleteDateRequest(classId, lessonId)).status).toBe(403);
  });
});
