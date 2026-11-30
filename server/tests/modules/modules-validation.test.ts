import { describe, it, expect } from 'vitest';
import { validateModuleInput, parseModuleId, TITLE_MAX, DESCRIPTION_MAX } from '../../src/features/modules/modules.validation.ts';

describe('validateModuleInput', () => {
  it('accepte un module valide et retire les espaces', () => {
    expect(validateModuleInput({ title: '  Réseau  ', description: ' OSI ' }))
      .toEqual({ ok: true, data: { title: 'Réseau', description: 'OSI' } });
  });

  it('met la description à null si elle est absente ou vide', () => {
    expect(validateModuleInput({ title: 'Réseau' }))
      .toEqual({ ok: true, data: { title: 'Réseau', description: null } });
    expect(validateModuleInput({ title: 'Réseau', description: '   ' }))
      .toEqual({ ok: true, data: { title: 'Réseau', description: null } });
  });

  it('refuse un titre absent, vide ou qui n\'est pas un texte', () => {
    for (const title of [undefined, '', '   ', 42]) {
      const result = validateModuleInput({ title });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fields.title).toBeDefined();
    }
  });

  it('respecte les longueurs maximales', () => {
    expect(validateModuleInput({ title: 'a'.repeat(TITLE_MAX) }).ok).toBe(true);
    expect(validateModuleInput({ title: 'a'.repeat(TITLE_MAX + 1) }).ok).toBe(false);
    expect(validateModuleInput({ title: 'Réseau', description: 'a'.repeat(DESCRIPTION_MAX + 1) }).ok).toBe(false);
  });

  it('renvoie toutes les erreurs en même temps', () => {
    const result = validateModuleInput({ title: '', description: 12 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.fields).sort()).toEqual(['description', 'title']);
  });

  it('refuse un corps qui n\'est pas un objet', () => {
    expect(validateModuleInput(null).ok).toBe(false);
    expect(validateModuleInput('Réseau').ok).toBe(false);
  });
});

describe('parseModuleId', () => {
  it('accepte un entier positif', () => {
    expect(parseModuleId('4')).toBe(4);
  });

  it('refuse le reste', () => {
    for (const raw of ['abc', '4.5', '-1', '0', '', '1e3']) {
      expect(parseModuleId(raw)).toBeNull();
    }
  });
});