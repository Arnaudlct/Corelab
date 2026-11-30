import Menu from "../../components/menu";
import DOMPurify from "dompurify";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { getStudentLesson, completeLesson, isLessonValidated, frenchDate, type studentLesson } from "../../api/studentModules";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Lock, ListChecks } from "lucide-react";

// Vue étudiant : lire une leçon.
// Le contenu est du HTML écrit par le prof : il est nettoyé avec DOMPurify avant d'être affiché,
// pour qu'aucun script (<script>, onerror=...) ne puisse s'exécuter dans le navigateur de l'étudiant.

type LoadStatus = "loading" | "success" | "error";

function StudentLesson() {
    const { lessonId } = useParams();
    const [lesson, setLesson] = useState<studentLesson | null>(null);
    const [status, setStatus] = useState<LoadStatus>("loading");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState<"success" | "error">("success");
    const [completing, setCompleting] = useState(false);

    useEffect(() => {
        let cancelled = false;
        getStudentLesson(lessonId).then((result) => {
            if (cancelled) return;
            if (result.ok && result.datas) {
                setLesson(result.datas);
                setStatus("success");
                document.title = `Corelab | ${result.datas.lesson_title}`;
            } else {
                setError(result.message);
                setStatus("error");
            }
        });
        // On change de leçon (précédente / suivante) : on repart en haut de la page, sans ancien message
        window.scrollTo(0, 0);
        return () => {
            cancelled = true;
            setMessage("");
        };
    }, [lessonId]);

    async function onClickComplete() {
        if (!lesson) return;
        setCompleting(true);
        const result = await completeLesson(lesson.lesson_id);
        setCompleting(false);

        setMessage(result.message);
        setMessageType(result.ok ? "success" : "error");
        if (result.ok) setLesson({ ...lesson, completed: true });
    }

    function renderLesson() {
        if (status === "loading") {
            return <p className="lessonPage__loading"><Loader2 className="spin" />Chargement de la leçon...</p>;
        }

        if (status === "error" || !lesson) {
            return (
                <div className="gridState gridState--error" role="alert">
                    <h2>Impossible d'afficher cette leçon</h2>
                    <p>{error}</p>
                    <Link to="/student/modules" className="btn btn-primary">Retour à mes modules</Link>
                </div>
            );
        }

        // La leçon suivante se débloque quand celle-ci est terminée et que son QCM (s'il y en a un) est réussi
        const validated = isLessonValidated(lesson, lesson.exam !== null);

        return (
            <article className="lessonPage">
                <nav className="lessonPage__breadcrumb" aria-label="Fil d'Ariane">
                    <Link to="/student/modules">Mes modules</Link>
                    <span aria-hidden="true">›</span>
                    <span>{lesson.module_title}</span>
                </nav>

                <header className="lessonPage__header">
                    <span className="lessonPage__position">Leçon {lesson.position} sur {lesson.total}</span>
                    <h1>{lesson.lesson_title}</h1>
                    {lesson.completed && <span className="lessonStatus lessonStatus--done"><CheckCircle2 size={14} /> Terminée</span>}
                </header>

                {lesson.lesson_content
                    ? <div className="lessonContent" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(lesson.lesson_content) }} />
                    : <p className="studentModule__empty">Cette leçon n'a pas encore de contenu.</p>}

                {message && <p role="alert" className={`message message--${messageType}`}>{message}</p>}

                <div className="lessonPage__complete">
                    {lesson.completed ? (
                        <p><CheckCircle2 size={20} aria-hidden="true" />Vous avez terminé cette leçon.</p>
                    ) : (
                        <button type="button" className="btn btn-primary" onClick={onClickComplete} disabled={completing}>
                            {completing ? <><Loader2 className="spin" />Enregistrement...</> : <><CheckCircle2 />Marquer comme terminée</>}
                        </button>
                    )}
                </div>

                {/* Le QCM de la leçon : verrouillé tant que la leçon n'est pas terminée.
                    Ce n'est que de l'affichage : c'est le serveur qui vérifie tout quand l'étudiant passe le QCM. */}
                {lesson.exam && (
                    <section className={`lessonExam ${lesson.completed ? "" : "lessonExam--locked"}`}>
                        {lesson.completed ? <ListChecks size={28} aria-hidden="true" /> : <Lock size={28} aria-hidden="true" />}
                        <div className="lessonExam__text">
                            <h2>{lesson.exam.exam_title}</h2>
                            {lesson.completed ? (
                                <p>
                                    {lesson.exam.question_count} question{lesson.exam.question_count > 1 ? "s" : ""} · {lesson.exam.min_correct} bonne{lesson.exam.min_correct > 1 ? "s" : ""} réponse{lesson.exam.min_correct > 1 ? "s" : ""} pour réussir ({lesson.exam.threshold} %)
                                </p>
                            ) : (
                                <p>Terminez la leçon pour débloquer le QCM.</p>
                            )}
                            {lesson.exam_failed && (
                                <p className="lessonExam__failed">Vous avez raté ce QCM : relisez la leçon et réessayez pour passer à la leçon suivante.</p>
                            )}
                        </div>
                        {lesson.completed && lesson.exam_passed && (
                            <span className="lessonStatus lessonStatus--done"><CheckCircle2 size={14} /> QCM réussi</span>
                        )}
                        {lesson.completed && !lesson.exam_passed && (
                            <Link to={`/student/lessons/${lesson.lesson_id}/exam`} className="btn btn-primary">{lesson.exam_failed ? "Réessayer le QCM" : "Passer le QCM"}</Link>
                        )}
                    </section>
                )}

                <nav className="lessonPage__nav" aria-label="Leçons du module">
                    {lesson.previous ? (
                        <Link to={`/student/lessons/${lesson.previous.lesson_id}`} className="lessonNav lessonNav--previous">
                            <ArrowLeft aria-hidden="true" />
                            <span><small>Leçon précédente</small>{lesson.previous.lesson_title}</span>
                        </Link>
                    ) : <span />}
                    {/* Leçon suivante pas encore ouverte : on affiche sa date d'ouverture */}
                    {lesson.next && lesson.next.available_from && (
                        <div className="lessonNav lessonNav--next lessonNav--locked">
                            <span>
                                <small>Disponible le {frenchDate(lesson.next.available_from)}</small>
                                {lesson.next.lesson_title}
                            </span>
                            <Lock aria-hidden="true" />
                        </div>
                    )}
                    {lesson.next && !lesson.next.available_from && validated && (
                        <Link to={`/student/lessons/${lesson.next.lesson_id}`} className="lessonNav lessonNav--next">
                            <span><small>Leçon suivante</small>{lesson.next.lesson_title}</span>
                            <ArrowRight aria-hidden="true" />
                        </Link>
                    )}
                    {lesson.next && !lesson.next.available_from && !validated && (
                        <div className="lessonNav lessonNav--next lessonNav--locked">
                            <span>
                                <small>{lesson.exam ? "Terminez la leçon et réussissez son QCM" : "Terminez la leçon"}</small>
                                {lesson.next.lesson_title}
                            </span>
                            <Lock aria-hidden="true" />
                        </div>
                    )}
                    {!lesson.next && (
                        <Link to="/student/modules" className="lessonNav lessonNav--next">
                            <span><small>Fin du module</small>Retour à mes modules</span>
                            <ArrowRight aria-hidden="true" />
                        </Link>
                    )}
                </nav>
            </article>
        );
    }

    return (
        <div className="page">
            <Menu />
            <div className="rightBloc">
                <div className="leftContent">
                    <div className="principalContent">
                        {renderLesson()}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default StudentLesson;
