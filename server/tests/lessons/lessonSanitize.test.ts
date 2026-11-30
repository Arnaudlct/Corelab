import { describe, it, expect } from 'vitest';
import { cleanHtml, extractTitle } from '../../src/features/lessons/lessons.sanitize.ts';

// Nettoyage du HTML d'une leçon importée et lecture du <title> de la page

describe('cleanHtml', () => {
  it('garde la mise en forme', () => {
    expect(cleanHtml('<h1>OSI</h1><p>Le <strong>modèle</strong></p>')).toBe('<h1>OSI</h1><p>Le <strong>modèle</strong></p>');
  });

  it('retire les scripts et les attributs dangereux', () => {
    const result = cleanHtml('<p onclick="alert(1)">Texte</p><script>alert(2)</script><iframe src="x"></iframe>');
    expect(result).toBe('<p>Texte</p>');
  });

  it('garde les images avec src et alt seulement', () => {
    expect(cleanHtml('<img src="https://exemple.fr/a.png" alt="schéma" onerror="x()">'))
      .toBe('<img src="https://exemple.fr/a.png" alt="schéma" />');
  });

  it('ne garde pas le texte du <title>', () => {
    expect(cleanHtml('<html><head><title>Mon cours</title></head><body><p>Contenu</p></body></html>'))
      .toBe('<p>Contenu</p>');
  });
});

describe('extractTitle', () => {
  it('lit le titre de la page', () => {
    expect(extractTitle('<title> Le modèle OSI </title>')).toBe('Le modèle OSI');
    expect(extractTitle('<p>Pas de titre</p>')).toBeNull();
  });
});
