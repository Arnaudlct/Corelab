import pool from "../../database/db.ts";
import sendEmail from "../../lib/email.ts";

// Mail « nouvelle leçon disponible » envoyé aux étudiants d'une classe, le jour où la leçon s'ouvre pour eux.
// Une leçon est ouverte pour une classe si son module est attribué à la classe et que :
//   - la leçon n'a pas de date de début pour cette classe (date_available), ou
//   - sa date de début est passée.
// Le serveur vérifie toutes les heures (et au démarrage). La table lesson_notification retient les mails déjà envoyés,
// pour qu'un étudiant ne reçoive le mail qu'une fois par leçon.
//
// Fichier TEMPORAIRE, avec les dates de début (lessonDates.ts).

const ONE_HOUR = 60 * 60 * 1000;   // en millisecondes

// Les leçons ouvertes pour une classe, dont le mail n'a pas encore été envoyé
async function lessonsToNotify() {
    const result = await pool.query(
        `SELECT mc.class_id, l.lesson_id, l.lesson_title, m.module_title
         FROM module_class mc
         JOIN lessons l ON l.module_id = mc.module_id
         JOIN module m ON m.module_id = mc.module_id
         LEFT JOIN date_available d ON d.class_id = mc.class_id AND d.lesson_id = l.lesson_id
         LEFT JOIN lesson_notification n ON n.class_id = mc.class_id AND n.lesson_id = l.lesson_id
         WHERE (d.date_available IS NULL OR d.date_available <= now())
           AND n.lesson_id IS NULL
         ORDER BY mc.class_id, l.lesson_id`
    );
    return result.rows;
}

// Le texte du mail (en HTML, comme le mail de mot de passe)
function emailText(studentName: string, lessonTitle: string, moduleTitle: string, lessonId: number) {
    const link = `${process.env.CLIENT_ORIGIN ?? "http://localhost:5173"}/student/lessons/${lessonId}`;
    return `<p>Bonjour ${studentName},</p>
<p>Une nouvelle leçon est disponible dans le module <strong>${moduleTitle}</strong> : <strong>${lessonTitle}</strong>.</p>
<p><a href="${link}">Ouvrir la leçon</a></p>
<p>L'équipe CoreLab</p>`;
}

// Envoie les mails de toutes les leçons qui viennent de s'ouvrir.
// send : la fonction qui envoie un mail (sendEmail ; les tests en donnent une autre pour ne pas envoyer de vrais mails).
// Renvoie le nombre de mails envoyés.
export async function notifyAvailableLessons(send = sendEmail): Promise<number> {
    const lessons = await lessonsToNotify();
    let sentCount = 0;

    for (const lesson of lessons) {
        // Les étudiants de la classe (table "user" de Better Auth)
        const students = await pool.query(
            `SELECT u.name, u.email
             FROM users_class uc
             JOIN "user" u ON u.id = uc.user_id
             WHERE uc.class_id = $1 AND u.role = 'student'`,
            [lesson.class_id]
        );

        for (const student of students.rows) {
            try {
                await send(
                    student.email,
                    `Nouvelle leçon disponible : ${lesson.lesson_title}`,
                    emailText(student.name, lesson.lesson_title, lesson.module_title, lesson.lesson_id)
                );
                sentCount++;
            } catch (e) {
                // Un mail qui ne part pas ne bloque pas les autres
                console.error(`Mail non envoyé à ${student.email} :`, e);
            }
        }

        // On retient que cette leçon a été annoncée à cette classe : pas de deuxième mail
        await pool.query(
            `INSERT INTO lesson_notification (class_id, lesson_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [lesson.class_id, lesson.lesson_id]
        );
    }

    return sentCount;
}

// Lancée au démarrage du serveur (server.ts) : une vérification tout de suite, puis toutes les heures
export function startLessonNotifications() {
    async function check() {
        try {
            const count = await notifyAvailableLessons();
            if (count > 0) console.log(`${count} mail(s) « nouvelle leçon » envoyé(s).`);
        } catch (e) {
            console.error("Vérification des nouvelles leçons impossible :", e);
        }
    }

    void check();
    setInterval(check, ONE_HOUR);
}
