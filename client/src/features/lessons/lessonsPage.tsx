import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import DOMPurify from "dompurify";
import Menu from "../../components/menu";
import ExamImport from "../exam-import/examImport";
import DateRow from "../lesson-dates/dateRow";
import { listModuleLessons, getLesson, getLessonExam, importLesson, updateLesson, deleteLesson } from "../../api/lessons";
import type { moduleLessons, lessonItem, lessonExamPreview } from "../../api/lessons";
import { ArrowLeft, X, Loader2, Eye, Pencil, Trash2, FileUp, FileText, ListChecks, Plus, CalendarDays, SlidersHorizontal } from "lucide-react";

// Gestion des leçons d'un module, côté prof : /teacher/modules/:moduleId/lessons
// Pour l'instant : voir les leçons, les prévisualiser (contenu et QCM), importer leur QCM,
// modifier leur titre et leur contenu, choisir leur date de début dans chaque classe, les supprimer.
// Chaque action s'ouvre dans un panneau latéral.
// Ajouter une leçon = importer une page HTML : le navigateur lit le fichier et envoie son texte au serveur,
// qui le nettoie (sanitize-html) avant de l'enregistrer.

const TITLE_MAX = 200;
const FILE_MAX_SIZE = 90 * 1024; // 90 Ko : le serveur accepte au maximum 100 Ko de JSON

type LoadStatus = "loading" | "success" | "error";

// "2026-12-12" → "12 déc. 2026"
function shortDate(value : string) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

function LessonsPage() {
    const { moduleId } = useParams();
    const [module, setModule] = useState<moduleLessons | null>(null);
    const [status, setStatus] = useState<LoadStatus>("loading");
    const [loadError, setLoadError] = useState("");
    const [refresh, setRefresh] = useState(0);

    // Message affiché sur la page : import, modification, suppression, ou erreur à l'ouverture d'un aperçu
    const [pageMessage, setPageMessage] = useState("");
    const [pageMessageType, setPageMessageType] = useState<"success" | "error">("success");

    // Panneau « Modifier la leçon » : la leçon modifiée (null si le panneau est fermé)
    const [editing, setEditing] = useState<lessonItem | null>(null);
    const [title, setTitle] = useState("");
    const [formMessage, setFormMessage] = useState("");
    const [formErrorField, setFormErrorField] = useState("");
    const [editContent, setEditContent] = useState("");         // le HTML de la leçon, modifiable dans la zone de texte
    const [originalContent, setOriginalContent] = useState("");  // le HTML à l'ouverture du panneau (pour savoir s'il a changé)
    const [showEditPreview, setShowEditPreview] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Panneau « Importer une leçon »
    const [lessonImportOpen, setLessonImportOpen] = useState(false);
    const [importTitle, setImportTitle] = useState("");
    const [importContent, setImportContent] = useState("");   // le texte du fichier .html
    const [importFileName, setImportFileName] = useState("");
    const [showImportPreview, setShowImportPreview] = useState(false);
    const [importMessage, setImportMessage] = useState("");
    const [importErrorField, setImportErrorField] = useState("");
    const [importing, setImporting] = useState(false);

    // Panneau « Aperçu » : le titre et le contenu affichés (null si le panneau est fermé)
    const [preview, setPreview] = useState<{ title : string, content : string } | null>(null);

    // Panneau « Importer un QCM » : la leçon qui reçoit le QCM (null si le panneau est fermé)
    const [examImportLesson, setExamImportLesson] = useState<lessonItem | null>(null);

    // Panneau « Aperçu du QCM » : la leçon et son QCM (null si le panneau est fermé)
    const [examPreview, setExamPreview] = useState<{ lessonId : number, lessonTitle : string, exam : lessonExamPreview } | null>(null);

    // Panneau « Dates de début » : l'id de la leçon (null si le panneau est fermé).
    // On garde l'id et pas la leçon : après un enregistrement, la liste est rechargée
    // et le panneau affiche alors les nouvelles dates de la leçon (lesson.dates).
    const [datesLessonId, setDatesLessonId] = useState<number | null>(null);
    const [datesMessage, setDatesMessage] = useState("");

    useEffect(() => {
        let cancelled = false;
        listModuleLessons(moduleId).then((result) => {
            if (cancelled) return;
            if (result.ok && result.datas) {
                setModule(result.datas);
                setStatus("success");
                document.title = `Corelab | ${result.datas.module_title}`;
            } else {
                setLoadError(result.message);
                setStatus("error");
            }
        });
        return () => { cancelled = true; };
    }, [moduleId, refresh]);

    // Ouvre le panneau « Modifier » : on charge le contenu complet de la leçon pour pouvoir le modifier
    async function openEdit(lesson : lessonItem) {
        closePanels();
        setPageMessage("");
        const result = await getLesson(lesson.lesson_id);
        if (!result.ok || !result.datas) {
            setPageMessage(result.message);
            setPageMessageType("error");
            return;
        }

        const content = result.datas.lesson_content ?? "";
        setFormMessage("");
        setFormErrorField("");
        setTitle(lesson.lesson_title);
        setEditContent(content);
        setOriginalContent(content);
        setShowEditPreview(true);
        setEditing(lesson);
    }

    async function openPreview(lesson : lessonItem) {
        setLessonImportOpen(false);
        setEditing(null);
        setExamPreview(null);
        setExamImportLesson(null);
        setDatesLessonId(null);
        setPageMessage("");
        const result = await getLesson(lesson.lesson_id);
        if (!result.ok || !result.datas) {
            setPageMessage(result.message);
            setPageMessageType("error");
            return;
        }
        setPreview({ title: result.datas.lesson_title, content: result.datas.lesson_content ?? "" });
    }

    async function openExamPreview(lesson : lessonItem) {
        setLessonImportOpen(false);
        setEditing(null);
        setPreview(null);
        setExamImportLesson(null);
        setDatesLessonId(null);
        setPageMessage("");
        const result = await getLessonExam(lesson.lesson_id);
        if (!result.ok || !result.datas) {
            setPageMessage(result.message);
            setPageMessageType("error");
            return;
        }
        setExamPreview({ lessonId: lesson.lesson_id, lessonTitle: lesson.lesson_title, exam: result.datas });
    }

    function openExamImport(lesson : lessonItem) {
        closePanels();
        setPageMessage("");
        setExamImportLesson(lesson);
    }

    function closePanels() {
        setEditing(null);
        setPreview(null);
        setExamPreview(null);
        setExamImportLesson(null);
        setLessonImportOpen(false);
        setDatesLessonId(null);
    }

    // Ouvre le panneau « Dates de début » : les dates viennent de la liste des leçons (lesson.dates)
    function openDates(lesson : lessonItem) {
        closePanels();
        setPageMessage("");
        setDatesMessage("");
        setDatesLessonId(lesson.lesson_id);
    }

    // Une date enregistrée : on affiche le message du serveur et on recharge la liste des leçons
    // (la date change sur la ligne de la leçon et dans le panneau)
    function onDateSaved(message : string) {
        setDatesMessage(message);
        setRefresh((r) => r + 1);
    }

    function openLessonImport() {
        closePanels();
        setPageMessage("");
        setImportTitle("");
        setImportContent("");
        setImportFileName("");
        setShowImportPreview(false);
        setImportMessage("");
        setImportErrorField("");
        setLessonImportOpen(true);
    }

    async function onChangeHtmlFile(e : React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        // On vide le sélecteur : choisir à nouveau le même fichier (corrigé) relancera la lecture
        e.target.value = "";
        if (!file) return;

        setImportMessage("");
        setImportErrorField("");
        if (file.size > FILE_MAX_SIZE) {
            // le fichier n'arrive jamais au serveur : ce message est choisi par le front
            setImportMessage("Le fichier dépasse 90 Ko. Retirez les images collées dans la page.");
            setImportErrorField("content");
            return;
        }

        const text = await file.text();
        setImportFileName(file.name);
        setImportContent(text);
        setShowImportPreview(true);

        // Le titre : celui de la page (<title>), sinon le nom du fichier, si le prof ne l'a pas encore écrit
        if (!importTitle) {
            const pageTitle = new DOMParser().parseFromString(text, "text/html").title.trim();
            setImportTitle(pageTitle || file.name.replace(/\.html?$/i, ""));
        }
    }

    async function handleImportSubmit(e : React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setImporting(true);
        const result = await importLesson(moduleId, { title: importTitle, content: importContent });
        setImporting(false);

        if (result.ok) {
            // succès : on ferme le panneau, on affiche le message et on recharge la liste
            closePanels();
            setPageMessage(result.message);
            setPageMessageType("success");
            setRefresh((r) => r + 1);
        } else {
            setImportMessage(result.message);
            setImportErrorField(result.field ?? "");
        }
    }

    async function handleSubmit(e : React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!editing) return;

        setSubmitting(true);
        const result = await updateLesson(editing.lesson_id, { title, content: editContent });
        setSubmitting(false);

        if (result.ok) {
            // succès : on ferme le panneau et on affiche le message sur la page
            closePanels();
            setPageMessage(result.message);
            setPageMessageType("success");
            setRefresh((r) => r + 1);
        } else {
            setFormMessage(result.message);
            setFormErrorField(result.field ?? "");
        }
    }

    async function onClickDelete(lesson : lessonItem) {
        const warning = lesson.exam ? " Son QCM sera supprimé aussi." : "";
        if (!window.confirm(`Supprimer la leçon « ${lesson.lesson_title} » ?${warning}`)) return;

        const result = await deleteLesson(lesson.lesson_id);
        setPageMessage(result.message);
        setPageMessageType(result.ok ? "success" : "error");
        if (result.ok) setRefresh((r) => r + 1);
    }

    // La leçon du panneau « Dates de début », prise dans la liste à jour
    const datesLesson = module?.lessons.find((lesson) => lesson.lesson_id === datesLessonId) ?? null;

    function renderLessons() {
        if (status === "loading") {
            return <p className="listInfo"><Loader2 className="spin" size={18} />Chargement des leçons...</p>;
        }

        if (status === "error" || !module) {
            return (
                <div className="gridState gridState--error" role="alert">
                    <h2>Impossible d'afficher ce module</h2>
                    <p>{loadError}</p>
                    <Link to="/teacher/modules" className="btn btn-primary">Retour à mes modules</Link>
                </div>
            );
        }

        if (module.lessons.length === 0) {
            return (
                <div className="gridState">
                    <FileText size={32} aria-hidden="true" />
                    <h2>Aucune leçon pour le moment</h2>
                    <p>Importez la première leçon de ce module à partir d'une page HTML.</p>
                    <button className="btn btn-primary" onClick={openLessonImport}><Plus />Importer une leçon</button>
                </div>
            );
        }

        return (
            <ol className="teacherLessons">
                {module.lessons.map((lesson, index) => (
                    <li key={lesson.lesson_id} className="teacherLesson">
                        <span className="lessonList__num">{index + 1}</span>
                        <div className="teacherLesson__info">
                            <h2>{lesson.lesson_title}</h2>
                            {lesson.summary && <p>{lesson.summary}</p>}
                            {lesson.exam
                                ? <span className="lessonStatus lessonStatus--done"><ListChecks size={14} /> QCM · {lesson.exam.question_count} question{lesson.exam.question_count > 1 ? "s" : ""}</span>
                                : <span className="lessonStatus">Pas de QCM</span>}
                        </div>
                        {/* À droite : la date de début de la leçon dans chaque classe qui a ce module */}
                        <div className="teacherLesson__dates">
                            <span className="teacherLesson__datesTitle"><CalendarDays size={14} aria-hidden="true" />Début</span>
                            {lesson.dates.length === 0 && <span className="teacherLesson__datesEmpty">Module attribué à aucune classe</span>}
                            {lesson.dates.map((d) => (
                                <span key={d.class_id} className={`lessonStatus ${d.available_from ? "" : "lessonStatus--done"}`}>
                                    {d.class_title} : {d.available_from ? shortDate(d.available_from) : "disponible"}
                                </span>
                            ))}
                        </div>
                        <div className="teacherLesson__actions">
                            <button type="button" className="btn btn-icon" onClick={() => openPreview(lesson)} aria-label={`Aperçu de ${lesson.lesson_title}`} title="Aperçu"><Eye size={18} /></button>
                            {lesson.exam && (
                                <button type="button" className="btn btn-icon" onClick={() => openExamPreview(lesson)} aria-label={`Voir le QCM de ${lesson.lesson_title}`} title="Voir le QCM"><ListChecks size={18} /></button>
                            )}
                            <button type="button" className="btn btn-icon" onClick={() => openEdit(lesson)} aria-label={`Modifier ${lesson.lesson_title}`} title="Modifier"><Pencil size={18} /></button>
                            <button type="button" className="btn btn-icon" onClick={() => openDates(lesson)} aria-label={`Dates de début de ${lesson.lesson_title}`} title="Dates de début"><CalendarDays size={18} /></button>
                            <button type="button" className="btn btn-secondary teacherLesson__exam" onClick={() => openExamImport(lesson)}>
                                <FileUp size={16} />{lesson.exam ? "Remplacer le QCM" : "Importer un QCM"}
                            </button>
                            <button type="button" className="btn btn-icon teacherLesson__delete" onClick={() => onClickDelete(lesson)} aria-label={`Supprimer ${lesson.lesson_title}`} title="Supprimer"><Trash2 size={18} /></button>
                        </div>
                    </li>
                ))}
            </ol>
        );
    }

    return (
        <div className="page">
            <Menu />
            <div className="rightBloc">
                <div className="leftContent">
                    <div className="Title">
                        <div className="pageHeading">
                            <Link to="/teacher/modules" className="backLink"><ArrowLeft size={16} />Mes modules</Link>
                            <h1>{module?.module_title ?? "Leçons du module"}</h1>
                            {module && <p>{module.lessons.length} leçon{module.lessons.length > 1 ? "s" : ""}</p>}
                        </div>
                        {module && <div><button className="btn btn-primary" onClick={openLessonImport}><Plus />Importer une leçon</button></div>}
                    </div>
                    <div className="principalContent">
                        {pageMessage && <p role="alert" className={`message message--${pageMessageType}`}>{pageMessage}</p>}
                        {renderLessons()}
                    </div>
                </div>

                {/* Panneau latéral : importer une page HTML comme nouvelle leçon */}
                <div className={`rightContent lessonPanel ${lessonImportOpen ? "display" : ""}`}>
                    <h1>Importer une leçon <button type="button" className="btn btn-icon" onClick={closePanels} aria-label="Fermer"><X /></button></h1>
                    <p className="formSubtitle">Choisissez la page HTML de la leçon. Seul son contenu est gardé : la mise en page est celle de CoreLab, et les scripts sont retirés.</p>
                    <form className="form" onSubmit={handleImportSubmit}>
                        {importMessage && <p role="alert" className="message message--error">{importMessage}</p>}

                        <label htmlFor="lesson-file">Page HTML<span className="required">*</span></label>
                        <input
                            id="lesson-file"
                            type="file"
                            accept=".html,.htm,text/html"
                            className={importErrorField === "content" ? "is-invalid" : ""}
                            onChange={onChangeHtmlFile}
                        />
                        <div className="fieldFooter">
                            <span>{importFileName ? `Fichier choisi : ${importFileName}` : "Fichier .html de 90 Ko maximum."}</span>
                        </div>

                        <label htmlFor="lesson-import-title">Titre<span className="optional">(sinon, celui de la page)</span></label>
                        <input
                            id="lesson-import-title"
                            type="text"
                            maxLength={TITLE_MAX}
                            autoComplete="off"
                            className={importErrorField === "title" ? "is-invalid" : ""}
                            value={importTitle}
                            onChange={(e) => setImportTitle(e.target.value)}
                        />
                        <div className="fieldFooter">
                            <span className={`charCount ${importTitle.length >= TITLE_MAX ? "charCount--limit" : ""}`}>{importTitle.length}/{TITLE_MAX}</span>
                        </div>

                        {importContent && (
                            <div className="lessonPanel__preview">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowImportPreview(!showImportPreview)}>
                                    <Eye size={16} />{showImportPreview ? "Masquer l'aperçu" : "Voir l'aperçu"}
                                </button>
                                {showImportPreview && (
                                    <div className="lessonContent lessonPanel__content" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(importContent) }} />
                                )}
                            </div>
                        )}

                        <div className="formActions">
                            <button type="button" className="btn btn-secondary" onClick={closePanels}>Annuler</button>
                            <button type="submit" className="btn btn-primary" disabled={importing || !importContent}>
                                {importing ? <><Loader2 className="spin" />Import en cours...</> : <><FileUp />Importer la leçon</>}
                            </button>
                        </div>
                    </form>
                </div>

                {/* Panneau latéral : modifier le titre et le contenu (HTML) d'une leçon */}
                <div className={`rightContent lessonPanel ${editing ? "display" : ""}`}>
                    <h1>Modifier la leçon <button type="button" className="btn btn-icon" onClick={closePanels} aria-label="Fermer"><X /></button></h1>
                    <p className="formSubtitle">Modifiez le titre et le contenu HTML de la leçon. L'aperçu montre ce que verront les étudiants.</p>
                    <form className="form" onSubmit={handleSubmit}>
                        {formMessage && <p role="alert" className="message message--error">{formMessage}</p>}

                        <label htmlFor="lesson-title">Titre<span className="required">*</span></label>
                        <input
                            id="lesson-title"
                            type="text"
                            required
                            maxLength={TITLE_MAX}
                            autoComplete="off"
                            className={formErrorField === "title" ? "is-invalid" : ""}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                        />
                        <div className="fieldFooter">
                            <span className={`charCount ${title.length >= TITLE_MAX ? "charCount--limit" : ""}`}>{title.length}/{TITLE_MAX}</span>
                        </div>

                        <label htmlFor="lesson-edit-content">Contenu (HTML)<span className="required">*</span></label>
                        <textarea
                            id="lesson-edit-content"
                            rows={20}
                            spellCheck={false}
                            className={`lessonPanel__code ${formErrorField === "content" ? "is-invalid" : ""}`}
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                        />

                        <div className="lessonPanel__preview">
                            <button type="button" className="btn btn-secondary" onClick={() => setShowEditPreview(!showEditPreview)}>
                                <Eye size={16} />{showEditPreview ? "Masquer l'aperçu" : "Voir l'aperçu"}
                            </button>
                            {editContent !== originalContent && (
                                <button type="button" className="btn btn-secondary" onClick={() => setEditContent(originalContent)}>
                                    <X size={16} />Annuler les changements du contenu
                                </button>
                            )}
                            {showEditPreview && (
                                <div className="lessonContent lessonPanel__content" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(editContent) }} />
                            )}
                        </div>

                        <div className="formActions">
                            <button type="button" className="btn btn-secondary" onClick={closePanels}>Annuler</button>
                            <button type="submit" className="btn btn-primary" disabled={submitting || !title.trim() || (title === editing?.lesson_title && editContent === originalContent)}>
                                {submitting ? <><Loader2 className="spin" />Enregistrement...</> : "Enregistrer"}
                            </button>
                        </div>
                    </form>
                </div>

                {/* Panneau latéral : aperçu d'une leçon, avec le rendu vu par l'étudiant */}
                <div className={`rightContent lessonPanel ${preview ? "display" : ""}`}>
                    <h1>Aperçu <button type="button" className="btn btn-icon" onClick={closePanels} aria-label="Fermer"><X /></button></h1>
                    {preview && (
                        <>
                            <p className="formSubtitle">{preview.title}</p>
                            <div className="lessonContent" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(preview.content) }} />
                        </>
                    )}
                </div>

                {/* Panneau latéral : importer (ou remplacer) le QCM d'une leçon */}
                <div className={`rightContent lessonPanel ${examImportLesson ? "display" : ""}`}>
                    <h1>{examImportLesson?.exam ? "Remplacer le QCM" : "Importer un QCM"} <button type="button" className="btn btn-icon" onClick={closePanels} aria-label="Fermer"><X /></button></h1>
                    {examImportLesson && (
                        <>
                            <p className="formSubtitle">
                                Leçon « {examImportLesson.lesson_title} ».
                                {examImportLesson.exam && " Le nouveau fichier remplacera les questions actuelles."}
                            </p>
                            {/* key : le formulaire repart de zéro pour chaque leçon */}
                            <ExamImport key={examImportLesson.lesson_id} lessonId={examImportLesson.lesson_id} onImported={() => setRefresh((r) => r + 1)} />
                        </>
                    )}
                </div>

                {/* Panneau latéral : la date de début de la leçon, pour chaque classe qui a ce module */}
                <div className={`rightContent lessonPanel ${datesLesson ? "display" : ""}`}>
                    <h1>Dates de début <button type="button" className="btn btn-icon" onClick={closePanels} aria-label="Fermer"><X /></button></h1>
                    {datesLesson && (
                        <>
                            <p className="formSubtitle">
                                Leçon « {datesLesson.lesson_title} ». Avant sa date de début, la leçon reste fermée pour les étudiants de la classe.
                                Sans date, elle est disponible tout de suite.
                            </p>
                            {datesMessage && <p role="alert" className="message message--success">{datesMessage}</p>}
                            {datesLesson.dates.length === 0 ? (
                                <p className="lessonDates__empty">Ce module n'est attribué à aucune de vos classes pour le moment.</p>
                            ) : (
                                <ol className="teacherLessons">
                                    {datesLesson.dates.map((c) => (
                                        // key avec la date : après un enregistrement, la ligne repart de la date enregistrée
                                        <DateRow
                                            key={`${c.class_id}-${c.available_from}`}
                                            classId={c.class_id}
                                            lessonId={datesLesson.lesson_id}
                                            title={c.class_title}
                                            availableFrom={c.available_from}
                                            onSaved={onDateSaved}
                                        />
                                    ))}
                                </ol>
                            )}
                        </>
                    )}
                </div>

                {/* Panneau latéral : aperçu du QCM d'une leçon, la bonne réponse est en vert */}
                <div className={`rightContent lessonPanel ${examPreview ? "display" : ""}`}>
                    <h1>Aperçu du QCM <button type="button" className="btn btn-icon" onClick={closePanels} aria-label="Fermer"><X /></button></h1>
                    {examPreview && (
                        <>
                            <p className="formSubtitle">
                                {examPreview.exam.exam_title} · leçon « {examPreview.lessonTitle} »<br />
                                {examPreview.exam.questions.length} question{examPreview.exam.questions.length > 1 ? "s" : ""} · seuil de réussite {examPreview.exam.threshold} %
                            </p>
                            {/* Changer le seuil de réussite : page à part, /teacher/lessons/:lessonId/threshold */}
                            <Link to={`/teacher/lessons/${examPreview.lessonId}/threshold`} className="btn btn-secondary examPreview__threshold">
                                <SlidersHorizontal size={16} aria-hidden="true" />Modifier le seuil de réussite
                            </Link>
                            <ol className="examPreview">
                                {examPreview.exam.questions.map((q, i) => (
                                    <li key={i} className="examPreview__question">
                                        <div className="examPreview__head">
                                            <span className="examPreview__num">Q{i + 1}</span>
                                            <span className="examPreview__text">{q.question}</span>
                                            {q.choices.filter((c) => c.correct).length > 1 && <span className="lessonStatus">Réponses multiples</span>}
                                        </div>
                                        <ul className="examPreview__choices">
                                            {q.choices.map((c) => (
                                                <li key={c.letter} className={c.correct ? "examPreview__choice examPreview__choice--correct" : "examPreview__choice"}>
                                                    <span className="examPreview__letter">{c.letter}</span>
                                                    <span>{c.text}</span>
                                                    {c.correct && <span className="examPreview__tag">bonne réponse</span>}
                                                </li>
                                            ))}
                                        </ul>
                                    </li>
                                ))}
                            </ol>
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}

export default LessonsPage;
