import { Route, Routes, Navigate } from "react-router-dom";
import { lazy, Suspense, useEffect, useState } from "react";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import PrivateRoute from "@/guards/PrivateRoute";
import AppLayout from "@/components/layout/AppLayout";
import LoginPage from "@/pages/LoginPage";
import NotFoundPage from "@/pages/NotFoundPage";
import { getTeacherById } from "@/firebase/teachersUtils";
import { getStudentById } from "@/firebase/studentUtils";
import { Teacher, Student, Admin } from "@/firebase/interfaces/user.interface";
import { getAdminById } from "./firebase/adminUtils";
import { logout } from "@/firebase/firebaseUtils";
import { isDemoAccount } from "@/firebase/demoUtils";
import { setDemoSession, type DemoRole } from "@/lib/demo";
import GlobalLoader from "./components/ui/global-loader";

// Route pages are split into their own chunks so each role only downloads what it
// uses, and face-api.js/TensorFlow load only with the attendance page.
const AdminOverview = lazy(() => import("@/features/dashboard/admin/AdminOverview"));
const AdminTeacherDetail = lazy(() => import("@/features/dashboard/admin/teachers/AdminTeacherDetail"));
const AdminClassDetail = lazy(() => import("@/features/dashboard/admin/classes/AdminClassDetail"));
const AdminStudentDetail = lazy(() => import("@/features/dashboard/admin/students/AdminStudentDetail"));
const TeachersList = lazy(() => import("@/features/dashboard/admin/teachers/TeachersList"));
const ClassList = lazy(() => import("@/features/dashboard/admin/classes/ClassList"));
const StudentList = lazy(() => import("@/features/dashboard/student/StudentList"));
const TicketRoute = lazy(() => import("@/features/dashboard/admin/tickets/TicketRoute"));
const TicketsList = lazy(() => import("@/features/dashboard/admin/tickets/TicketsList"));
const StudentOverview = lazy(() => import("@/features/dashboard/student/StudentOverview"));
const StudentAttendance = lazy(() => import("@/features/dashboard/student/StudentAttendance"));
const StudentTimetable = lazy(() => import("@/features/dashboard/student/StudentTimetable"));
const StudentClasses = lazy(() => import("@/features/dashboard/student/StudentClasses"));
const StudentAttendanceHistory = lazy(() => import("@/features/dashboard/student/StudentAttendanceHistory"));
const TeacherOverView = lazy(() => import("@/features/dashboard/teacher/TeacherOverView"));
const TeacherClassOverview = lazy(() => import("@/features/dashboard/teacher/TeacherClassOverview"));
const ClassDetail = lazy(() => import("@/features/dashboard/teacher/ClassDetail"));
const ProfilePage = lazy(() => import("@/features/profile/ProfilePage"));
import { LOCAL_STORAGE_KEYS } from "@/constants/constants";
import { dangerToast, getCachedUserRole } from "@/lib/utils";

export default function AppRoutes() {
  const [currentUser, setCurrentUser] = useState<
    Teacher | Student | Admin | null
  >(null);
  const [resolvingUser, setResolvingUser] = useState(true);
  const [localStorageRole, setLocalStorageRole] = useState(getCachedUserRole());

  const setUser = (user: Admin | Teacher | Student | null) => {
    localStorage.setItem("user", JSON.stringify(user));
    setCurrentUser(user);
  };
  const auth = getAuth();
  
useEffect(() => {
  const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
    setResolvingUser(true);

    if (!firebaseUser) {
      setDemoSession(null);
      setUser(null);
      setResolvingUser(false);
      return;
    }

    try {
      const role = localStorage.getItem(LOCAL_STORAGE_KEYS.ROLE);

      let resolvedUser = null;

      switch (role) {
        case "teacher":
          resolvedUser = await getTeacherById(firebaseUser.uid);
          break;
        case "student":
          resolvedUser = await getStudentById(firebaseUser.uid);
          break;
        case "admin":
          resolvedUser = await getAdminById(firebaseUser.uid);
          break;
        default:
          break;
      }

      if (!resolvedUser || resolvedUser.role !== role) {
        // Signed in to Firebase, but there is no valid profile for the selected role
        // (wrong role tile, unknown role, missing doc, or doc without a matching role,
        // which would otherwise bounce between PrivateRoute and "/" forever).
        // Close the session so the app does not sit on a loader with a live login.
        dangerToast(
          role === "admin" || role === "teacher" || role === "student"
            ? `No ${role} account found for this email. Check the selected role and try again.`
            : "User role not recognized. Please log in again."
        );
        setDemoSession(null);
        setUser(null);
        await logout().catch((logoutErr) => console.error("Error signing out:", logoutErr));
        // Lets the login form reset its "Signing in..." state.
        window.dispatchEvent(new Event("attendifyAuthFailed"));
        return;
      }

      // Public demo accounts are read-only (enforced by the rules; mirrored in the UI).
      const isDemo = await isDemoAccount(firebaseUser.uid);
      setDemoSession(isDemo ? (role as DemoRole) : null);
      // Profile docs may predate the `id` field; the auth uid is the doc id.
      setUser({ ...resolvedUser, id: firebaseUser.uid, ...(isDemo ? { isDemo: true } : {}) });
    } catch (err) {
      // Likely transient (offline, network). Keep the Firebase session and cached role
      // so a reload can retry instead of forcing the user to re-enter their password.
      console.error("Error resolving current user:", err);
      dangerToast("Could not load your account. Check your connection and reload the page.");
      setUser(null);
      window.dispatchEvent(new Event("attendifyAuthFailed"));
    } finally {
      setResolvingUser(false); // <--- only AFTER async fetch finishes
    }
  });

  // Listen for custom event to trigger re-evaluation of role-based navigation
  const handleRoleChange = () => {
    setLocalStorageRole(getCachedUserRole());
  };
  window.addEventListener('attendifyRoleChanged', handleRoleChange);

  return () => {
    unsub();
    window.removeEventListener('attendifyRoleChanged', handleRoleChange);
  };
}, [auth]);

  function RoleBasedHome() {
    const roleClaim = localStorageRole;
    if (resolvingUser) return null;
    if (!currentUser) return <Navigate to="/login" replace />;
    // If user has role field, use it. Teacher objects may be used for admin as well depending on data.

    if (roleClaim === "admin") return <Navigate to="/admin" replace />;
    if (roleClaim === "teacher") return <Navigate to="/teacher" replace />;
    if (roleClaim === "student") return <Navigate to="/student" replace />;

    return <Navigate to="/login" replace />;
  }

  function NotFoundRoute() {
    if (resolvingUser) return null;
    if (!currentUser) return <Navigate to="/login" replace />;
    return <NotFoundPage />;
  }

  return (
    <>
      <GlobalLoader show={resolvingUser} />
    <Suspense fallback={<GlobalLoader show />}>
    <Routes>
      <Route path="/login" element={currentUser ? <Navigate to="/" replace /> : <LoginPage />} />
      {/* Accounts are created by admins; SignUp.tsx is dead code kept for now. */}
      <Route path="/signup" element={<Navigate to="/login" replace />} />

      <Route element={<AppLayout />}>
        <Route path="/" element={<RoleBasedHome />} />

        {/* Admin routes - guarded */}
        <Route
          element={
            <PrivateRoute
              user={currentUser}
              allowedRoles={["admin"]}
              resolving={resolvingUser}
            />
          }
        >
          <Route path="/admin" element={<AdminOverview />} />
          <Route path="/admin/teachers/" element={<TeachersList />} />
          <Route path="/admin/teachers/:id" element={<AdminTeacherDetail />} />
          <Route path="/admin/classes" element={<ClassList />} />
          <Route path="/admin/classes/:id" element={<AdminClassDetail />} />
          <Route path="/admin/students" element={<StudentList />} />
          <Route path="/admin/students/:id" element={<AdminStudentDetail />} />
          <Route path="/admin/tickets" element={<TicketsList />} />
          <Route path="/admin/tickets/:id" element={<TicketRoute />} />
          <Route path="/admin/profile" element={<ProfilePage />} />
        </Route>

        {/* Teacher routes - guarded */}
        <Route
          element={
            <PrivateRoute
              user={currentUser}
              allowedRoles={["teacher"]}
              resolving={resolvingUser}
            />
          }
        >
          <Route path="/teacher" element={<TeacherOverView />} />
          <Route path="/teacher/class/:id" element={<TeacherClassOverview />} />
          <Route path="/teacher/class/:id/attendance" element={<ClassDetail />} />
          <Route path="/teacher/profile" element={<ProfilePage />} />
        </Route>

        {/* Student routes - guarded */}
        <Route
          element={
            <PrivateRoute
              user={currentUser}
              allowedRoles={["student"]}
              resolving={resolvingUser}
            />
          }
        >
          <Route path="/student" element={<StudentOverview />} />
          <Route path="/student/attendance" element={<StudentAttendance />} />
          <Route path="/student/timetable" element={<StudentTimetable />} />
          <Route path="/student/classes" element={<StudentClasses />} />
          <Route path="/student/attendance-history" element={<StudentAttendanceHistory />} />
          <Route path="/student/profile" element={<ProfilePage />} />
        </Route>

        {/* Unknown routes: a 404 inside the app shell for signed-in users, login otherwise. */}
        <Route path="*" element={<NotFoundRoute />} />
      </Route>
    </Routes>
    </Suspense>
    </>
  );
}
