import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { app, pool } from '../common.ts';
import {
  loginAsRole, routesEmail as email, deleteRoutesUsers,
  registerStudentRequest, importStudentsRequest, listStudentsRequest, listTeachersRequest,
} from './users.helpers.ts';

// Gestion des étudiants (inscription, import CSV, liste) et liste des profs :
// on vérifie seulement les codes de statut.

beforeEach(async () => {
  await deleteRoutesUsers();
  loginAsRole('teacher');
});

afterAll(async () => {
  await deleteRoutesUsers();
  await pool.end();
});

describe('accès', () => {
  it('401 sans session (vrai requireAuth)', async () => {
    expect((await request(app).get('/api/students/list')).status).toBe(401);
    expect((await request(app).get('/api/teachers/list')).status).toBe(401);
  });

  it('403 pour un étudiant ou un admin sur les routes étudiants', async () => {
    for (const role of ['student', 'admin']) {
      loginAsRole(role);
      expect((await listStudentsRequest()).status).toBe(403);
      expect((await registerStudentRequest({ name: 'X', email: email('x') })).status).toBe(403);
      expect((await importStudentsRequest([{ name: 'X', email: email('x') }])).status).toBe(403);
    }
  });
});

describe('POST /api/students/inscription', () => {
  it('201 : compte étudiant créé', async () => {
    expect((await registerStudentRequest({ name: 'Jean Dupont', email: email('jean') })).status).toBe(201);
  });

  it('400 : nom manquant, email manquant, email invalide', async () => {
    expect((await registerStudentRequest({ name: '', email: email('jean') })).status).toBe(400);
    expect((await registerStudentRequest({ name: 'Jean Dupont', email: '' })).status).toBe(400);
    expect((await registerStudentRequest({ name: 'Jean Dupont', email: 'pas-un-email' })).status).toBe(400);
  });

  it('409 : un compte existe déjà avec cet email', async () => {
    await registerStudentRequest({ name: 'Jean Dupont', email: email('jean') });
    expect((await registerStudentRequest({ name: 'Jean Dupont', email: email('jean') })).status).toBe(409);
  });
});

describe('POST /api/students/import', () => {
  it('201 : au moins un compte créé', async () => {
    expect((await importStudentsRequest([{ name: 'Alice', email: email('alice') }, { name: 'Bob', email: email('bob') }])).status).toBe(201);
  });

  it('200 : aucun compte créé (tous déjà inscrits ou invalides)', async () => {
    await importStudentsRequest([{ name: 'Alice', email: email('alice') }]);
    expect((await importStudentsRequest([{ name: 'Alice', email: email('alice') }, { name: '', email: 'invalide' }])).status).toBe(200);
  });

  it('400 : fichier vide ou qui n’est pas une liste', async () => {
    expect((await importStudentsRequest([])).status).toBe(400);
    expect((await importStudentsRequest({ name: 'Alice', email: email('alice') })).status).toBe(400);
  });

  it('400 : plus de 200 lignes', async () => {
    const rows = Array.from({ length: 201 }, (_, i) => ({ name: `Étudiant ${i}`, email: email(`etudiant${i}`) }));
    expect((await importStudentsRequest(rows)).status).toBe(400);
  });
});

describe('GET /api/students/list', () => {
  it('200 : la liste des étudiants', async () => {
    expect((await listStudentsRequest()).status).toBe(200);
  });
});

describe('GET /api/teachers/list', () => {
  it('200 pour un admin', async () => {
    loginAsRole('admin');
    expect((await listTeachersRequest()).status).toBe(200);
  });

  it('403 pour un prof ou un étudiant', async () => {
    for (const role of ['teacher', 'student']) {
      loginAsRole(role);
      expect((await listTeachersRequest()).status).toBe(403);
    }
  });
});
