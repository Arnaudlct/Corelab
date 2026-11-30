import type {ModuleInput} from './modules.types.ts';

export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 2000;

type ValidationResult =
  | { ok: true; data: ModuleInput }
  | { ok: false; fields: Record<string, string> };

export function validateModuleInput(body: unknown): ValidationResult {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, fields: { body: 'Corps de requête invalide' } };
  }

  const { title, description } = body as Record<string, unknown>;
  const fields: Record<string, string> = {};

  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  if (!cleanTitle) {
    fields.title = 'Le titre est obligatoire';
  } else if (cleanTitle.length > TITLE_MAX) {
    fields.title = `Le titre ne doit pas dépasser ${TITLE_MAX} caractères`;
  }

  let cleanDescription: string | null = null;
  if (description !== undefined && description !== null) {
    if (typeof description !== 'string') {
      fields.description = 'La description doit être un texte';
    } else if (description.trim().length > DESCRIPTION_MAX) {
      fields.description = `La description ne doit pas dépasser ${DESCRIPTION_MAX} caractères`;
    } else {
      cleanDescription = description.trim() || null;
    }
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields };
  }
  return { ok: true, data: { title: cleanTitle, description: cleanDescription } };
}

export function parseModuleId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}