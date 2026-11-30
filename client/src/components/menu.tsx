import { authClient } from "../lib/authClient";
import { useNavigate } from "react-router";
import { NavLink } from "react-router";
import { House, Users, School, BookOpen, LogOut } from "lucide-react";

const links = [
    { label: "Tableau de bord", path: "/", roles: ["admin", "teacher", "student"], icon: House},
    { label: "Gestion des profs", path: "/admin/teachers", roles: ["admin"], icon: Users },
    { label: "Gestion des étudiants", path: "/teacher/students", roles: ["teacher"], icon: Users},
    { label: "Mes classes", path: "/teacher/classes", roles: ["teacher"], icon: School},
    { label: "Mes modules", path: "/teacher/modules", roles: ["teacher"], icon: BookOpen},
    { label: "Mes classes", path: "/student/classes", roles: ["student"], icon: School},
    { label: "Mes modules", path: "/student/modules", roles: ["student"], icon: BookOpen}
];

function Menu() {
    const Navigate = useNavigate();
    const {data, isPending} = authClient.useSession();

    const linksFilter = links.filter((filter) => filter.roles.some((role) => role === data?.user.role))

    if (isPending)
        return <p>Chargement...</p>

    async function deconnexionButton() {
        await authClient.signOut({
            fetchOptions: {
                onSuccess: () => {
                    Navigate("/login")
                },
            },
        });
    }

  return (
    <div className="leftBloc">
        <div className="Title">
            <img src="/corelab-bat.svg" alt="CoreLab"/>
            <h1>CoreLab</h1>
        </div>
        <nav className="menu">
            <ul>
                {linksFilter.map((link) => (
                    <li key={link.path}>
                        <NavLink to={link.path}><link.icon/>{link.label}</NavLink>
                    </li>
                ))}
            </ul>
        </nav>
        <div className = "button">
            <button onClick={deconnexionButton} className="btn btn-ghost"><LogOut />Deconnexion</button>
        </div>
    </div>
  )
}

export default Menu;