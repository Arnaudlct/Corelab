import Menu from "../../components/menu";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { getStudentExam, submitStudentExam, type studentExam, type examResult } from "../../api/studentModules";
import { ArrowLeft, CheckCircle2, XCircle, Loader2, RotateCcw } from "lucide-react";
import ExamSuccess from "./examSuccess";

// Vue étudiant : passer le QCM d'une leçon (/student/lessons/:lessonId/exam).
// Le serveur envoie les questions sans les bonnes réponses, l'étudiant coche ses choix,
// puis le serveur corrige et renvoie la note. Le front ne calcule jamais la note.
// QCM réussi : l'écran de réussite (examSuccess.tsx). QCM raté : la note et le bouton « Réessayer ».

type LoadStatus = "loading" | "success" | "error";

function StudentExam() {
    const { lessonId } = useParams();
    const [exam, setExam] = useState<studentExam | null>(null);
    const [status, setStatus] = useState<LoadStatus>("loading");
    const [error, setError] = useState("");

    // Les choix cochés : pour chaque question (son id), les ids des choix. Ex : { 12: [45, 46] }
    const [answers, setAnswers] = useState<Record<number, Array<number>>>({});
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [result, setResult] = useState<examResult | null>(null);

    useEffect(() => {
        let cancelled = false;
        getStudentExam(lessonId).then((res) => {
            if (cancelled) return;
            if (res.ok && res.datas) {
                setExam(res.datas);
                setStatus("success");
                document.title = `Corelab | ${res.datas.exam_title}`;
            } else {
                setError(res.message);
                setStatus("error");
            }
        });
        return () => { cancelled = true; };
    }, [lessonId]);

    // Cocher ou décocher un choix (une question peut avoir plusieurs bonnes réponses)
    function toggleChoice(questionId : number, choiceId : number) {
        const current = answers[questionId] ?? [];
        const updated = current.includes(choiceId)
            ? current.filter((id) => id !== choiceId)
            : [...current, choiceId];
        setAnswers({ ...answers, [questionId]: updated });
    }

    // Le bouton « Valider » s'active quand chaque question a au moins un choix coché
    const allAnswered = exam !== null && exam.questions.every((q) => (answers[q.question_id] ?? []).length > 0);

    async function handleSubmit(e : React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        const res = await submitStudentExam(lessonId, answers);
        setSubmitting(false);

        setMessage(res.message);
        if (res.ok && res.datas) {
            setResult(res.datas);
        }
        window.scrollTo(0, 0);
    }

    // Échec : on repart de zéro pour une nouvelle tentative
    function retry() {
        setAnswers({});
        setResult(null);
        setMessage("");
        window.scrollTo(0, 0);
    }

    function renderResult(res : examResult) {
        // Réussi : l'écran de réussite
        if (res.passed) {
            return <ExamSuccess result={res} message={message} lessonId={lessonId} />;
        }
        // Raté : la note, et relire la leçon ou réessayer
        return (
            <section className="examResult examResult--failed">
                <XCircle size={40} aria-hidden="true" />
                <h2>QCM non réussi</h2>
                <p className="examResult__score">{res.score}<small>%</small></p>
                <p>{res.correct_count} bonne{res.correct_count > 1 ? "s" : ""} réponse{res.correct_count > 1 ? "s" : ""} sur {res.question_count} · seuil de réussite : {res.threshold} %</p>
                <p>{message}</p>
                <div className="examResult__actions">
                    <Link to={`/student/lessons/${lessonId}`} className="btn btn-secondary">Relire la leçon</Link>
                    <button type="button" className="btn btn-primary" onClick={retry}><RotateCcw />Réessayer</button>
                </div>
            </section>
        );
    }

    function renderExam() {
        if (status === "loading") {
            return <p className="lessonPage__loading"><Loader2 className="spin" />Chargement du QCM...</p>;
        }

        if (status === "error" || !exam) {
            return (
                <div className="gridState gridState--error" role="alert">
                    <h2>Impossible d'afficher ce QCM</h2>
                    <p>{error}</p>
                    <Link to={`/student/lessons/${lessonId}`} className="btn btn-primary">Retour à la leçon</Link>
                </div>
            );
        }

        return (
            <article className="lessonPage">
                <Link to={`/student/lessons/${lessonId}`} className="examPage__back"><ArrowLeft size={16} />Retour à la leçon</Link>

                <header className="lessonPage__header">
                    <h1>{exam.exam_title}</h1>
                    <p className="examPage__hint">
                        {exam.questions.length} question{exam.questions.length > 1 ? "s" : ""} · il faut {exam.min_correct} bonne{exam.min_correct > 1 ? "s" : ""} réponse{exam.min_correct > 1 ? "s" : ""} pour réussir ({exam.threshold} %).
                        Une question peut avoir plusieurs bonnes réponses : cochez-les toutes.
                    </p>
                </header>

                {result ? renderResult(result) : (
                    <form className="examForm" onSubmit={handleSubmit}>
                        {message && <p role="alert" className="message message--error">{message}</p>}

                        {exam.questions.map((q, index) => (
                            <fieldset key={q.question_id} className="examQuestion">
                                <legend><span>Question {index + 1}</span>{q.question}</legend>
                                {q.choices.map((c) => (
                                    <label key={c.choice_id} className="examChoice">
                                        <input
                                            type="checkbox"
                                            checked={(answers[q.question_id] ?? []).includes(c.choice_id)}
                                            onChange={() => toggleChoice(q.question_id, c.choice_id)}
                                        />
                                        <span className="examChoice__letter">{c.letter}</span>
                                        <span>{c.text}</span>
                                    </label>
                                ))}
                            </fieldset>
                        ))}

                        <div className="examForm__actions">
                            {!allAnswered && <span>Répondez à toutes les questions pour valider.</span>}
                            <button type="submit" className="btn btn-primary" disabled={!allAnswered || submitting}>
                                {submitting ? <><Loader2 className="spin" />Correction...</> : <><CheckCircle2 />Valider mes réponses</>}
                            </button>
                        </div>
                    </form>
                )}
            </article>
        );
    }

    return (
        <div className="page">
            <Menu />
            <div className="rightBloc">
                <div className="leftContent">
                    <div className="principalContent">
                        {renderExam()}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default StudentExam;
