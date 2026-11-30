import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Trophy, ArrowRight } from "lucide-react";
import type { examResult } from "../../api/studentModules";

// L'écran de réussite d'un QCM, côté étudiant : des confettis, la mascotte qui vole autour du trophée,
// la note qui monte jusqu'au score, et un message d'encouragement tiré au hasard.
// Affiché par studentExam.tsx seulement quand le QCM est réussi. Tout se passe côté front : rien ne change au serveur.

// Les messages d'encouragement : un est tiré au hasard à chaque réussite
const ENCOURAGEMENTS = [
    "Bravo, tu peux être fier de toi !",
    "Excellent travail, continue comme ça !",
    "Tes efforts paient : bien joué !",
    "Une leçon de plus dans la poche !",
    "Tu progresses à grands pas !",
    "Chapeau ! Tu as tout compris.",
    "Superbe ! La suite t'attend.",
];

const CONFETTI_COUNT = 40;
const CONFETTI_COLORS = ["#1C5C40", "#b8e3a8", "#f2b134", "#e8604c", "#4a90d9"];

// Un confetti : sa position, son retard et sa couleur viennent de son numéro,
// pour que chaque confetti soit différent
function confettiStyle(index : number) {
    return {
        left: `${(index * 37) % 100}%`,
        animationDelay: `${(index % 10) * 0.15}s`,
        animationDuration: `${2.5 + (index % 4) * 0.5}s`,
        backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    };
}

type ExamSuccessProps = {
    result : examResult,
    message : string,     // le message du serveur (« QCM réussi avec 80 % ! La leçon suivante est débloquée. »)
    lessonId : string | undefined
}

function ExamSuccess({ result, message, lessonId } : ExamSuccessProps) {
    // Le message d'encouragement, tiré au hasard une seule fois, quand l'écran s'affiche
    const [encouragement] = useState(() => ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)]);

    // La note affichée : elle monte de 0 jusqu'au score, en une seconde environ
    const [shownScore, setShownScore] = useState(0);

    useEffect(() => {
        const step = Math.max(1, Math.round(result.score / 40));
        const timer = setInterval(() => {
            setShownScore((current) => {
                if (current + step >= result.score) {
                    clearInterval(timer);
                    return result.score;
                }
                return current + step;
            });
        }, 25);
        return () => clearInterval(timer);
    }, [result.score]);

    // Les numéros des confettis : 0, 1, 2… jusqu'à CONFETTI_COUNT - 1
    const confettiIndexes = Array.from({ length: CONFETTI_COUNT }, (_, index) => index);

    return (
        <section className="examSuccess" aria-live="polite">
            <div className="examSuccess__confetti" aria-hidden="true">
                {confettiIndexes.map((index) => (
                    <span key={index} style={confettiStyle(index)} />
                ))}
            </div>

            {/* Le trophée au centre, et la mascotte qui vole autour */}
            <div className="examSuccess__stage" aria-hidden="true">
                <Trophy className="examSuccess__trophy" size={64} />
                {/* La boîte suit le trajet du vol, l'image à l'intérieur bat des ailes */}
                <span className="examSuccess__flight">
                    <img src="/corelab-mascot.svg" alt="" className="examSuccess__mascot" />
                </span>
            </div>

            <h2>QCM réussi !</h2>
            <p className="examSuccess__encouragement">{encouragement}</p>
            <p className="examSuccess__score">{shownScore}<small>%</small></p>
            <p className="examSuccess__message">{message}</p>

            <div className="examSuccess__actions">
                <Link to="/student/modules" className="btn btn-secondary">Mes modules</Link>
                <Link to={`/student/lessons/${lessonId}`} className="btn btn-primary">
                    Retour à la leçon <ArrowRight aria-hidden="true" />
                </Link>
            </div>
        </section>
    );
}

export default ExamSuccess;
