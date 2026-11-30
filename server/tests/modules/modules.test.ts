import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app, pool, admin, teacher, student, beforeTest, afterTest, agentConnected } from '../common.ts';
import { userId, insertModuleFor } from './modules.helpers.ts';

beforeAll(async () => {
  await beforeTest();
});

afterAll(async () => {
  await afterTest();
});

beforeEach(async () => {
  await pool.query('DELETE FROM lessons');
  await pool.query('DELETE FROM module_class');
  await pool.query('DELETE FROM module');
});

describe('Accès', () => {
  it('refuse un visiteur non connecté (401)', async () => {
    const res = await request(app).get('/api/modules');
    expect(res.status).toBe(401);
  });

  it('refuse un étudiant (403)', async () => {
    const agent = await agentConnected(student.email, student.password);
    expect((await agent.get('/api/modules')).status).toBe(403);
  });

  it('refuse un admin (403)', async () => {
    const agent = await agentConnected(admin.email, admin.password);
    expect((await agent.get('/api/modules')).status).toBe(403);
    expect((await agent.post('/api/modules').send({ title: 'Réseau' })).status).toBe(403);
  });
});

describe('POST /api/modules', () => {
  it('crée un module au nom du professeur connecté (201)', async () => {
    const agent = await agentConnected(teacher.email, teacher.password);
    const res = await agent.post('/api/modules').send({ title: 'Réseau', description: 'OSI', authorId: 'pirate' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: 'Réseau', description: 'OSI', authorId: await userId(teacher.email), isOwner: true });
  });

  it('refuse un titre vide (400)', async () => {
    const agent = await agentConnected(teacher.email, teacher.password);
    const res = await agent.post('/api/modules').send({ title: '  ' });
    expect(res.status).toBe(400);
    expect(res.body.fields.title).toBeDefined();
  });
});

describe('GET /api/modules', () => {
  it('un prof voit tous les modules, et sait lesquels sont à lui', async () => {
    await insertModuleFor(admin.email, "Module d'un autre");
    const agent = await agentConnected(teacher.email, teacher.password);
    await agent.post('/api/modules').send({ title: 'Module prof' });

    const list = await agent.get('/api/modules');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(2);
    expect(list.body.find((m: { title: string }) => m.title === 'Module prof').isOwner).toBe(true);
    expect(list.body.find((m: { title: string }) => m.title === "Module d'un autre").isOwner).toBe(false);
  });

  it('un prof peut consulter le module d\'un autre (200)', async () => {
    const otherId = await insertModuleFor(admin.email, "Module d'un autre");
    const agent = await agentConnected(teacher.email, teacher.password);
    const res = await agent.get(`/api/modules/${otherId}`);
    expect(res.status).toBe(200);
    expect(res.body.isOwner).toBe(false);
  });
});

describe('PUT et DELETE /api/modules/:id', () => {
  it('l\'auteur peut modifier son module (200)', async () => {
    const agent = await agentConnected(teacher.email, teacher.password);
    const created = await agent.post('/api/modules').send({ title: 'Avant' });
    const res = await agent.put(`/api/modules/${created.body.id}`).send({ title: 'Après', description: '' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Après', description: null });
  });

  it('un prof ne peut pas toucher au module d\'un autre (403)', async () => {
    const otherId = await insertModuleFor(admin.email, "Module d'un autre");
    const agent = await agentConnected(teacher.email, teacher.password);

    expect((await agent.put(`/api/modules/${otherId}`).send({ title: 'X' })).status).toBe(403);
    expect((await agent.delete(`/api/modules/${otherId}`)).status).toBe(403);
  });

  it('l\'auteur peut supprimer son module (204)', async () => {
    const agent = await agentConnected(teacher.email, teacher.password);
    const created = await agent.post('/api/modules').send({ title: 'Réseau' });

    expect((await agent.delete(`/api/modules/${created.body.id}`)).status).toBe(204);
    expect((await agent.get(`/api/modules/${created.body.id}`)).status).toBe(404);
  });

  it('refuse de supprimer un module qui a des leçons (409)', async () => {
    const agent = await agentConnected(teacher.email, teacher.password);
    const created = await agent.post('/api/modules').send({ title: 'Avec leçons' });
    await pool.query(
      'INSERT INTO lessons (lesson_title, lesson_content, module_id) VALUES ($1, $2, $3)',
      ['Intro', '<p>Test</p>', created.body.id]
    );

    expect((await agent.delete(`/api/modules/${created.body.id}`)).status).toBe(409);
    expect((await agent.get(`/api/modules/${created.body.id}`)).status).toBe(200);
  });

  it('404 si le module n\'existe pas, 400 si l\'id est invalide', async () => {
    const agent = await agentConnected(teacher.email, teacher.password);
    expect((await agent.get('/api/modules/99999')).status).toBe(404);
    expect((await agent.get('/api/modules/abc')).status).toBe(400);
  });
});
