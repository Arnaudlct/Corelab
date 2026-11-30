import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { pool, loginAs, insertTestUser, deleteTestUsers, insertClass, insertModule, insertLesson, enrollStudent, assignModule, deleteTestData } from '../common.ts';
import { myModulesRequest, readLessonRequest, completeLessonRequest, insertProgression, insertExam, insertStartDate, insertResult } from './modules.helpers.ts';

// Vue étudiant : « Mes modules », lire une leçon et la terminer.
// Les leçons se débloquent dans l'ordre : leçon d'avant terminée, et son QCM réussi s'il y en a un.
// Une leçon avec une date de début n'est ouverte qu'à partir de cette date.

const teacher = 'test-prof-modules-etudiant';
const student = 'test-etudiant-modules';
let classId: number;
let moduleId: number;

beforeEach(async () => {
  await insertTestUser(teacher, 'teacher', 'prof-modules-etudiant@corelab.test', 'Prof modules étudiant');
  await insertTestUser(student, 'student', 'etudiant-modules@corelab.test', 'Étudiant modules');
  // Les notes de l'étudiant d'abord : un QCM qui a des notes ne peut pas être supprimé (RESTRICT)
  await pool.query('DELETE FROM result_exam WHERE user_id = $1', [student]);
  await deleteTestData([teacher], [student]);

  // Une classe du prof, avec l'étudiant inscrit et un module attribué
  classId = await insertClass(teacher, 'TEST MODULES ETUDIANT');
  moduleId = await insertModule(teacher, 'Module de test');
  await enrollStudent(classId, student);
  await assignModule(classId, moduleId);

  loginAs(student, 'student');
});

afterAll(async () => {
  await pool.query('DELETE FROM result_exam WHERE user_id = $1', [student]);
  await deleteTestData([teacher], [student]);
  await deleteTestUsers([teacher, student]);
  await pool.end();
});

describe('vue étudiant : mes modules et leurs leçons', () => {
  it('renvoie les modules des classes de l’étudiant, avec leurs leçons', async () => {
    await insertLesson(moduleId, 'Leçon 1');
    await insertLesson(moduleId, 'Leçon 2');

    // Le même module dans une deuxième classe de l'étudiant : il ne doit apparaître qu'une fois
    const otherClass = await insertClass(teacher, 'TEST MODULES ETUDIANT 2');
    await enrollStudent(otherClass, student);
    await assignModule(otherClass, moduleId);

    const res = await myModulesRequest();
    expect(res.status).toBe(200);
    expect(res.body.datas).toHaveLength(1);
    expect(res.body.datas[0]).toMatchObject({ module_id: moduleId, module_title: 'Module de test' });
    expect(res.body.datas[0].lessons.map((l: { lesson_title: string }) => l.lesson_title)).toEqual(['Leçon 1', 'Leçon 2']);
    expect(res.body.datas[0].lessons.map((l: { completed: boolean }) => l.completed)).toEqual([false, false]);
  });

  it('marque les leçons déjà terminées par l’étudiant', async () => {
    const first = await insertLesson(moduleId, 'Leçon 1');
    await insertLesson(moduleId, 'Leçon 2');
    await insertProgression(student, first);

    const res = await myModulesRequest();
    expect(res.body.datas[0].lessons.map((l: { completed: boolean }) => l.completed)).toEqual([true, false]);
  });

  it('donne un résumé de la leçon, sans les balises HTML', async () => {
    await insertLesson(moduleId, 'HTTP', '<h2>Le protocole</h2><p>HTTP est   le <strong>protocole</strong> du web.</p>');

    const res = await myModulesRequest();
    expect(res.body.datas[0].lessons[0].summary).toBe('Le protocole HTTP est le protocole du web.');
  });

  it('200 : avec une leçon qui a un QCM', async () => {
    await insertExam(await insertLesson(moduleId, 'Leçon avec QCM'));
    expect((await myModulesRequest()).status).toBe(200);
  });

  it('200 : avec un QCM raté, à rattraper', async () => {
    const lessonId = await insertLesson(moduleId, 'Leçon avec QCM');
    const examId = await insertExam(lessonId);
    await insertProgression(student, lessonId);
    await insertResult(examId, student, 40);
    expect((await myModulesRequest()).status).toBe(200);
    expect((await readLessonRequest(lessonId)).status).toBe(200);
  });

  it('liste vide si l’étudiant n’a aucun module, 403 pour un prof', async () => {
    await pool.query('DELETE FROM module_class WHERE class_id = $1', [classId]);
    expect((await myModulesRequest()).body.datas).toEqual([]);

    loginAs(teacher, 'teacher');
    expect((await myModulesRequest()).status).toBe(403);
  });
});

describe('vue étudiant : lire une leçon et la terminer', () => {
  // Trois leçons dans le module, renvoie leurs ids dans l'ordre
  async function insertLessons() {
    return [
      await insertLesson(moduleId, 'Leçon 1', '<p>Un</p>'),
      await insertLesson(moduleId, 'Leçon 2', '<p>Deux</p>'),
      await insertLesson(moduleId, 'Leçon 3'),
    ];
  }

  it('renvoie la leçon avec sa place dans le module', async () => {
    const [first, second, third] = await insertLessons();
    await insertProgression(student, Number(first));   // la leçon 1 est terminée : la leçon 2 est débloquée
    const res = await readLessonRequest(second);
    expect(res.status).toBe(200);
    expect(res.body.datas).toMatchObject({
      lesson_title: 'Leçon 2',
      lesson_content: '<p>Deux</p>',
      module_title: 'Module de test',
      position: 2,
      total: 3,
      previous: { lesson_id: first, lesson_title: 'Leçon 1' },
      next: { lesson_id: third, lesson_title: 'Leçon 3' },
      completed: false,
    });
  });

  it('200 : une leçon avec un QCM, terminée ou non', async () => {
    const lessonId = await insertLesson(moduleId, 'Leçon avec QCM');
    await insertExam(lessonId);
    expect((await readLessonRequest(lessonId)).status).toBe(200);

    await insertProgression(student, lessonId);
    expect((await readLessonRequest(lessonId)).status).toBe(200);
  });

  it('403 : la leçon 2 est verrouillée tant que la leçon 1 n’est pas terminée', async () => {
    await insertLesson(moduleId, 'Leçon 1');
    const second = await insertLesson(moduleId, 'Leçon 2');
    expect((await readLessonRequest(second)).status).toBe(403);
    expect((await completeLessonRequest(second)).status).toBe(403);
  });

  it('403 : la leçon 2 est verrouillée tant que le QCM de la leçon 1 n’est pas réussi', async () => {
    const first = await insertLesson(moduleId, 'Leçon 1');
    const second = await insertLesson(moduleId, 'Leçon 2');
    await insertExam(first);
    await insertProgression(student, first);
    expect((await readLessonRequest(second)).status).toBe(403);
  });

  it('marque la leçon comme terminée, deux fois sans erreur', async () => {
    const [first] = await insertLessons();
    const res = await completeLessonRequest(first);
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Leçon « Leçon 1 » terminée. Bravo !');
    expect((await completeLessonRequest(first)).status).toBe(201);

    expect((await readLessonRequest(first)).body.datas.completed).toBe(true);
    expect((await myModulesRequest()).body.datas[0].lessons[0].completed).toBe(true);
  });

  it('404 si la leçon n’existe pas, 403 si elle n’est pas dans ses modules', async () => {
    expect((await readLessonRequest(999999)).body.message).toBe('Cette leçon est introuvable.');

    const [first] = await insertLessons();
    await pool.query('DELETE FROM module_class WHERE class_id = $1', [classId]);
    const res = await readLessonRequest(first);
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('Cette leçon ne fait pas partie de vos modules.');
    expect((await completeLessonRequest(first)).status).toBe(403);
  });
});

describe('vue étudiant : date de début des leçons', () => {
  it('403 avant la date de début, pour lire ou terminer la leçon', async () => {
    const lessonId = await insertLesson(moduleId, 'Leçon datée');
    await insertStartDate(classId, lessonId, '2999-12-12');
    expect((await readLessonRequest(lessonId)).status).toBe(403);
    expect((await completeLessonRequest(lessonId)).status).toBe(403);
  });

  it('200 quand la date de début est passée', async () => {
    const lessonId = await insertLesson(moduleId, 'Leçon datée');
    await insertStartDate(classId, lessonId, '2020-01-01');
    expect((await readLessonRequest(lessonId)).status).toBe(200);
  });

  it('200 si une autre classe de l’étudiant a déjà la leçon ouverte', async () => {
    const lessonId = await insertLesson(moduleId, 'Leçon datée');
    await insertStartDate(classId, lessonId, '2999-12-12');

    // Le même module dans une deuxième classe de l'étudiant, sans date : la leçon est ouverte
    const otherClass = await insertClass(teacher, 'TEST MODULES ETUDIANT 2');
    await enrollStudent(otherClass, student);
    await assignModule(otherClass, moduleId);
    expect((await readLessonRequest(lessonId)).status).toBe(200);
  });
});
