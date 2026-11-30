import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { pool, loginAs, insertTestUser, deleteTestUsers, insertModule, insertLesson, resetExamTables } from '../common.ts';
import { getThresholdRequest, updateThresholdRequest, insertExam, insertResult } from './thresholdUpdate.helpers.ts';

// Modifier le seuil de réussite d'un QCM, côté prof : possible à tout moment, même après des résultats.
// On vérifie seulement le code de retour de chaque route.

const teacher = 'test-prof-seuil';
const otherTeacher = 'test-autre-prof-seuil';
const student = 'test-etudiant-seuil';

let lessonId: number;
let lessonWithoutExam: number;
let examId: number;

beforeEach(async () => {
  await resetExamTables();
  await insertTestUser(teacher, 'teacher', 'prof-seuil@corelab.test');
  await insertTestUser(otherTeacher, 'teacher', 'autre-prof-seuil@corelab.test');
  await insertTestUser(student, 'student', 'etudiant-seuil@corelab.test');

  const moduleId = await insertModule(teacher, 'Réseaux');
  lessonId = await insertLesson(moduleId, 'Le modèle OSI');
  lessonWithoutExam = await insertLesson(moduleId, 'TCP/IP');
  examId = await insertExam(lessonId);

  loginAs(teacher, 'teacher');
});

afterAll(async () => {
  await resetExamTables();
  await deleteTestUsers([teacher, otherTeacher, student]);
  await pool.end();
});

describe('GET /lesson/:id', () => {
  it('200 : le seuil du QCM', async () => {
    expect((await getThresholdRequest(lessonId)).status).toBe(200);
  });

  it('404 : leçon introuvable, ou leçon sans QCM', async () => {
    expect((await getThresholdRequest(999999)).status).toBe(404);
    expect((await getThresholdRequest(lessonWithoutExam)).status).toBe(404);
  });

  it('403 : la leçon d’un autre prof ou un étudiant', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await getThresholdRequest(lessonId)).status).toBe(403);
    loginAs(student, 'student');
    expect((await getThresholdRequest(lessonId)).status).toBe(403);
  });
});

describe('PUT /lesson/:id', () => {
  it('200 : seuil modifié', async () => {
    expect((await updateThresholdRequest(lessonId, { threshold: 60 })).status).toBe(200);
  });

  it('200 : seuil modifié même si des étudiants ont déjà passé le QCM', async () => {
    await insertResult(examId, student, 65);
    expect((await updateThresholdRequest(lessonId, { threshold: 80 })).status).toBe(200);
  });

  it('400 : seuil vide, négatif, au-dessus de 100 ou pas entier', async () => {
    expect((await updateThresholdRequest(lessonId, { threshold: '' })).status).toBe(400);
    expect((await updateThresholdRequest(lessonId, { threshold: -5 })).status).toBe(400);
    expect((await updateThresholdRequest(lessonId, { threshold: 101 })).status).toBe(400);
    expect((await updateThresholdRequest(lessonId, { threshold: 50.5 })).status).toBe(400);
  });

  it('404 : leçon sans QCM', async () => {
    expect((await updateThresholdRequest(lessonWithoutExam, { threshold: 60 })).status).toBe(404);
  });

  it('403 : la leçon d’un autre prof ou un étudiant', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await updateThresholdRequest(lessonId, { threshold: 60 })).status).toBe(403);
    loginAs(student, 'student');
    expect((await updateThresholdRequest(lessonId, { threshold: 60 })).status).toBe(403);
  });
});
