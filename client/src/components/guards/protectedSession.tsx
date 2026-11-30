import { Navigate } from "react-router";
import type { ReactNode } from "react";
import { authClient } from "../../lib/authClient";
import { role } from "better-auth/plugins";

type role = "admin" | "student" | "teacher"
type protectedRoutesElement = {
    children : ReactNode,
    allowedRole? : role[]; //Tableau de rôle au cas où plusieurs roles doit être définis pour une route
}

function ProtectedRouteSession({children, allowedRole} : protectedRoutesElement) {
    const {data, isPending} = authClient.useSession();

    if (isPending) {
        return <p>Chargement...</p>
    }
    if (!data) {
        return <Navigate to="/login" replace />
    }

    if (allowedRole == undefined || allowedRole.some((role) => role === data.user.role))
        return children;

    return <Navigate to = "/" replace />
}

export default ProtectedRouteSession;