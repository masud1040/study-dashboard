import React, { useState, useEffect } from 'react';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import StudyTracker from './pages/StudyTracker';
import HabitTracker from './pages/HabitTracker';
import Resources from './pages/Resources';
import Todo from './pages/Todo';
import Notes from './pages/Notes';
import Analytics from './pages/Analytics';
import Profile from './pages/Profile';
import Others from './pages/Others';
import Settings from './pages/Settings';

// Types
export type Page = 'dashboard' | 'study' | 'habits' | 'resources' | 'todo' | 'notes' | 'analytics' | 'profile' | 'settings' | 'others';

export interface User {
  name: string;
  email: string;
  avatar?: string;
  university?: string;
  course?: string;
  // Extended Profile Fields
  phone?: string;
  studentId?: string;
  bio?: string;
  year?: string;
  joinDate?: string;
  gpa?: string;
  isGoogle?: boolean; // New flag for Google Auth users
}

// Global Timer Component
const GlobalTimer = () => {
  const [active, setActive] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const intervalRef = React.useRef<number | null>(null);

  useEffect(() => {
    // Restore state from local storage on mount
    const storedStart = localStorage.getItem('global_timer_start');
    if (storedStart) {
      setActive(true);
      const startTime = parseInt(storedStart, 10);
      const now = Date.now();
      setSeconds(Math.floor((now - startTime) / 1000));
      
      intervalRef.current = window.setInterval(() => {
        setSeconds(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const toggleTimer = () => {
    if (active) {
      // Stop
      setActive(false);
      setSeconds(0);
      localStorage.removeItem('global_timer_start');
      if (intervalRef.current) clearInterval(intervalRef.current);
    } else {
      // Start
      setActive(true);
      const now = Date.now();
      localStorage.setItem('global_timer_start', now.toString());
      setSeconds(0);
      intervalRef.current = window.setInterval(() => {
        const start = parseInt(localStorage.getItem('global_timer_start') || now.toString(), 10);
        setSeconds(Math.floor((Date.now() - start) / 1000));
      }, 1000);
    }
  };

  const format = (totalSeconds: number) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <button
      onClick={toggleTimer}
      className={`fixed bottom-6 right-6 z-[100] flex items-center gap-3 px-5 py-3 rounded-full shadow-2xl transition-all duration-300 transform hover:scale-105 ${
        active 
          ? 'bg-rose-600 text-white shadow-rose-500/30' 
          : 'bg-slate-800 text-white shadow-slate-900/30'
      }`}
    >
      <i className={`fa-solid ${active ? 'fa-stop' : 'fa-stopwatch'} text-xl ${active ? 'animate-pulse' : ''}`}></i>
      <span className="font-mono font-bold text-lg">
        {active ? format(seconds) : 'Timer'}
      </span>
    </button>
  );
};

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    // Load User
    const storedUser = localStorage.getItem('student_user');
    if (storedUser) setUser(JSON.parse(storedUser));

    // Load Theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
      setDarkMode(true);
      document.documentElement.classList.add('dark');
    } else {
      setDarkMode(false);
      document.documentElement.classList.remove('dark');
    }

    // Resize Handler
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setSidebarOpen(false);
        setIsMobile(true);
      } else {
        setSidebarOpen(true);
        setIsMobile(false);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const toggleDarkMode = () => {
    if (darkMode) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      setDarkMode(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      setDarkMode(true);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('student_user');
    setUser(null);
    setCurrentPage('dashboard');
  };

  if (!user) {
    return <Auth onLogin={(u) => setUser(u)} />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <Dashboard user={user} onChangePage={setCurrentPage} />;
      case 'study': return <StudyTracker />;
      case 'habits': return <HabitTracker />;
      case 'resources': return <Resources />;
      case 'todo': return <Todo />;
      case 'notes': return <Notes />;
      case 'analytics': return <Analytics />;
      case 'profile': return <Profile user={user} onUpdateUser={setUser} onLogout={handleLogout} />;
      case 'others': return <Others />;
      case 'settings': return <Settings darkMode={darkMode} toggleDarkMode={toggleDarkMode} user={user} onLogout={handleLogout} />;
      default: return <Dashboard user={user} onChangePage={setCurrentPage} />;
    }
  };

  const NavItem = ({ page, icon, label }: { page: Page; icon: string; label: string }) => (
    <button
      onClick={() => {
        setCurrentPage(page);
        if (isMobile) setSidebarOpen(false);
      }}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
        currentPage === page 
          ? 'bg-primary text-white shadow-lg shadow-primary/30' 
          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
      }`}
    >
      <i className={`fa-solid ${icon} w-5 text-center`}></i>
      <span className="font-medium">{label}</span>
    </button>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-[#0f172a] transition-colors duration-200 relative">
      {/* Grid Line Background */}
      <div className="grid-bg"></div>
      {/* Sidebar */}
      <aside 
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 transform transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:relative lg:translate-x-0`}
      >
        <div className="h-full flex flex-col">
          <div className="p-6 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary to-secondary flex items-center justify-center text-white font-bold text-xl shadow-lg">
              S
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-800 to-slate-600 dark:from-white dark:to-slate-300">
              Student Life
            </h1>
          </div>

          <div className="flex-1 overflow-y-auto px-4 space-y-1 py-4">
            <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Menu</p>
            <NavItem page="dashboard" icon="fa-chart-simple" label="Dashboard" />
            <NavItem page="profile" icon="fa-user" label="Profile" />
            <NavItem page="analytics" icon="fa-chart-pie" label="Analytics" />
            
            <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 mt-6">Productivity</p>
            <NavItem page="study" icon="fa-stopwatch" label="Study Tracker" />
            <NavItem page="habits" icon="fa-fire" label="Habit Tracker" />
            <NavItem page="todo" icon="fa-check-double" label="Todo List" />
            
            <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 mt-6">Library</p>
            <NavItem page="resources" icon="fa-folder-open" label="Resources" />
            <NavItem page="notes" icon="fa-book-open" label="Notes" />

            <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 mt-6">System</p>
            <NavItem page="others" icon="fa-toolbox" label="Tools" />
            <NavItem page="settings" icon="fa-gear" label="Settings" />
          </div>

          <div className="p-4 border-t border-slate-100 dark:border-slate-700">
            <button onClick={handleLogout} className="w-full flex items-center gap-2 text-slate-500 dark:text-slate-400 hover:text-red-500 transition-colors px-4 py-2">
              <i className="fa-solid fa-right-from-bracket"></i>
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && isMobile && (
        <div 
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        ></div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative z-10">
        {/* Mobile Header */}
        <header className="lg:hidden h-16 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between px-4 z-30">
          <button onClick={() => setSidebarOpen(true)} className="text-slate-500 dark:text-slate-300 hover:text-primary">
            <i className="fa-solid fa-bars text-xl"></i>
          </button>
          <span className="font-semibold text-slate-700 dark:text-slate-200 capitalize">{currentPage}</span>
          <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
             {user.avatar ? <img src={user.avatar} alt="User" /> : <div className="w-full h-full bg-primary text-white flex items-center justify-center text-xs">{user.name[0]}</div>}
          </div>
        </header>

        {/* Content Scroll Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth bg-transparent">
          <div className="max-w-7xl mx-auto">
            {renderPage()}
          </div>
        </div>

        {/* Global Floating Timer */}
        <GlobalTimer />
      </main>
    </div>
  );
};

export default App;
