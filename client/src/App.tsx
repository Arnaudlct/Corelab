import { Route, Routes } from "react-router";
import LoginForm from "./features/auth/loginForm"
import Home from "./features/home/home";
import ProtectedRouteSession from "./components/guards/protectedSession";
import TeacherManagement from "./features/users/teacherManagement";
import ForgotPassword from "./features/users/forgotPassword";
import ResetPassword from "./features/users/resetPassword";
import ModulesPage from "./features/modules/modulesPage"; 
import StudentManagement from "./features/users/studentManegement";
import StudentImportation from "./features/users/studentImportation";
import ClassMangement from "./features/class/classManagement";
import IndividualClass from "./features/class/individualClassManagement";
import StudentClasses from "./features/class/studentClasses";
import StudentModules from "./features/modules/studentModules";
import StudentLesson from "./features/modules/studentLesson";
import StudentExam from "./features/modules/studentExam";
import LessonsPage from "./features/lessons/lessonsPage";
import ExamThreshold from "./features/exam-threshold/examThreshold";   // temporaire


function App() {

  return (
    <Routes>
      <Route
        path="/"
        element = {
          <ProtectedRouteSession>
            <Home />
          </ProtectedRouteSession>
        } 
      />
      <Route 
        path="/admin/teachers" 
        element= {
          <ProtectedRouteSession allowedRole={["admin"]}>
            <TeacherManagement />
          </ProtectedRouteSession>
        }
      />
      <Route 
        path="/teacher/students"
        element= {
          <ProtectedRouteSession allowedRole={["teacher"]}>
            <StudentManagement />
          </ProtectedRouteSession>
        }
      />
      <Route 
        path="/teacher/students/importation"
        element= {
          <ProtectedRouteSession allowedRole={["teacher"]}>
            <StudentImportation />
          </ProtectedRouteSession>
        }
      />
      <Route 
        path="/teacher/classes"
        element= {
          <ProtectedRouteSession allowedRole={["teacher"]}>
            <ClassMangement />
          </ProtectedRouteSession>
        }
      />
      <Route 
        path="/teacher/classes/:class_id"
        element= {
          <ProtectedRouteSession allowedRole={["teacher"]}>
            <IndividualClass />
          </ProtectedRouteSession>
        }
      />
      <Route 
        path="/student/classes/"
        element= {
          <ProtectedRouteSession allowedRole={["student"]}>
            <StudentClasses />
          </ProtectedRouteSession>
        }
      />
      <Route
        path="/student/modules"
        element= {
          <ProtectedRouteSession allowedRole={["student"]}>
            <StudentModules />
          </ProtectedRouteSession>
        }
      />
      <Route
        path="/student/lessons/:lessonId"
        element= {
          <ProtectedRouteSession allowedRole={["student"]}>
            <StudentLesson />
          </ProtectedRouteSession>
        }
      />
      <Route
        path="/student/lessons/:lessonId/exam"
        element= {
          <ProtectedRouteSession allowedRole={["student"]}>
            <StudentExam />
          </ProtectedRouteSession>
        }
      />
      <Route path="/login" element={<LoginForm />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route
        path="/teacher/modules/:moduleId/lessons"
        element={
          <ProtectedRouteSession allowedRole={["teacher"]}>
            <LessonsPage />
          </ProtectedRouteSession>
        }
      />
      <Route
        path="/teacher/modules"
        element={
          <ProtectedRouteSession allowedRole={["teacher"]}>
            <ModulesPage />
          </ProtectedRouteSession>
        }
      />
      {/* Temporaire : seuil de réussite d'un QCM */}
      <Route
        path="/teacher/lessons/:lessonId/threshold"
        element={
          <ProtectedRouteSession allowedRole={["teacher"]}>
            <ExamThreshold />
          </ProtectedRouteSession>
        }
      />
    </Routes>
  );
}

export default App;