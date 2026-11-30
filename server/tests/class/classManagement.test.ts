import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { app, pool, loginAs, insertTestUser, deleteTestUsers, insertClass, enrollStudent, deleteTestData } from '../common.ts';
import {
  createClassRequest, listClassesRequest, getClassRequest, modifyClassRequest,
  listClassStudentsRequest, enrollStudentRequest, unenrollStudentRequest, studentClassesRequest,
} from './class.helpers.ts';

// Gestion des classes : on vérifie seulement les codes de statut.

const teacher = 'test-prof-classes';
const otherTeacher = 'test-autre-prof-classes';
const student = 'test-etudiant-classes';
const otherStudent = 'test-autre-etudiant-classes';

let classId: number;

beforeEach(async () => {
  await insertTestUser(teacher, 'teacher', 'prof-classes@corelab.test');
  await insertTestUser(otherTeacher, 'teacher', 'autre-prof-classes@corelab.test');
  await insertTestUser(student, 'student', 'etudiant-classes@corelab.test');
  await insertTestUser(otherStudent, 'student', 'autre-etudiant-classes@corelab.test');
  await deleteTestData([teacher, otherTeacher], [student, otherStudent]);

  // Une classe du prof, avec un étudiant inscrit
  classId = await insertClass(teacher, 'TEST CLASSE', 'Description');
  await enrollStudent(classId, student);

  loginAs(teacher, 'teacher');
});

afterAll(async () => {
  await deleteTestData([teacher, otherTeacher], [student, otherStudent]);
  await deleteTestUsers([teacher, otherTeacher, student, otherStudent]);
  await pool.end();
});

describe('accès', () => {
  it('401 sans session (vrai requireAuth)', async () => {
    expect((await request(app).get('/api/class/Management/list')).status).toBe(401);
  });

  it('403 pour un étudiant sur les routes prof', async () => {
    loginAs(student, 'student');
    expect((await listClassesRequest()).status).toBe(403);
    expect((await createClassRequest('X')).status).toBe(403);
  });

  it('403 pour un prof sur la route étudiant', async () => {
    expect((await studentClassesRequest()).status).toBe(403);
  });
});

describe('POST /creation', () => {
  it('201 : classe créée', async () => {
    expect((await createClassRequest('NOUVELLE')).status).toBe(201);
  });

  it('400 : titre de plus de 75 caractères', async () => {
    expect((await createClassRequest('T'.repeat(76))).status).toBe(400);
  });
});

describe('GET /list', () => {
  it('200 : les classes du prof', async () => {
    expect((await listClassesRequest()).status).toBe(200);
  });
});

describe('GET /list/:id', () => {
  it('200 : sa classe', async () => {
    expect((await getClassRequest(classId)).status).toBe(200);
  });

  it('403 : la classe d’un autre prof', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await getClassRequest(classId)).status).toBe(403);
  });

  it('404 : classe inexistante, 400 : identifiant invalide', async () => {
    expect((await getClassRequest(999999)).status).toBe(404);
    expect((await getClassRequest('abc')).status).toBe(400);
  });
});

describe('GET /listStudent/:id', () => {
  it('200 : les étudiants de sa classe', async () => {
    expect((await listClassStudentsRequest(classId)).status).toBe(200);
  });

  it('403 : la classe d’un autre prof', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await listClassStudentsRequest(classId)).status).toBe(403);
  });
});

describe('POST /studentregistration', () => {
  it('201 : étudiant inscrit', async () => {
    expect((await enrollStudentRequest(classId, otherStudent)).status).toBe(201);
  });

  it('409 : étudiant déjà inscrit', async () => {
    expect((await enrollStudentRequest(classId, student)).status).toBe(409);
  });

  it('404 : étudiant introuvable, 404 : classe introuvable', async () => {
    expect((await enrollStudentRequest(classId, 'etudiant-qui-n-existe-pas')).status).toBe(404);
    expect((await enrollStudentRequest(999999, otherStudent)).status).toBe(404);
  });

  it('400 : un prof ne peut pas être inscrit comme étudiant', async () => {
    expect((await enrollStudentRequest(classId, otherTeacher)).status).toBe(400);
  });

  it('403 : la classe d’un autre prof', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await enrollStudentRequest(classId, otherStudent)).status).toBe(403);
  });
});

describe('DELETE /delete', () => {
  it('200 : étudiant désinscrit', async () => {
    expect((await unenrollStudentRequest(classId, student)).status).toBe(200);
  });

  it('404 : étudiant pas inscrit dans la classe', async () => {
    expect((await unenrollStudentRequest(classId, otherStudent)).status).toBe(404);
  });

  it('403 : la classe d’un autre prof', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await unenrollStudentRequest(classId, student)).status).toBe(403);
  });
});

describe('PUT /modify/:id', () => {
  it('200 : classe modifiée', async () => {
    expect((await modifyClassRequest(classId)).status).toBe(200);
  });

  it('400 : titre de plus de 75 caractères', async () => {
    expect((await modifyClassRequest(classId, 'T'.repeat(76))).status).toBe(400);
  });

  it('404 : classe inexistante', async () => {
    expect((await modifyClassRequest(999999)).status).toBe(404);
  });

  it('403 : la classe d’un autre prof', async () => {
    loginAs(otherTeacher, 'teacher');
    expect((await modifyClassRequest(classId)).status).toBe(403);
  });
});

describe('GET /student/list', () => {
  it('200 : les classes de l’étudiant', async () => {
    loginAs(student, 'student');
    expect((await studentClassesRequest()).status).toBe(200);
  });
});
