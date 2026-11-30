// Fonctions et données utilisées par les tests du dossier exam-import/
import request from "supertest";
import { appWithSession } from "../common.ts";
import routeExamImport from "../../src/features/exam-import/examImport.route.ts";

// Lignes telles que le front les envoie après Papa.parse (en-têtes en minuscules)
export const rows = [
    { question: 'Que signifie HTML ?', a: 'HyperText Markup Language', b: 'High Tech Modern Language', c: 'Home Tool Markup Language', d: '', reponses: 'A' },
    { question: 'Quelles balises servent à créer une liste ?', a: '<ul>', b: '<ol>', c: '<list>', d: '<li-group>', reponses: 'A,B' },
];

// Le corps de la requête : titre, seuil et lignes du fichier (on peut remplacer une partie avec extra)
export const form = (questions: object[] = rows, extra: object = {}) =>
    ({ title: 'HTML', threshold: '70', questions, ...extra });

// Importer un QCM dans une leçon, avec la fausse session (loginAs)
export const importExamRequest = (lessonId: unknown, body: object) =>
    request(appWithSession(['/api/exam-import', routeExamImport])).post(`/api/exam-import/lessons/${lessonId}`).send(body);

// Le statut de chaque ligne renvoyé par le serveur : ['imported', 'invalid', ...]
export const statuses = (res: { body: { datas: { status: string }[] } }) =>
    res.body.datas.map((row) => row.status);
