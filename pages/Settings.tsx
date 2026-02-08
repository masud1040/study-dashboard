import React, { useState, useEffect } from 'react';
import { User } from '../App';

interface SettingsProps {
  darkMode: boolean;
  toggleDarkMode: () => void;
  user: User;
  onLogout: () => void;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
}

const Settings: React.FC<SettingsProps> = ({ darkMode, toggleDarkMode, user, onLogout }) => {
  const [activeTab, setActiveTab] = useState<'general' | 'account' | 'notifications'>('general');
  const [password, setPassword] = useState({ current: '', new: '', confirm: '' });
  
  // Notification State
  const [notificationSettings, setNotificationSettings] = useState({
    emailMonthly: true,
    inApp: true,
    taskDeadlines: true
  });
  
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    // Load notification settings
    const savedSettings = localStorage.getItem('notification_settings');
    if (savedSettings) setNotificationSettings(JSON.parse(savedSettings));

    // Load local notifications (simulating "joma hbe")
    const savedNotifs = localStorage.getItem('local_notifications');
    if (savedNotifs) setNotifications(JSON.parse(savedNotifs));
  }, []);

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.new !== password.confirm) {
      alert("New passwords do not match!");
      return;
    }
    alert("Password updated successfully!");
    setPassword({ current: '', new: '', confirm: '' });
  };

  const handleToggleNotification = (key: keyof typeof notificationSettings) => {
    const updated = { ...notificationSettings, [key]: !notificationSettings[key] };
    setNotificationSettings(updated);
    localStorage.setItem('notification_settings', JSON.stringify(updated));
  };

  const simulateMonthlyReport = () => {
    if (!notificationSettings.emailMonthly) {
        alert("Please enable Monthly Reports first!");
        return;
    }

    // 1. Simulate Email
    alert(`📧 Email sent to: ${user.email}\n\nSubject: Your Monthly Progress Report\nBody: You studied 45 hours this month! Keep it up.`);

    // 2. Add to In-App Notifications ("Notification joma hbe")
    const newNotif: Notification = {
        id: Date.now().toString(),
        title: 'Monthly Report Ready',
        message: 'Your study summary for this month has been sent to your email.',
        date: new Date().toLocaleString(),
        read: false
    };
    
    const updatedNotifs = [newNotif, ...notifications];
    setNotifications(updatedNotifs);
    localStorage.setItem('local_notifications', JSON.stringify(updatedNotifs));
  };

  const clearNotifications = () => {
      setNotifications([]);
      localStorage.removeItem('local_notifications');
  };

  const handleDeleteAccount = () => {
      const confirmText = prompt("Type 'DELETE' to permanently erase all data (Tasks, Habits, Notes, etc.) and reset the app.");
      if (confirmText === 'DELETE') {
          // Hard Reset
          localStorage.clear(); 
          // Logout/Reload
          onLogout();
          window.location.reload(); 
      } else {
          alert("Deletion cancelled. You must type 'DELETE' exactly.");
      }
  };

  const ToggleSwitch = ({ checked, onChange, label, disabled }: { checked: boolean; onChange: () => void; label: string; disabled?: boolean }) => (
    <div className={`flex items-center justify-between py-4 ${disabled ? 'opacity-50' : ''}`}>
      <span className="text-slate-700 dark:text-slate-200 font-medium">{label}</span>
      <label className="relative inline-flex items-center cursor-pointer">
        <input type="checkbox" className="sr-only peer" checked={checked} onChange={onChange} disabled={disabled} />
        <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
      </label>
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      <header>
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Settings</h2>
        <p className="text-slate-500 dark:text-slate-400">Manage your application preferences and account.</p>
      </header>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Settings Navigation */}
        <div className="w-full lg:w-64 flex-shrink-0">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden sticky top-4">
            <nav className="flex flex-col">
              <button 
                onClick={() => setActiveTab('general')}
                className={`text-left px-6 py-4 font-medium transition-colors border-l-4 ${activeTab === 'general' ? 'bg-primary/5 text-primary border-primary' : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                <i className="fa-solid fa-sliders mr-3 w-5"></i> General
              </button>
              <button 
                onClick={() => setActiveTab('account')}
                className={`text-left px-6 py-4 font-medium transition-colors border-l-4 ${activeTab === 'account' ? 'bg-primary/5 text-primary border-primary' : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                <i className="fa-solid fa-user-shield mr-3 w-5"></i> Security
              </button>
              <button 
                onClick={() => setActiveTab('notifications')}
                className={`text-left px-6 py-4 font-medium transition-colors border-l-4 ${activeTab === 'notifications' ? 'bg-primary/5 text-primary border-primary' : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                <div className="flex justify-between items-center w-full">
                   <span><i className="fa-solid fa-bell mr-3 w-5"></i> Notifications</span>
                   {notifications.length > 0 && <span className="bg-red-500 text-white text-[10px] px-1.5 rounded-full">{notifications.length}</span>}
                </div>
              </button>
            </nav>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 p-8 min-h-[500px]">
            
            {/* --- GENERAL SETTINGS --- */}
            {activeTab === 'general' && (
              <div className="space-y-6 animate-fade-in">
                <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-6">Appearance</h3>
                
                <ToggleSwitch 
                  label="Dark Mode" 
                  checked={darkMode} 
                  onChange={toggleDarkMode} 
                />
                
                <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
                   <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-6">Regional</h3>
                   <div className="space-y-4">
                     <div>
                       <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Language</label>
                       <select className="w-full px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary">
                         <option>English (US)</option>
                         <option>Spanish</option>
                         <option>French</option>
                       </select>
                     </div>
                     <div>
                       <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Time Zone</label>
                       <select className="w-full px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary">
                         <option>UTC (Coordinated Universal Time)</option>
                         <option>EST (Eastern Standard Time)</option>
                         <option>PST (Pacific Standard Time)</option>
                       </select>
                     </div>
                   </div>
                </div>
              </div>
            )}

            {/* --- ACCOUNT SECURITY --- */}
            {activeTab === 'account' && (
              <div className="space-y-6 animate-fade-in">
                <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-4">Change Password</h3>
                
                {user.isGoogle ? (
                    <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 flex items-center gap-3 text-blue-800 dark:text-blue-300 mb-6">
                        <i className="fa-brands fa-google text-xl"></i>
                        <div>
                            <p className="font-bold text-sm">Account Managed by Google</p>
                            <p className="text-xs">You cannot change your password here. Please manage security via your Google Account settings.</p>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Current Password</label>
                        <input 
                        type="password" 
                        className="w-full px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary"
                        value={password.current}
                        onChange={e => setPassword({...password, current: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">New Password</label>
                        <input 
                        type="password" 
                        className="w-full px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary"
                        value={password.new}
                        onChange={e => setPassword({...password, new: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Confirm New Password</label>
                        <input 
                        type="password" 
                        className="w-full px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white focus:outline-none focus:border-primary"
                        value={password.confirm}
                        onChange={e => setPassword({...password, confirm: e.target.value})}
                        />
                    </div>
                    <button className="px-6 py-2 bg-primary text-white rounded-lg font-medium hover:bg-indigo-600 shadow-md">
                        Update Password
                    </button>
                    </form>
                )}

                <div className="border-t border-slate-100 dark:border-slate-700 pt-8 mt-8">
                  <h3 className="text-xl font-bold text-red-600 mb-2">Danger Zone</h3>
                  <p className="text-sm text-slate-500 mb-4">Permanently delete your account and wipe all local data (Habits, Todos, Notes).</p>
                  <button 
                    onClick={handleDeleteAccount}
                    className="px-6 py-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg font-bold hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
                  >
                    Delete Entire Account
                  </button>
                </div>
              </div>
            )}

            {/* --- NOTIFICATIONS --- */}
            {activeTab === 'notifications' && (
              <div className="space-y-8 animate-fade-in">
                <div>
                    <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2">Notification Preferences</h3>
                    <p className="text-sm text-slate-500 mb-4">Manage how and when you want to be notified.</p>
                    
                    <div className="divide-y divide-slate-100 dark:divide-slate-700 border rounded-xl px-4 border-slate-100 dark:border-slate-700">
                        <ToggleSwitch 
                            label="Email Monthly Reports" 
                            checked={notificationSettings.emailMonthly} 
                            onChange={() => handleToggleNotification('emailMonthly')} 
                        />
                        <ToggleSwitch 
                            label="In-App Notifications" 
                            checked={notificationSettings.inApp} 
                            onChange={() => handleToggleNotification('inApp')} 
                        />
                        <ToggleSwitch 
                            label="Task Deadlines" 
                            checked={notificationSettings.taskDeadlines} 
                            onChange={() => handleToggleNotification('taskDeadlines')} 
                        />
                    </div>
                    
                    <div className="mt-4 flex gap-2">
                        <button 
                            onClick={simulateMonthlyReport}
                            className="px-4 py-2 bg-sky-500 text-white rounded-lg text-sm font-bold shadow hover:bg-sky-600 transition-colors"
                        >
                            <i className="fa-solid fa-paper-plane mr-2"></i> Test Email Report
                        </button>
                    </div>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-lg font-bold text-slate-800 dark:text-white">In-App Notification Log</h3>
                        {notifications.length > 0 && (
                            <button onClick={clearNotifications} className="text-xs text-red-500 hover:underline">Clear All</button>
                        )}
                    </div>
                    
                    <div className="bg-slate-50 dark:bg-slate-700/30 rounded-xl p-4 max-h-[300px] overflow-y-auto space-y-3">
                        {notifications.length === 0 ? (
                            <div className="text-center text-slate-400 py-6">
                                <i className="fa-regular fa-bell-slash text-2xl mb-2"></i>
                                <p className="text-sm">No new notifications</p>
                            </div>
                        ) : (
                            notifications.map(notif => (
                                <div key={notif.id} className="bg-white dark:bg-slate-800 p-3 rounded-lg shadow-sm border border-slate-100 dark:border-slate-700 flex gap-3">
                                    <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center flex-shrink-0">
                                        <i className="fa-solid fa-envelope-open-text text-xs"></i>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-800 dark:text-white">{notif.title}</h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{notif.message}</p>
                                        <p className="text-[10px] text-slate-400 mt-2 text-right">{notif.date}</p>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;