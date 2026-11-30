import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { pool, loginAs, insertTestUser, deleteTestUsers, insertClass, insertModule, deleteTestData } from '../common.ts';
import { listClassModulesRequest, addModuleRequest, removeModuleRequest } from './class.helpers.ts';

// Modules d'une classe (côté prof) : lister, attribuer, retirer.

const owner = 'test-prof-modules-classe';
const otherTeacher = 'test-autre-prof-modules-classe';
let classId: number;
let moduleId: number;

const list = () => listClassModulesRequest(classId);
const add = (moduleIdToAdd: unknown) => addModuleRequest(classId, moduleIdToAdd);
const remove = (moduleIdToRemove: unknown) => removeModuleRequest(classId, moduleIdToRemove);

beforeEach(async () => {
  await insertTestUser(owner, 'teacher', 'prof-modules-classe@corelab.test', 'Prof modules classe');
  await insertTestUser(otherTeacher, 'teacher', 'autre-prof-modules-classe@corelab.test', 'Autre prof modules classe');
  await deleteTestData([owner, otherTeacher]);
  classId = await insertClass(owner, 'TEST MODULES');
  moduleId = await insertModule(owner, 'Module de test');
  loginAs(owner, 'teacher');
});

afterAll(async () => {
  await deleteTestData([owner, otherTeacher]);
  await deleteTestUsers([owner, otherTeacher]);
  await pool.end();
});

describe('modules d’une classe', () => {
  it('attribue un module, le liste, puis le retire', async () => {
    expect((await list()).body.datas).toEqual([]);

    const added = await add(moduleId);
    expect(added.status).toBe(201);
    expect(added.body.message).toBe('Le module « Module de test » a été attribué à la classe.');
    expect((await list()).body.datas).toMatchObject([{ module_id: moduleId, module_title: 'Module de test' }]);

    const removed = await remove(moduleId);
    expect(removed.status).toBe(200);
    expect(removed.body.message).toBe('Le module a été retiré de la classe.');
    expect((await list()).body.datas).toEqual([]);
  });

  it('409 si le module est déjà attribué', async () => {
    await add(moduleId);
    const again = await add(moduleId);
    expect(again.status).toBe(409);
    expect(again.body.message).toBe('Ce module est déjà attribué à cette classe.');
  });

  it('400 sans module, 404 si le module n’existe pas ou n’est pas attribué', async () => {
    expect((await add('')).body).toEqual({ message: "Aucun module n'est sélectionné.", field: 'module' });
    expect((await add(999999)).body.message).toBe('Ce module est introuvable.');
    expect((await remove(moduleId)).body.message).toBe("Ce module n'est pas attribué à cette classe.");
  });

  it('403 : le module d’un autre prof ne peut pas être attribué', async () => {
    const otherModuleId = await insertModule(otherTeacher, 'Module d’un autre prof');
    expect((await add(otherModuleId)).status).toBe(403);
  });

  it('403 pour un autre prof, 403 pour un étudiant', async () => {
    loginAs('autre-prof', 'teacher');
    expect((await list()).status).toBe(403);
    expect((await add(moduleId)).body.message).toBe("Vous n'avez pas accès à cette classe.");

    loginAs('un-etudiant', 'student');
    expect((await list()).status).toBe(403);
  });
});
