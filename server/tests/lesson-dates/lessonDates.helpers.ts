// Fonctions utilisées par les tests du dossier lesson-dates/ (dates de début des leçons par classe, côté prof)
import request from "supertest";
import { appWithSession } from "../common.ts";
import routeLessonDates from "../../src/features/lesson-dates/lessonDates.route.ts";

// Les routes des dates de début, avec la fausse session (loginAs)
export function lessonDatesApi() {
    return request(appWithSession(['/api/lesson-dates', routeLessonDates]));
}

export const createDateRequest = (classId: unknown, lessonId: unknown, body: object) =>
    lessonDatesApi().post(`/api/lesson-dates/class/${classId}/lesson/${lessonId}`).send(body);

export const updateDateRequest = (classId: unknown, lessonId: unknown, body: object) =>
    lessonDatesApi().put(`/api/lesson-dates/class/${classId}/lesson/${lessonId}`).send(body);

export const deleteDateRequest = (classId: unknown, lessonId: unknown) =>
    lessonDatesApi().delete(`/api/lesson-dates/class/${classId}/lesson/${lessonId}`);
