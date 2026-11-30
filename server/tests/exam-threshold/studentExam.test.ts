import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { pool, loginAs, insertTestUser, deleteTestUsers, deleteTestData, insertClass, insertModule, insertLesson, enrollStudent, assignModule, resetExamTables } from '../common.ts';
import { getExamRequest, submitExamRequest, readLessonRequest, insertExamWithChoices, insertProgression } from './exam-threshold.helpers.ts';

// Vue étudiant : passer le QCM d'une leçon.
// Essais illimités tant que le QCM n'est pas réussi ; une fois réussi, la leçon suivante est débloquée
// et le QCM ne peut plus être repassé. On vérifie seulement le code de retour de chaque route.

const teacher = 'test-prof-qcm-etudiant';
const student = 'test-etudiant-qcm';
let firstLesson: number;
let secondLesson: number;
let questionId: number;
let goodChoiceId: number;
let badChoiceId: number;

beforeEach(async () => {
  await resetExamTables();
  await insertTestUser(teacher, 'teacher', 'prof-qcm-etudiant@corelab.test');
  await insertTestUser(student, 'student', 'etudiant-qcm@corelab.test');
  await deleteTestData([teacher], [student]);

  // Un module de deux leçons attribué à la classe de l'étudiant ; la leçon 1 a un QCM
  const classId = await insertClass(teacher, 'TEST QCM ETUDIANT');
  const moduleId = await insertModule(teacher, 'Réseaux');
  await enrollStudent(classId, student);
  await assignModule(classId, moduleId);
  firstLesson = await insertLesson(moduleId, 'Le modèle OSI', '<p>7 couches</p>');
  secondLesson = await insertLesson(moduleId, 'TCP/IP', '<p>4 couches</p>');
  const exam = await insertExamWithChoices(firstLesson);
  questionId = exam.questionId;
  goodChoiceId = exam.goodChoiceId;
  badChoiceId = exam.badChoiceId;

  loginAs(student, 'student');
});

afterAll(async () => {
  await resetExamTables();
  await deleteTestData([teacher], [student]);
  await deleteTestUsers([teacher, student]);
  await pool.end();
});

describe('GET /lesson/:id/exam (les questions du QCM)', () => {
  it('200 : la leçon est terminée', async () => {
    await insertProgression(student, firstLesson);
    expect((await getExamRequest(firstLesson)).status).toBe(200);
  });

  it('403 : la leçon n’est pas encore terminée', async () => {
    expect((await getExamRequest(firstLesson)).status).toBe(403);
  });

  it('404 : la leçon n’a pas de QCM', async () => {
    await insertProgression(student, firstLesson);
    await submitExamRequest(firstLesson, { answers: { [questionId]: [goodChoiceId] } });
    await insertProgression(student, secondLesson);
    expect((await getExamRequest(secondLesson)).status).toBe(404);
  });

  it('403 pour un prof', async () => {
    loginAs(teacher, 'teacher');
    expect((await getExamRequest(firstLesson)).status).toBe(403);
  });
});

describe('POST /lesson/:id/exam (envoyer ses réponses)', () => {
  beforeEach(async () => {
    await insertProgression(student, firstLesson);
  });

  it('201 : QCM réussi, la leçon suivante est débloquée', async () => {
    expect((await readLessonRequest(secondLesson)).status).toBe(403);
    expect((await submitExamRequest(firstLesson, { answers: { [questionId]: [goodChoiceId] } })).status).toBe(201);
    expect((await readLessonRequest(secondLesson)).status).toBe(200);
  });

  it('201 : QCM raté, on peut réessayer, la leçon suivante reste verrouillée', async () => {
    expect((await submitExamRequest(firstLesson, { answers: { [questionId]: [badChoiceId] } })).status).toBe(201);
    expect((await submitExamRequest(firstLesson, { answers: { [questionId]: [goodChoiceId, badChoiceId] } })).status).toBe(201);
    expect((await readLessonRequest(secondLesson)).status).toBe(403);
  });

  it('409 : le QCM est déjà réussi', async () => {
    await submitExamRequest(firstLesson, { answers: { [questionId]: [goodChoiceId] } });
    expect((await submitExamRequest(firstLesson, { answers: { [questionId]: [goodChoiceId] } })).status).toBe(409);
    expect((await getExamRequest(firstLesson)).status).toBe(409);
  });

  it('400 : une question sans réponse', async () => {
    expect((await submitExamRequest(firstLesson, { answers: {} })).status).toBe(400);
    expect((await submitExamRequest(firstLesson, {})).status).toBe(400);
  });
});
