import { describe, it, expect } from 'vitest';
import { isPassed, minCorrectAnswers, scorePercent } from '../../src/features/exam-threshold/threshold.ts';

describe('scorePercent', () => {
  it('calcule un pourcentage entier, arrondi vers le bas', () => {
    expect(scorePercent(7, 10)).toBe(70);
    expect(scorePercent(2, 3)).toBe(66);
    expect(scorePercent(13, 20)).toBe(65);
    expect(scorePercent(0, 4)).toBe(0);
    expect(scorePercent(4, 4)).toBe(100);
  });

  it('refuse des nombres incohérents', () => {
    expect(() => scorePercent(1, 0)).toThrow(RangeError);
    expect(() => scorePercent(5, 4)).toThrow(RangeError);
    expect(() => scorePercent(-1, 4)).toThrow(RangeError);
    expect(() => scorePercent(1.5, 4)).toThrow(RangeError);
  });
});

describe('isPassed', () => {
  it('réussi si la note atteint le seuil, seuil compris', () => {
    expect(isPassed(70, 70)).toBe(true);
    expect(isPassed(69, 70)).toBe(false);
    expect(isPassed(100, 70)).toBe(true);
    expect(isPassed(0, 0)).toBe(true);
  });

  it('un arrondi ne fait jamais passer le seuil', () => {
    // 2 bonnes réponses sur 3 = 66,67 %, ce n'est pas 67 %.
    expect(isPassed(scorePercent(2, 3), 67)).toBe(false);
  });
});

describe('minCorrectAnswers', () => {
  it('donne le nombre minimal de bonnes réponses, cohérent avec scorePercent', () => {
    expect(minCorrectAnswers(70, 20)).toBe(14);
    expect(minCorrectAnswers(67, 3)).toBe(3);
    expect(minCorrectAnswers(0, 10)).toBe(0);
    expect(minCorrectAnswers(100, 10)).toBe(10);
    expect(minCorrectAnswers(70, 0)).toBe(0);
  });

  it('pour tous les seuils et toutes les tailles, ce minimum réussit et un de moins échoue', () => {
    for (let total = 1; total <= 100; total++) {
      for (let threshold = 0; threshold <= 100; threshold++) {
        const min = minCorrectAnswers(threshold, total);
        expect(isPassed(scorePercent(min, total), threshold)).toBe(true);
        if (min > 0) expect(isPassed(scorePercent(min - 1, total), threshold)).toBe(false);
      }
    }
  });
});
