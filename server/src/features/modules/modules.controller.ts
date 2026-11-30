import type { Request, Response } from 'express';
import * as service from './modules.services.ts';
import { ModuleForbiddenError, ModuleNotEmptyError, ModuleNotFoundError } from './modules.services.ts';
import { parseModuleId, validateModuleInput } from './modules.validation.ts';
import type { CurrentUser } from './modules.types.ts';

// requireAuth (middleware de l'équipe) range la session Better Auth dans res.locals.session
function currentUser(res: Response): CurrentUser {
  const session = res.locals.session;
  if (!session) throw new Error('requireAuth manquant sur cette route');
  return { id: session.user.id, roles: session.user.role ? [session.user.role] : [] };
}

// Erreurs métier -> code HTTP. Le reste remonte au gestionnaire global (500)
function handleError(err: unknown, res: Response): void {
  if (err instanceof ModuleNotFoundError) {
    res.status(404).json({ error: err.message });
  } else if (err instanceof ModuleForbiddenError) {
    res.status(403).json({ error: err.message });
  } else if (err instanceof ModuleNotEmptyError) {
    res.status(409).json({ error: err.message });
  } else {
    throw err;
  }
}

function readId(req: Request<{ id: string }>, res: Response): number | null {
  const id = parseModuleId(req.params.id);
  if (id === null) {
    res.status(400).json({ error: 'Identifiant de module invalide' });
  }
  return id;
}

export async function list(req: Request, res: Response): Promise<void> {
  try {
    res.json(await service.listModules(currentUser(res)));
  } catch (err) {
    handleError(err, res);
  }
}

export async function getOne(req: Request<{ id: string }>, res: Response): Promise<void> {
  const id = readId(req, res);
  if (id === null) return;
  try {
    res.json(await service.getModule(id, currentUser(res)));
  } catch (err) {
    handleError(err, res);
  }
}

export async function create(req: Request, res: Response): Promise<void> {
  const validation = validateModuleInput(req.body);
  if (!validation.ok) {
    res.status(400).json({ error: 'Données invalides', fields: validation.fields });
    return;
  }
  try {
    res.status(201).json(await service.createModule(validation.data, currentUser(res)));
  } catch (err) {
    handleError(err, res);
  }
}

export async function update(req: Request<{ id: string }>, res: Response): Promise<void> {
  const id = readId(req, res);
  if (id === null) return;
  const validation = validateModuleInput(req.body);
  if (!validation.ok) {
    res.status(400).json({ error: 'Données invalides', fields: validation.fields });
    return;
  }
  try {
    res.json(await service.updateModule(id, validation.data, currentUser(res)));
  } catch (err) {
    handleError(err, res);
  }
}

export async function remove(req: Request<{ id: string }>, res: Response): Promise<void> {
  const id = readId(req, res);
  if (id === null) return;
  try {
    await service.deleteModule(id, currentUser(res));
    res.status(204).send();
  } catch (err) {
    handleError(err, res);
  }
}