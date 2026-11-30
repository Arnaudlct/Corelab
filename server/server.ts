import app from './app.ts';
import { startLessonNotifications } from './src/features/lesson-dates/lessonNotifications.ts';   // temporaire

const port = 3001;

app.listen(port, () => {
    console.log(`Listening on port: ${port}`);
    // Au démarrage, puis toutes les heures : mail aux étudiants quand une leçon s'ouvre pour leur classe
    startLessonNotifications();
})
