import { Outlet } from 'react-router-dom';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import NavBar from './Navbar';
import DemoBanner from './DemoBanner';
const AppLayout = ({ children }: { children?: React.ReactNode }) => {
  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <DemoBanner />
          <NavBar />
          <main className="flex-1 min-h-0 overflow-y-auto p-2 sm:p-4 md:p-6 w-full">
            {children ? children : <Outlet />}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

export default AppLayout;