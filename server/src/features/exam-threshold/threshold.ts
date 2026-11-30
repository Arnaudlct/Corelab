// Règles du seuil de réussite, en TypeScript pur (aucune dépendance) :
// note en pourcentage, réussite ou échec. Le seuil lui-même est choisi à l'import du QCM
// et peut être changé ensuite par le prof (thresholdUpdate.ts) : exams.threshold, un entier de 0 à 100.

// Score en pourcentage entier, comme la colonne result_exam.result.
// Arrondi vers le bas : 13 bonnes réponses sur 20 donnent 65 %, jamais 66 %.
// Un étudiant ne peut donc pas atteindre le seuil grâce à un arrondi.
export function scorePercent(correct: number, total: number): number {
  if (!Number.isInteger(total) || total <= 0) throw new RangeError('Le nombre de questions doit être un entier positif.');
  if (!Number.isInteger(correct) || correct < 0 || correct > total) {
    throw new RangeError('Le nombre de bonnes réponses doit être un entier entre 0 et le nombre de questions.');
  }
  return Math.floor((correct * 100) / total);
}

// L'étudiant réussit s'il atteint le seuil : 70 % avec un seuil de 70, c'est réussi.
export function isPassed(score: number, threshold: number): boolean {
  return score >= threshold;
}

// Nombre minimal de bonnes réponses pour réussir, pour l'afficher à l'étudiant
// avant l'examen (« il faut 14 bonnes réponses sur 20 »).
export function minCorrectAnswers(threshold: number, total: number): number {
  if (!Number.isInteger(total) || total <= 0) return 0;
  return Math.ceil((threshold * total) / 100);
}
