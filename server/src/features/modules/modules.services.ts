import pool from '../../database/db.ts';
import type { CurrentUser, Module, ModuleInput } from './modules.types.ts';

export class ModuleNotFoundError extends Error {
  constructor() {
    super('Module introuvable');
  }
}

export class ModuleForbiddenError extends Error {
  constructor() {
    super("Vous n'avez pas le droit d'accéder à ce module");
  }
}

export class ModuleNotEmptyError extends Error {
  constructor() {
    super('Ce module contient des leçons : supprimez-les avant de supprimer le module');
  }
}

// Noms SQL -> noms renvoyés par l'API
const COLUMNS = `
  module_id    AS "id",
  module_title AS "title",
  description,
  created_by   AS "authorId"
`;

const isTeacher = (user: CurrentUser) => user.roles.includes('teacher');

// Un professeur peut consulter tous les modules
export async function listModules(user: CurrentUser): Promise<Module[]> {
  if (!isTeacher(user)) throw new ModuleForbiddenError();
  const result = await pool.query<Module>(
    `SELECT ${COLUMNS}, created_by = $1 AS "isOwner"
     FROM module ORDER BY module_id DESC`,
    [user.id]
  );
  return result.rows;
}

export async function getModule(id: number, user: CurrentUser): Promise<Module> {
  if (!isTeacher(user)) throw new ModuleForbiddenError();
  const result = await pool.query<Module>(
    `SELECT ${COLUMNS}, created_by = $2 AS "isOwner"
     FROM module WHERE module_id = $1`,
    [id, user.id]
  );
  if (!result.rows[0]) throw new ModuleNotFoundError();
  return result.rows[0];
}

// ... mais seul l'auteur peut le modifier ou le supprimer
async function getOwnedModule(id: number, user: CurrentUser): Promise<Module> {
  const module = await getModule(id, user);
  if (!module.isOwner) throw new ModuleForbiddenError();
  return module;
}

export async function createModule(input: ModuleInput, user: CurrentUser): Promise<Module> {
  if (!isTeacher(user)) throw new ModuleForbiddenError();
  const result = await pool.query<Module>(
    `INSERT INTO module (module_title, description, created_by)
     VALUES ($1, $2, $3)
     RETURNING ${COLUMNS}, true AS "isOwner"`,
    [input.title, input.description, user.id]
  );
   const module = result.rows[0];
  if (!module) throw new Error("L'insertion du module n'a renvoyé aucune ligne");
  return module;
}

export async function updateModule(id: number, input: ModuleInput, user: CurrentUser): Promise<Module> {
  await getOwnedModule(id, user);
  const result = await pool.query<Module>(
    `UPDATE module SET module_title = $1, description = $2
     WHERE module_id = $3
     RETURNING ${COLUMNS}, true AS "isOwner"`,
    [input.title, input.description, id]
  );
  if (!result.rows[0]) throw new ModuleNotFoundError();
  return result.rows[0];
}

export async function deleteModule(id: number, user: CurrentUser): Promise<void> {
  await getOwnedModule(id, user);


  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const lessons = await client.query('SELECT 1 FROM lessons WHERE module_id = $1 LIMIT 1', [id]);
    if (lessons.rowCount !== 0) {
      throw new ModuleNotEmptyError();
    }
    await client.query('DELETE FROM module_class WHERE module_id = $1', [id]);
    await client.query('DELETE FROM module WHERE module_id = $1', [id]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}