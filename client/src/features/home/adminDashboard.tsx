import { Link } from "react-router";
import { ShieldCheck, Users, ArrowRight } from "lucide-react";

// Le tableau de bord de l'admin (page d'accueil « / »).
// L'admin ne fait qu'une chose dans CoreLab : inscrire les profs. On l'accueille et on lui donne le lien.

function AdminDashboard() {
    return (
        <div className="dashboard">
            <div className="sideCard dashboard__wide">
                <h2><ShieldCheck size={18} aria-hidden="true" />Espace administrateur</h2>
                <p>
                    Bienvenue ! Ici, vous inscrivez les professeurs de CoreLab.
                    Ensuite, ce sont eux qui créent les classes et les modules, et qui inscrivent leurs étudiants.
                </p>
                <Link to="/admin/teachers" className="btn btn-primary dashboard__start">
                    <Users size={16} aria-hidden="true" />Gérer les professeurs <ArrowRight size={16} aria-hidden="true" />
                </Link>
            </div>
        </div>
    );
}

export default AdminDashboard;
