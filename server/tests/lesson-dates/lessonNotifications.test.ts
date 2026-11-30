import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { pool, insertTestUser, deleteTestUsers, deleteTestData, insertClass, insertModule, insertLesson, enrollStudent, assignModule, resetExamTables } from '../common.ts';
import { notifyAvailableLessons } from '../../src/features/lesson-dates/lessonNotifications.ts';

// Mail « nouvelle leçon disponible » : envoyé une seule fois, le jour où la leçon s'ouvre pour la classe.
// On ne veut pas envoyer de vrais mails : on donne à notifyAvailableLessons une fonction qui note
// seulement à qui le mail aurait été envoyé.

const teacher = 'test-prof-mails';
const student = 'test-etudiant-mails';
const studentEmail = 'etudiant-mails@corelab.test';

let classId: number;
let moduleId: number;
let sentTo: string[];

// Remplace sendEmail : garde l'adresse au lieu d'envoyer le mail
async function fakeSend(to: string) {
  sentTo.push(to);
}

// Le nombre de mails reçus par notre étudiant (la base de test peut contenir d'autres classes)
function mailsForStudent() {
  return sentTo.filter((email) => email === studentEmail).length;
}

beforeEach(async () => {
  await resetExamTables();
  await insertTestUser(teacher, 'teacher', 'prof-mails@corelab.test');
  await insertTestUser(student, 'student', studentEmail);
  await deleteTestData([teacher], [student]);

  classId = await insertClass(teacher, 'TEST MAILS');
  moduleId = await insertModule(teacher, 'Réseaux');
  await enrollStudent(classId, student);
  await assignModule(classId, moduleId);

  sentTo = [];
});

afterAll(async () => {
  await resetExamTables();
  await deleteTestData([teacher], [student]);
  await deleteTestUsers([teacher, student]);
  await pool.end();
});

describe('notifyAvailableLessons', () => {
  it('une leçon sans date : un mail, et pas de deuxième mail ensuite', async () => {
    await insertLesson(moduleId, 'Le modèle OSI');

    await notifyAvailableLessons(fakeSend);
    expect(mailsForStudent()).toBe(1);

    await notifyAvailableLessons(fakeSend);
    expect(mailsForStudent()).toBe(1);
  });

  it('une leçon avec une date à venir : pas de mail avant ce jour', async () => {
    const lessonId = await insertLesson(moduleId, 'TCP/IP');
    await pool.query(
      `INSERT INTO date_available (class_id, lesson_id, date_available) VALUES ($1, $2, now() + interval '3 days')`,
      [classId, lessonId]
    );

    await notifyAvailableLessons(fakeSend);
    expect(mailsForStudent()).toBe(0);

    // Le jour est arrivé
    await pool.query(`UPDATE date_available SET date_available = now() - interval '1 hour' WHERE lesson_id = $1`, [lessonId]);
    await notifyAvailableLessons(fakeSend);
    expect(mailsForStudent()).toBe(1);
  });
});
