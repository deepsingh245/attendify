import React, { useEffect, useState } from 'react';
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Link, useLocation } from "react-router-dom";
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { User, Shield, GraduationCap, Ticket, User2Icon, LayoutDashboard, CalendarCheck, Clock, BookOpen, History } from "lucide-react";
import { getCachedUser } from "@/lib/utils";
import { confirmDiscardUnsaved } from "@/lib/unsavedChanges";
import { logout } from "@/firebase/firebaseUtils";
import { activeNavPath } from "@/lib/navigation";

export function AppSidebar({ ...props }) {
  const { state } = useSidebar();
  const location = useLocation();
  const pathname = location.pathname;
  const [role, setRole] = useState<'admin' | 'teacher' | 'student' | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);

  useEffect(() => {
    const auth = getAuth();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setRole(null);
        setDisplayName(null);
        return;
      }

      const cachedUser = getCachedUser(user.email);
      if (cachedUser) {
        setRole(cachedUser.role as 'admin' | 'teacher' | 'student');
        setDisplayName(cachedUser.displayName);
        return;
      }

      setRole(null);
      setDisplayName(user.displayName || user.email || 'User');
    });

    return () => unsub();
  }, []);

  let menuRoutes: { path: string; label: string; icon: React.ComponentType<React.SVGProps<SVGSVGElement>> }[] = [];
  if (role === 'admin') {
    menuRoutes = [
      { path: '/admin', label: 'Overview', icon: Shield },
      { path: '/admin/teachers', label: 'Teachers', icon: User },
      { path: '/admin/classes', label: 'Classes', icon: GraduationCap },
      { path: '/admin/students', label: 'Students', icon: User2Icon },
      { path: '/admin/tickets', label: 'Tickets', icon: Ticket },
    ];
  } else if (role === 'teacher') {
    menuRoutes = [
      { path: '/teacher', label: 'Overview', icon: GraduationCap },
      { path: '/teacher/profile', label: 'Profile', icon: User },
    ];
  } else if (role === 'student') {
    menuRoutes = [
      { path: '/student', label: 'Overview', icon: LayoutDashboard },
      { path: '/student/attendance', label: 'Attendance', icon: CalendarCheck },
      { path: '/student/timetable', label: 'Timetable', icon: Clock },
      { path: '/student/classes', label: 'My Classes', icon: BookOpen },
      { path: '/student/attendance-history', label: 'History', icon: History },
      { path: '/student/profile', label: 'Profile', icon: User },
    ];
  } else {
    menuRoutes = [
      { path: '/admin', label: 'Admin', icon: Shield },
      { path: '/teacher', label: 'Teacher', icon: GraduationCap },
      { path: '/student', label: 'Student', icon: User },
    ];
  }

  const activePath = activeNavPath(pathname, menuRoutes.map((r) => r.path));

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <div className="flex items-center justify-center w-full py-4">
          {state === 'collapsed' ? (
            <div className="h-10 w-10 rounded-full bg-sidebar-accent text-sidebar-foreground flex items-center justify-center font-bold">
              {displayName ? displayName.charAt(0).toUpperCase() : 'A'}
            </div>
          ) : (
            <div className="flex items-center gap-3 px-3 w-full">
              <div className="h-10 w-10 rounded-lg bg-sidebar-accent text-sidebar-foreground flex items-center justify-center font-bold">
                {displayName ? displayName.charAt(0).toUpperCase() : 'A'}
              </div>
              <div className="flex flex-col">
                <span className="font-semibold text-sidebar-foreground">{displayName ?? 'Attendify'}</span>
                <span className="text-xs text-sidebar-foreground/70">{role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Guest'}</span>
              </div>
            </div>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent className="text-sidebar-foreground flex-1">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-1 px-2">
              {menuRoutes.map((route) => {
                const to = route.path;
                const Icon = route.icon;
                const isActive = to === activePath;
                return (
                  <SidebarMenuItem key={to} className={`py-1 rounded-md ${isActive ? 'bg-sidebar-accent' : ''}`}>
                    <SidebarMenuButton asChild tooltip={route.label}>
                      <Link
                        to={to}
                        className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors w-full text-sm ${
                          isActive
                            ? 'text-sidebar-foreground font-semibold'
                            : 'text-sidebar-foreground/90 hover:bg-sidebar-accent/50'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                        {state !== 'collapsed' && <span className="truncate">{route.label}</span>}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
      <SidebarFooter className="px-3 py-4">
        <div className="w-full">
          <button
            className="w-full flex items-center gap-3 px-3 py-2 rounded-md bg-sidebar-accent/30 hover:bg-sidebar-accent text-sidebar-foreground text-sm"
            aria-label="Log out"
            onClick={async () => {
              if (!confirmDiscardUnsaved()) return;
              try {
                await logout();
              } catch (err) {
                console.error('Error signing out:', err);
              }
              window.location.href = '/login';
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7"/>
            </svg>
            {state !== 'collapsed' && <span>Log Out</span>}
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
