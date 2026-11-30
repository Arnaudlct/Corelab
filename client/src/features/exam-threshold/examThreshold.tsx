import Menu from "../../components/menu";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { getExamThreshold, updateExamThreshold, type examThreshold } from "../../api/examThreshold";
import { ArrowLeft, Loader2, Target, TriangleAlert } from "lucide-react";

// Page TEMPORAIRE, côté prof : modifier le seuil de réussite du QCM d'une leçon.
// /teacher/lessons/:lessonId/threshold
// Le seuil est modifiable à tout moment : les étudiants qui ont déjà passé le QCM gardent leur note,
// mais leur réussite est recalculée avec le nouveau seuil.
// (Plus tard, ce champ sera déplacé dans l'aperçu du QCM, sur la page des leçons du module.)

type LoadStatus = "loading" | "success" | "error";

function ExamThreshold() {
    const { lessonId } = useParams();
    const navigate = useNavigate();
    const [exam, setExam] = useState<examThreshold | null>(null);
    const [status, setStatus] = useState<LoadStatus>("loading");
    const [loadError, setLoadError] = useState("");
    const [refresh, setRefresh] = useState(0);

    const [threshold, setThreshold] = useState("");
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState<"success" | "error">("success");

    useEffect(() => {
        let cancelled = false;
        getExamThreshold(lessonId).then((result) => {
            if (cancelled) return;
            if (result.ok && result.datas) {
                setExam(result.datas);
                setThreshold(String(result.datas.threshold));
                setStatus("success");
                document.title = `Corelab | Seuil - ${result.datas.exam_title}`;
            } else {
                setLoadError(result.message);
                setStatus("error");
            }
        });
        return () => { cancelled = true; };
    }, [lessonId, refresh]);

    async function handleSubmit(e : React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSaving(true);
        const result = await updateExamThreshold(lessonId, threshold);
        setSaving(false);

        setMessage(result.message);
        setMessageType(result.ok ? "success" : "error");
        if (result.ok) setRefresh((r) => r + 1);
    }

    function renderForm() {
        if (status === "loading") {
            return <p className="listInfo"><Loader2 className="spin" size={18} />Chargement du QCM...</p>;
        }

        if (status === "error" || !exam) {
            return (
                <div className="gridState gridState--error" role="alert">
                    <h2>Impossible d'afficher ce QCM</h2>
                    <p>{loadError}</p>
                    <Link to="/teacher/modules" className="btn btn-primary">Retour à mes modules</Link>
                </div>
            );
        }

        return (
            <form className="form" onSubmit={handleSubmit}>
                {message && <p role="alert" className={`message message--${messageType}`}>{message}</p>}

                {/* Prévenir le prof : les étudiants qui ont déjà passé le QCM sont concernés */}
                {exam.student_count > 0 && (
                    <p className="message message--error">
                        <TriangleAlert size={16} aria-hidden="true" /> {exam.student_count} étudiant{exam.student_count > 1 ? "s ont" : " a"} déjà passé ce QCM.
                        Leur note ne change pas, mais leur réussite suivra le nouveau seuil : en le montant,
                        ceux qui ne l'atteignent plus devront repasser le QCM et la leçon suivante se reverrouillera.
                    </p>
                )}

                <label htmlFor="exam-threshold">Seuil de réussite (%)<span className="required">*</span></label>
                <input
                    id="exam-threshold"
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    required
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                />
                <div className="fieldFooter">
                    <span>Seuil actuel : {exam.threshold} %</span>
                </div>

                <div className="formActions">
                    <button type="submit" className="btn btn-primary" disabled={saving || threshold === String(exam.threshold)}>
                        {saving ? <><Loader2 className="spin" />Enregistrement...</> : <><Target />Enregistrer le seuil</>}
                    </button>
                </div>
            </form>
        );
    }

    return (
        <div className="page">
            <Menu />
            <div className="rightBloc">
                <div className="leftContent">
                    <div className="Title">
                        <div className="pageHeading">
                            {/* Retour à la page d'où vient le prof (les leçons du module) */}
                            <button type="button" className="backLink" onClick={() => navigate(-1)}><ArrowLeft size={16} />Retour</button>
                            <h1>Seuil de réussite{exam ? ` · ${exam.exam_title}` : ""}</h1>
                            {exam && <p>QCM de la leçon « {exam.lesson_title} »</p>}
                        </div>
                    </div>
                    <div className="principalContent">
                        {renderForm()}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default ExamThreshold;
