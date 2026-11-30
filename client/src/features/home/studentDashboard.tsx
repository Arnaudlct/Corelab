import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Trophy, Target, AlertTriangle, Users, ArrowRight, RotateCcw, Loader2 } from "lucide-react";
import { listStudentModules, isLessonValidated, type studentModule } from "../../api/studentModules";
import { listStudentClass, type classes } from "../../api/class";

// Le tableau de bord de l'étudiant (page d'accueil « / »).
// Quatre cartes : ma progression, la prochaine leçon à faire, les QCM ratés et mes classes.
// Tout vient des routes déjà utilisées par « Mes modules » et « Mes classes » : rien de nouveau côté serveur.

function plural(count : number, word : string) {
    return `${count} ${word}${count > 1 ? "s" : ""}`;
}

function StudentDashboard() {
    const [modules, setModules] = useState<Array<studentModule>>([]);
    const [myClasses, setMyClasses] = useState<Array<classes>>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        // Les deux listes en même temps : on attend les deux réponses
        Promise.all([listStudentModules(), listStudentClass()]).then(([modulesResult, classesResult]) => {
            if (cancelled) return;
            if (modulesResult.ok) {
                setModules(modulesResult.datas);
            } else {
                setError(modulesResult.message);
            }
            if (classesResult.ok) {
                setMyClasses(classesResult.datas);
            } else {
                setError(classesResult.message);
            }
            setLoading(false);
        });
        return () => { cancelled = true; };
    }, []);

    if (loading) {
        return <p className="dashboard__loading"><Loader2 className="spin" />Chargement du tableau de bord...</p>;
    }

    // Toutes les leçons de tous les modules, avec le titre de leur module
    const allLessons = modules.flatMap((module) => module.lessons.map((lesson) => ({ ...lesson, moduleTitle: module.module_title })));

    // Ma progression : les leçons validées sur le total
    const doneLessons = allLessons.filter((lesson) => isLessonValidated(lesson, lesson.has_exam)).length;
    const percent = allLessons.length === 0 ? 0 : Math.round((doneLessons / allLessons.length) * 100);

    // La prochaine leçon à faire : la première débloquée qui n'est pas encore validée
    const nextLesson = allLessons.find((lesson) => lesson.unlocked && !isLessonValidated(lesson, lesson.has_exam));

    // Les QCM ratés : passés sans être réussis
    const failedLessons = allLessons.filter((lesson) => lesson.exam_failed);

    return (
        <div className="dashboard">
            {error && <p role="alert" className="message message--error dashboard__wide">{error}</p>}

            {/* Ma progression */}
            <div className="sideCard">
                <h2><Trophy size={18} aria-hidden="true" />Ma progression</h2>
                <p className="sideCard__percent">{percent}<small>%</small></p>
                <div className="progressBar progressBar--large" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Progression globale">
                    <div className="progressBar__fill" style={{ width: `${percent}%` }} />
                </div>
                <p className="sideCard__hint">{doneLessons} sur {plural(allLessons.length, "leçon")} terminée{doneLessons > 1 ? "s" : ""}</p>
                <Link to="/student/modules" className="dashboard__link">Voir mes modules <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>

            {/* À suivre ensuite */}
            <div className="sideCard">
                <h2><Target size={18} aria-hidden="true" />À suivre ensuite</h2>
                {nextLesson ? (
                    <Link to={`/student/lessons/${nextLesson.lesson_id}`} className="nextLesson">
                        <span className="nextLesson__module">{nextLesson.moduleTitle}</span>
                        <strong>{nextLesson.lesson_title}</strong>
                        {nextLesson.summary && <p>{nextLesson.summary}</p>}
                        <span className="nextLesson__cta">{nextLesson.completed ? "Passer le QCM" : "Commencer la leçon"} <ArrowRight size={16} aria-hidden="true" /></span>
                    </Link>
                ) : (
                    <p className="sideCard__hint">
                        {allLessons.length === 0 ? "Aucune leçon à suivre pour le moment." : "Bravo, vous avez terminé toutes vos leçons ouvertes !"}
                    </p>
                )}
            </div>

            {/* QCM ratés */}
            <div className={`sideCard ${failedLessons.length > 0 ? "dashboard__failed" : ""}`}>
                <h2><AlertTriangle size={18} aria-hidden="true" />QCM ratés</h2>
                {failedLessons.length === 0 ? (
                    <p className="sideCard__hint">Aucun QCM raté. Continuez comme ça !</p>
                ) : (
                    <ul className="dashboard__list">
                        {failedLessons.map((lesson) => (
                            <li key={lesson.lesson_id}>
                                <div>
                                    <span className="nextLesson__module">{lesson.moduleTitle}</span>
                                    <strong>{lesson.lesson_title}</strong>
                                </div>
                                <Link to={`/student/lessons/${lesson.lesson_id}/exam`} className="btn btn-primary dashboard__retry">
                                    <RotateCcw size={16} aria-hidden="true" />Réessayer
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* Mes classes */}
            <div className="sideCard">
                <h2><Users size={18} aria-hidden="true" />Mes classes</h2>
                <p className="sideCard__percent">{myClasses.length}</p>
                <p className="sideCard__hint">{myClasses.length > 1 ? "classes" : "classe"} · {plural(modules.length, "module")}</p>
                <Link to="/student/classes" className="dashboard__link">Voir mes classes <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
        </div>
    );
}

export default StudentDashboard;
