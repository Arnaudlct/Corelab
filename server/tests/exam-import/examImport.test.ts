import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { pool, loginAs, insertTestUser, insertModule, insertLesson, resetExamTables } from '../common.ts';
import { rows, form, importExamRequest, statuses } from './examImport.helpers.ts';

// Import d'un QCM dans une leçon.

const owner = 'test-prof-import-qcm';
let lessonId: number;

const importExam = (body: object) => importExamRequest(lessonId, body);

beforeEach(async () => {
  await resetExamTables();
  await insertTestUser(owner, 'teacher', 'prof-import-qcm@corelab.test', 'Prof import QCM');
  lessonId = await insertLesson(await insertModule(owner, 'Web'), 'HTML');
  loginAs(owner, 'teacher');
});

// On vide les tables à la fin : un result_exam laissé en base bloquerait le nettoyage des autres tests (RESTRICT).
afterAll(async () => {
  await resetExamTables();
  await pool.end();
});

describe('accès', () => {
  it('403 pour un étudiant ou un admin', async () => {
    for (const role of ['student', 'admin']) {
      loginAs(`test-${role}`, role);
      expect((await importExam(form())).status).toBe(403);
    }
  });

  it('404 si la leçon n’existe pas', async () => {
    const res = await importExamRequest(9999, form());
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Leçon introuvable.');
  });

  it('403 si la leçon appartient au module d’un autre prof', async () => {
    loginAs('autre-prof', 'teacher');
    const res = await importExam(form());
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/autre professeur/);
    expect((await pool.query('SELECT count(*)::int AS n FROM exams')).rows[0]!.n).toBe(0);
  });
});

describe('formulaire et fichier', () => {
  it('400 avec un message précis', async () => {
    expect((await importExam(form(rows, { title: '' }))).body.message).toBe("Le titre de l'examen est obligatoire.");
    expect((await importExam(form(rows, { threshold: '101' }))).body.message).toMatch(/seuil de réussite/);
    expect((await importExam(form([]))).body.message).toBe('Le fichier ne contient aucune question.');
    expect((await importExam(form([{ intitule: 'Q ?', a: 'Oui', b: 'Non', reponses: 'A' }]))).body.message).toMatch(/En-tête attendu/);
  });
});

describe('import', () => {
  it('enregistre l’examen et renvoie le statut de chaque ligne', async () => {
    const res = await importExam(form());
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('2 questions importées.');
    expect(statuses(res)).toEqual(['imported', 'imported']);

    const choices = await pool.query(
      `SELECT c.choice, c.is_correct FROM mcq_choices c JOIN mcq_questions q USING (question_id)
        WHERE q.question_descr LIKE 'Quelles balises%' ORDER BY c.choice`,
    );
    expect(choices.rows).toEqual([
      { choice: 'A', is_correct: true },
      { choice: 'B', is_correct: true },
      { choice: 'C', is_correct: false },
      { choice: 'D', is_correct: false },
    ]);
  });

  it('tout ou rien : une seule ligne invalide et rien n’est enregistré', async () => {
    const res = await importExam(form([
      ...rows,
      { question: 'que signifie html ?', a: 'Oui', b: 'Non', reponses: 'A' },
      { question: '', a: 'Oui', b: 'Non', reponses: 'A' },
      { question: 'Q6 ?', a: 'Seul', b: '', reponses: 'A' },
      { question: 'Q7 ?', a: 'Oui', b: 'oui', reponses: 'A' },
      { question: 'Q8 ?', a: 'Oui', b: 'Non', reponses: '' },
      { question: 'Q9 ?', a: 'Oui', b: 'Non', reponses: 'C' },
    ]));
    expect(res.status).toBe(422);
    expect(res.body.message).toBe("5 lignes invalides à corriger : rien n'a été enregistré.");
    expect(statuses(res)).toEqual(['valid', 'valid', 'duplicate', 'invalid', 'invalid', 'invalid', 'invalid', 'invalid']);
    expect(res.body.datas[3]).toMatchObject({ line: 5, message: "L'intitulé de la question est manquant." });
    expect((await pool.query('SELECT count(*)::int AS n FROM exams')).rows[0]!.n).toBe(0);
  });

  it('utilise le vrai numéro de ligne envoyé par le front (lignes vides retirées)', async () => {
    const res = await importExam(form([
      { line: '2', question: 'Q1 ?', a: 'Oui', b: 'Non', reponses: 'A' },
      { line: '5', question: 'Q4 ?', a: 'Oui', b: 'Non', reponses: '' },
    ]));
    expect(res.status).toBe(422);
    expect(res.body.datas[1]).toMatchObject({ line: 5, status: 'invalid' });
  });

  it('une question en double ne bloque pas : elle est signalée et ignorée', async () => {
    const res = await importExam(form([...rows, { ...rows[0]!, question: 'que signifie html ?' }]));
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('2 questions importées, 1 en double ignorée.');
    expect(statuses(res)).toEqual(['imported', 'imported', 'duplicate']);
    expect(res.body.datas[2]).toMatchObject({ line: 4, message: 'Question en double (identique à la ligne 2) : elle a été ignorée.' });
    expect((await pool.query('SELECT count(*)::int AS n FROM mcq_questions')).rows[0]!.n).toBe(2);
  });

  it('garde la lettre de la colonne quand une case est vide au milieu', async () => {
    await importExam(form([{ question: 'Capitale de la France ?', a: 'Lyon', b: '', c: 'Paris', reponses: 'C' }]));
    const choices = await pool.query('SELECT choice, choice_descr, is_correct FROM mcq_choices ORDER BY choice');
    expect(choices.rows).toEqual([
      { choice: 'A', choice_descr: 'Lyon', is_correct: false },
      { choice: 'C', choice_descr: 'Paris', is_correct: true },
    ]);
  });

  it('accepte plusieurs écritures des réponses multiples', async () => {
    for (const reponses of ['A,C', 'A;C', 'A+C', 'A C', 'ac']) {
      await importExam(form([{ question: 'Q ?', a: 'Un', b: 'Deux', c: 'Trois', reponses }]));
      const correct = await pool.query('SELECT choice FROM mcq_choices WHERE is_correct ORDER BY choice');
      expect(correct.rows.map((r) => r.choice)).toEqual(['A', 'C']);
    }
  });

  it('un réimport invalide ne touche pas à l’examen existant', async () => {
    await importExam(form());
    const res = await importExam(form([{ question: 'Q ?', a: 'Seul', reponses: 'A' }], { title: 'HTML v2' }));
    expect(res.status).toBe(422);
    expect(res.body.message).toBe("1 ligne invalide à corriger : rien n'a été enregistré.");

    expect((await pool.query('SELECT exam_title FROM exams')).rows).toEqual([{ exam_title: 'HTML' }]);
    expect((await pool.query('SELECT count(*)::int AS n FROM mcq_questions')).rows[0]!.n).toBe(2);
  });

  it('un réimport remplace les questions et garde le même examen', async () => {
    await importExam(form());
    const first = await pool.query('SELECT exam_id FROM exams');

    const res = await importExam(form([rows[0]!], { title: 'HTML v2' }));
    expect(res.body.message).toBe('1 question importée.');

    const exam = await pool.query('SELECT exam_id, exam_title FROM exams');
    expect(exam.rows).toEqual([{ exam_id: first.rows[0]!.exam_id, exam_title: 'HTML v2' }]);
    expect((await pool.query('SELECT count(*)::int AS n FROM mcq_questions')).rows[0]!.n).toBe(1);
  });

  it('409 : un examen déjà passé par des étudiants ne peut plus être remplacé', async () => {
    await importExam(form());
    const exam = await pool.query('SELECT exam_id FROM exams');
    await pool.query('INSERT INTO result_exam (result, exam_id, user_id) VALUES (85, $1, $2)', [exam.rows[0]!.exam_id, owner]);

    const res = await importExam(form());
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Cet examen a déjà été passé par 1 étudiant : il ne peut plus être remplacé.');
  });
});
