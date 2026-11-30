import Menu from "../../components/menu";
import { listStudentModules, isLessonValidated, frenchDate, type studentModule, type moduleLesson } from "../../api/studentModules";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { BookOpen, FileText, CheckCircle2, ChevronDown, Layers, Target, Trophy, ArrowRight, ChevronRight, Lock } from "lucide-react";

// Vue étudiant : les modules de ses classes, et dans chaque module les leçons à suivre.
// À gauche les modules (repliables), à droite la progression et la prochaine leçon à faire.
// Chaque leçon mène à sa page : /student/lessons/:lessonId
// Les leçons se débloquent dans l'ordre, et une leçon datée s'ouvre à sa date de début.
// Une leçon verrouillée n'est pas cliquable (affichage seulement : c'est le serveur qui refuse l'accès).

type LoadStatus = "loading" | "success" | "error";

function plural(count: number, word: string) {
    return `${count} ${word}${count > 1 ? "s" : ""}`;
}

function percentOf(done: number, total: number) {
    return total === 0 ? 0 : Math.round((done / total) * 100);
}

// Le statut affiché à droite de chaque leçon
function lessonStatusText(lesson : moduleLesson) {
    if (lesson.available_from) return `Disponible le ${frenchDate(lesson.available_from)}`;
    if (!lesson.unlocked) return "Verrouillée";
    if (isLessonValidated(lesson, lesson.has_exam)) return "Terminée";
    if (lesson.exam_failed) return "QCM raté";
    if (lesson.completed) return "QCM à réussir";
    return "À faire";
}

// La couleur du statut : vert si la leçon est validée, rouge si son QCM a été raté
function lessonStatusClass(lesson : moduleLesson, validated : boolean) {
    if (validated) return "lessonStatus--done";
    if (lesson.exam_failed) return "lessonStatus--failed";
    return "";
}

function ModuleSkeleton() {
    return (
        <div className="studentModule classCard--skeleton" aria-hidden="true">
            <div className="skeleton-line skeleton-title" />
            <div className="skeleton-line" />
            <div className="skeleton-line skeleton-short" />
        </div>
    );
}

function StudentModules() {
    const [modules, setModules] = useState<Array<studentModule>>([]);
    const [status, setStatus] = useState<LoadStatus>("loading");
    const [error, setError] = useState("");
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        document.title = `Corelab | Mes modules`;
    }, []);

    useEffect(() => {
        let cancelled = false;
        listStudentModules().then((result) => {
            if (cancelled) return;
            if (result.ok) {
                setModules(result.datas);
                setStatus("success");
            } else {
                setError(result.message);
                setStatus("error");
            }
        });
        return () => { cancelled = true; };
    }, [refresh]);

    // Progression globale : toutes les leçons de tous les modules
    const allLessons = modules.flatMap((module) => module.lessons.map((lesson) => ({ ...lesson, moduleTitle: module.module_title })));
    const doneLessons = allLessons.filter((lesson) => isLessonValidated(lesson, lesson.has_exam)).length;
    const globalPercent = percentOf(doneLessons, allLessons.length);

    // La prochaine leçon à faire : la première débloquée qui n'est pas encore validée
    const nextLesson = allLessons.find((lesson) => lesson.unlocked && !isLessonValidated(lesson, lesson.has_exam));

    function renderSidebar() {
        return (
            <aside className="moduleSidebar">
                <div className="sideCard">
                    <h2><Trophy size={18} aria-hidden="true" />Ma progression</h2>
                    <p className="sideCard__percent">{globalPercent}<small>%</small></p>
                    <div className="progressBar progressBar--large" role="progressbar" aria-valuenow={globalPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Progression globale">
                        <div className="progressBar__fill" style={{ width: `${globalPercent}%` }} />
                    </div>
                    <p className="sideCard__hint">{doneLessons} sur {plural(allLessons.length, "leçon")} terminée{doneLessons > 1 ? "s" : ""}</p>
                    <div className="sideCard__stats">
                        <div><strong>{modules.length}</strong><span>{modules.length > 1 ? "modules" : "module"}</span></div>
                        <div><strong>{allLessons.length - doneLessons}</strong><span>leçons à faire</span></div>
                    </div>
                </div>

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
                            {allLessons.length === 0 && "Aucune leçon à suivre pour le moment."}
                            {allLessons.length > 0 && doneLessons === allLessons.length && "Bravo, vous avez terminé toutes vos leçons !"}
                            {doneLessons < allLessons.length && "Vos prochaines leçons ne sont pas encore ouvertes."}
                        </p>
                    )}
                </div>
            </aside>
        );
    }

    function renderModules() {
        if (status === "loading") {
            return (
                <div className="studentModules" aria-busy="true">
                    {[0, 1].map((i) => <ModuleSkeleton key={i} />)}
                </div>
            );
        }

        if (status === "error") {
            return (
                <div className="gridState gridState--error" role="alert">
                    <h2>Oups, une erreur est survenue</h2>
                    <p>{error}</p>
                    <button className="btn btn-primary" onClick={() => { setStatus("loading"); setRefresh((r) => r + 1); }}>Réessayer</button>
                </div>
            );
        }

        if (modules.length === 0) {
            return (
                <div className="gridState">
                    <Layers size={32} aria-hidden="true" />
                    <h2>Aucun module pour le moment</h2>
                    <p>Vos professeurs n'ont pas encore attribué de module à vos classes.</p>
                </div>
            );
        }

        return (
            <div className="studentModulesLayout">
                <div className="studentModules">
                    {modules.map((module) => {
                        const done = module.lessons.filter((lesson) => isLessonValidated(lesson, lesson.has_exam)).length;
                        const total = module.lessons.length;
                        return (
                            // <details> : chaque module se replie en cliquant sur son en-tête
                            <details className="studentModule" key={module.module_id} open>
                                <summary className="studentModule__head">
                                    <span className="classCard__avatar" aria-hidden="true"><BookOpen size={22} /></span>
                                    <div className="studentModule__info">
                                        <h2>{module.module_title}</h2>
                                        {module.description && <p>{module.description}</p>}
                                    </div>
                                    {total === 0 ? (
                                        <span className="lessonStatus">Aucune leçon</span>
                                    ) : (
                                        <div className="studentModule__progress">
                                            <span>{done}/{plural(total, "leçon")}</span>
                                            <div className="progressBar" role="progressbar" aria-valuenow={percentOf(done, total)} aria-valuemin={0} aria-valuemax={100} aria-label={`Progression du module ${module.module_title}`}>
                                                <div className="progressBar__fill" style={{ width: `${percentOf(done, total)}%` }} />
                                            </div>
                                        </div>
                                    )}
                                    <ChevronDown className="studentModule__chevron" aria-hidden="true" />
                                </summary>

                                {total === 0 ? (
                                    <p className="studentModule__empty">Votre professeur n'a pas encore ajouté de leçon à ce module.</p>
                                ) : (
                                    <ol className="lessonList">
                                        {module.lessons.map((lesson, index) => {
                                            const validated = isLessonValidated(lesson, lesson.has_exam);
                                            // Le contenu de la ligne, le même que la leçon soit cliquable ou non
                                            const row = (
                                                <>
                                                    {!lesson.unlocked && <Lock className="lessonList__check" size={22} aria-hidden="true" />}
                                                    {lesson.unlocked && validated && <CheckCircle2 className="lessonList__check" size={26} aria-hidden="true" />}
                                                    {lesson.unlocked && !validated && <span className="lessonList__num">{index + 1}</span>}
                                                    <FileText className="lessonList__icon" size={18} aria-hidden="true" />
                                                    <div className="lessonList__text">
                                                        <span className="lessonList__title">{lesson.lesson_title}</span>
                                                        {lesson.summary && <span className="lessonList__summary">{lesson.summary}</span>}
                                                    </div>
                                                    {lesson.has_exam && <span className="lessonStatus">QCM</span>}
                                                    <span className={`lessonStatus ${lessonStatusClass(lesson, validated)}`}>{lessonStatusText(lesson)}</span>
                                                </>
                                            );
                                            return (
                                                <li key={lesson.lesson_id} className={validated ? "lessonList__item--done" : ""}>
                                                    {lesson.unlocked ? (
                                                        <Link to={`/student/lessons/${lesson.lesson_id}`} className="lessonList__link">
                                                            {row}
                                                            <ChevronRight className="lessonList__chevron" size={18} aria-hidden="true" />
                                                        </Link>
                                                    ) : (
                                                        <div className="lessonList__link lessonList__link--locked" title={lesson.available_from ? `Cette leçon s'ouvre le ${frenchDate(lesson.available_from)}` : "Validez les leçons précédentes pour débloquer celle-ci"}>
                                                            {row}
                                                        </div>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ol>
                                )}
                            </details>
                        );
                    })}
                </div>
                {renderSidebar()}
            </div>
        );
    }

    return (
        <div className="page">
            <Menu />
            <div className="rightBloc">
                <div className="leftContent">
                    <div className="Title">
                        <div className="pageHeading">
                            <h1>Mes modules</h1>
                            <p>Retrouvez les leçons à suivre dans chacun de vos modules.</p>
                        </div>
                    </div>
                    <div className="principalContent">
                        {renderModules()}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default StudentModules;
