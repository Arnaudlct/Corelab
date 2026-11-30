import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { pool, loginAs, insertTestUser, deleteTestUsers, insertModule, insertLesson, resetExamTables } from '../common.ts';
import {
  listLessonsRequest, importLessonRequest, getLessonRequest, getLessonExamRequest, updateLessonRequest, deleteLessonRequest,
  insertExam, insertChoices, insertResult,
} from './lessons.helpers.ts';

// Gestion des leçons d'un module, côté prof : lister, importer une page HTML, aperçu, modifier (titre et contenu), supprimer.
// On vérifie seulement le code de retour de chaque route.

// Une page HTML telle que le navigateur l'envoie (le texte du fichier .html)
const HTML = '<html><head><title>Le modèle OSI</title></head><body><h1>OSI</h1><script>alert(1)</script><p>7 couches</p></body></html>';

const teacher = 'test-prof-lecons';
const otherTeacher = 'test-autre-prof-lecons';
const student = 'test-etudiant-lecons';

let moduleId: number;
let lessonId: number;

beforeEach(async () => {
  await resetExamTables();
  await insertTestUser(teacher, 'teacher', 'prof-lecons@corelab.test');
  await insertTestUser(otherTeacher, 'teacher', 'autre-prof-lecons@corelab.test');
  await insertTestUser(student, 'student', 'etudiant-lecons@corelab.test');

  moduleId = await insertModule(teacher, 'Web');
  lessonId = await insertLesson(moduleId, 'HTTP', '<h2>Le protocole</h2><p>HTTP est le protocole du web.</p>');

  loginAs(teacher, 'teacher');
});

afterAll(async () => {
  await resetExamTables();
  await deleteTestUsers([teacher, otherTeacher, student]);
  await pool.end();
});

describe('accès', () => {
  it('403 pour un étudiant', async () => {
    loginAs(student, 'student');
    expect((await listLessonsRequest(moduleId)).status).toBe(403);
  });

  it('403 pour le module ou la leçon d’un autre prof', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await listLessonsRequest(moduleId)).status).toBe(403);
    expect((await getLessonRequest(lessonId)).status).toBe(403);
    expect((await updateLessonRequest(lessonId, { title: 'X', content: HTML })).status).toBe(403);
    expect((await deleteLessonRequest(lessonId)).status).toBe(403);
  });

  it('404 : module ou leçon introuvable', async () => {
    expect((await listLessonsRequest(999999)).status).toBe(404);
    expect((await getLessonRequest(999999)).status).toBe(404);
  });
});

describe('GET /module/:id', () => {
  it('200 : le module et ses leçons', async () => {
    expect((await listLessonsRequest(moduleId)).status).toBe(200);
  });
});

describe('POST /module/:id (importer une page HTML)', () => {
  it('201 : la page est importée, avec le titre de la page', async () => {
    expect((await importLessonRequest(moduleId, { title: '', content: HTML })).status).toBe(201);
  });

  it('201 : la page est importée, avec le titre saisi', async () => {
    expect((await importLessonRequest(moduleId, { title: 'Réseaux', content: HTML })).status).toBe(201);
  });

  it('400 : pas de titre (ni saisi, ni dans la page), page vide une fois nettoyée', async () => {
    expect((await importLessonRequest(moduleId, { title: '', content: '<p>Texte</p>' })).status).toBe(400);
    expect((await importLessonRequest(moduleId, { title: 'Vide', content: '<script>alert(1)</script><p> </p>' })).status).toBe(400);
  });

  it('403 : le module d’un autre prof ou un étudiant', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await importLessonRequest(moduleId, { title: 'X', content: HTML })).status).toBe(403);
    loginAs(student, 'student');
    expect((await importLessonRequest(moduleId, { title: 'X', content: HTML })).status).toBe(403);
  });
});

describe('GET /:id et PUT /:id', () => {
  it('200 : la leçon avec tout son contenu', async () => {
    expect((await getLessonRequest(lessonId)).status).toBe(200);
  });

  it('200 : titre et contenu HTML modifiés', async () => {
    expect((await updateLessonRequest(lessonId, { title: 'OSI', content: HTML })).status).toBe(200);
  });

  it('400 : contenu manquant, vide, ou vide une fois nettoyé', async () => {
    expect((await updateLessonRequest(lessonId, { title: 'HTTP' })).status).toBe(400);
    expect((await updateLessonRequest(lessonId, { title: 'HTTP', content: '' })).status).toBe(400);
    expect((await updateLessonRequest(lessonId, { title: 'HTTP', content: '<script>alert(1)</script>' })).status).toBe(400);
  });

  it('400 : titre vide ou trop long', async () => {
    expect((await updateLessonRequest(lessonId, { title: '', content: HTML })).status).toBe(400);
    expect((await updateLessonRequest(lessonId, { title: 'T'.repeat(201), content: HTML })).status).toBe(400);
  });
});

describe('GET /:id/exam', () => {
  it('200 : le QCM de la leçon, avec ses questions et ses choix', async () => {
    const examId = await insertExam(lessonId);
    await insertChoices(examId, [['A', 'Oui', true], ['B', 'Non', false]]);
    expect((await getLessonExamRequest(lessonId)).status).toBe(200);
  });

  it('404 : la leçon n’a pas de QCM', async () => {
    expect((await getLessonExamRequest(lessonId)).status).toBe(404);
  });

  it('403 : la leçon d’un autre prof', async () => {
    await insertExam(lessonId);
    loginAs(otherTeacher, 'teacher');
    expect((await getLessonExamRequest(lessonId)).status).toBe(403);
  });
});

describe('DELETE /:id', () => {
  it('200 : leçon supprimée, avec son QCM', async () => {
    await insertExam(lessonId);
    expect((await deleteLessonRequest(lessonId)).status).toBe(200);
  });

  it('409 : des étudiants ont déjà passé le QCM de la leçon', async () => {
    const examId = await insertExam(lessonId);
    await insertResult(examId, student);
    expect((await deleteLessonRequest(lessonId)).status).toBe(409);
  });
});
