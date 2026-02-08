import React, { useState, useEffect, useRef } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, PointElement, LineElement, Title, Tooltip, Legend, Filler
);

// --- Types ---
interface Habit {
  id: string;
  name: string;
  icon: string;
  color: string;
  streak: number;
  completedDates: string[]; // ISO Date strings (YYYY-MM-DD)
}

// --- Habit Motivation Quotes ---
const HABIT_QUOTES = [
  "Motivation is what gets you started. Habit is what keeps you going.",
  "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
  "Your net worth is determined by what remains after your bad habits are subtracted from your good ones.",
  "Chains of habit are too light to be felt until they are too heavy to be broken.",
  "Successful people are simply those with successful habits.",
  "It's not what we do once in a while that shapes our lives. It's what we do consistently.",
  "First we make our habits, then our habits make us.",
  "Discipline is choosing between what you want now and what you want most.",
  "Small daily improvements are the key to staggering long-term results.",
  "The secret of your future is hidden in your daily routine.",
  "You'll never change your life until you change something you do daily.",
  "Consistency is the bridge between goals and accomplishment."
];

const HabitTracker: React.FC = () => {
  // --- State ---
  const [habits, setHabits] = useState<Habit[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitIcon, setNewHabitIcon] = useState('fa-star');
  const [newHabitColor, setNewHabitColor] = useState('bg-indigo-500');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const [currentDate, setCurrentDate] = useState(new Date()); // For Calendar navigation
  
  // Refs for Charts (to capture images for PDF)
  const weeklyChartRef = useRef<any>(null);
  const trendChartRef = useRef<any>(null);

  // Motivation State
  const [quoteIndex, setQuoteIndex] = useState(0);

  // --- Effects ---
  useEffect(() => {
    const saved = localStorage.getItem('habits');
    if (saved) setHabits(JSON.parse(saved));
  }, []);

  // Quote Rotation
  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIndex((prev) => (prev + 1) % HABIT_QUOTES.length);
    }, 5000); // 5 seconds per quote
    return () => clearInterval(interval);
  }, []);

  // --- Helper Functions ---
  const saveHabits = (updatedHabits: Habit[]) => {
    setHabits(updatedHabits);
    localStorage.setItem('habits', JSON.stringify(updatedHabits));
    // Trigger storage event for other tabs/components
    window.dispatchEvent(new Event('storage'));
  };

  const getToday = () => new Date().toISOString().split('T')[0];

  const calculateStats = () => {
    const today = getToday();
    const currentMonth = today.substring(0, 7); // YYYY-MM
    
    // 1. Longest Streak
    const longestStreak = habits.reduce((max, h) => Math.max(max, h.streak), 0);
    
    // 2. Weekly Completions
    const startOfWeek = new Date();
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay() + 1); // Monday
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 6);
    
    let weeklyCount = 0;
    habits.forEach(h => {
        h.completedDates.forEach(date => {
            const d = new Date(date);
            if (d >= startOfWeek && d <= endOfWeek) weeklyCount++;
        });
    });

    // 3. Monthly Completions
    let monthlyCount = 0;
    habits.forEach(h => {
        monthlyCount += h.completedDates.filter(d => d.startsWith(currentMonth)).length;
    });

    // 4. Overall Completion (Percentage for this month)
    const daysInMonth = new Date().getDate(); // Days passed so far
    const totalPossible = habits.length * daysInMonth;
    const completionRate = totalPossible > 0 ? Math.round((monthlyCount / totalPossible) * 100) : 0;

    return { longestStreak, weeklyCount, monthlyCount, completionRate };
  };

  const stats = calculateStats();

  // --- Actions ---
  const addHabit = () => {
    if (!newHabitName.trim()) return;
    const newHabit: Habit = {
      id: Date.now().toString(),
      name: newHabitName,
      icon: newHabitIcon,
      color: newHabitColor,
      streak: 0,
      completedDates: []
    };
    saveHabits([...habits, newHabit]);
    setNewHabitName('');
    setShowAddModal(false);
  };

  const toggleHabit = (id: string, dateStr: string) => {
    const updated = habits.map(h => {
      if (h.id === id) {
        const exists = h.completedDates.includes(dateStr);
        let newDates = exists 
          ? h.completedDates.filter(d => d !== dateStr)
          : [...h.completedDates, dateStr].sort();
        
        // Recalculate Streak (Simplified logic)
        const today = getToday();
        let streak = h.streak;
        
        if (dateStr === today) {
            streak = exists ? Math.max(0, h.streak - 1) : h.streak + 1;
        }

        return { ...h, completedDates: newDates, streak };
      }
      return h;
    });
    saveHabits(updated);
  };

  const resetMonth = () => {
    if(!confirm("Reset progress for this month?")) return;
    const currentMonth = getToday().substring(0, 7);
    const updated = habits.map(h => ({
        ...h,
        completedDates: h.completedDates.filter(d => !d.startsWith(currentMonth)),
        streak: 0
    }));
    saveHabits(updated);
  };

  const clearAll = () => {
    if(confirm("Delete all habits permanently?")) return;
    saveHabits([]);
  };

  // --- PDF EXPORT (PREMIUM STYLE) ---
  const exportPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const user = JSON.parse(localStorage.getItem('student_user') || '{}');
    const userName = user.name || 'Student';

    // 1. Header Background
    doc.setFillColor(79, 70, 229); // Indigo-600
    doc.rect(0, 0, pageWidth, 40, 'F');

    // 2. Header Text
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("HABIT TRACKER REPORT", pageWidth / 2, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text("Premium Monthly Analysis", pageWidth / 2, 30, { align: 'center' });

    // 3. User Info & Date
    doc.setTextColor(50, 50, 50);
    doc.setFontSize(10);
    doc.text(`Generated for: ${userName}`, 14, 50);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 14, 55);
    doc.text(`Month: ${new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}`, 14, 60);

    // 4. Executive Summary
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Executive Summary", 14, 75);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const summaryText = `This report provides a comprehensive analysis of your habit tracking performance. You are currently tracking ${habits.length} habits with an overall monthly completion rate of ${stats.completionRate}%. Your longest streak across all habits is ${stats.longestStreak} days. In total, you have completed ${stats.monthlyCount} habit sessions this month.`;
    const splitSummary = doc.splitTextToSize(summaryText, pageWidth - 28);
    doc.text(splitSummary, 14, 82);

    // 5. Performance Metrics Table
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Performance Metrics", 14, 105);

    autoTable(doc, {
      startY: 110,
      head: [['Metric', 'Value', 'Rating']],
      body: [
        ['Total Habits', habits.length, 'Good'],
        ['Overall Completion', `${stats.completionRate}%`, stats.completionRate > 70 ? 'Excellent' : stats.completionRate > 40 ? 'Good' : 'Needs Improvement'],
        ['Longest Streak', `${stats.longestStreak} days`, stats.longestStreak > 7 ? 'Excellent' : 'Keep Going'],
        ['Completed This Week', stats.weeklyCount, 'Good'],
        ['Total Monthly', stats.monthlyCount, 'Active']
      ],
      theme: 'striped',
      headStyles: { fillColor: [79, 70, 229] },
      styles: { fontSize: 10 },
    });

    // 6. Detailed Analysis Table
    const lastTableY = (doc as any).lastAutoTable.finalY;
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Detailed Habit Analysis", 14, lastTableY + 15);

    const habitRows = habits.map(h => {
        const totalPossible = 30; // Approx
        const completed = h.completedDates.length; // Naive total
        const rate = Math.round((completed / totalPossible) * 100);
        let status = 'Needs Work';
        if (rate > 50) status = 'Consistent';
        if (rate > 80) status = 'Excellent';

        return [h.name, `${h.streak} days`, completed, `${rate}%`, status];
    });

    autoTable(doc, {
      startY: lastTableY + 20,
      head: [['Habit Name', 'Current Streak', 'Total Completed', 'Success Rate', 'Status']],
      body: habitRows,
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229] },
      styles: { fontSize: 9 },
    });

    // 7. Add Charts
    let chartY = (doc as any).lastAutoTable.finalY + 20;
    
    // Check if enough space for charts, else add page
    if (chartY > pageHeight - 100) {
        doc.addPage();
        chartY = 20;
    }

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Visual Analytics", 14, chartY);

    if (weeklyChartRef.current && trendChartRef.current) {
        const weeklyImg = weeklyChartRef.current.toBase64Image();
        const trendImg = trendChartRef.current.toBase64Image();

        doc.addImage(weeklyImg, 'PNG', 14, chartY + 10, 80, 50);
        doc.addImage(trendImg, 'PNG', 110, chartY + 10, 80, 50);
        
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.text("Figure 1: Weekly Activity", 14, chartY + 65);
        doc.text("Figure 2: 30-Day Trend", 110, chartY + 65);
    }

    // 8. Footer
    const pageCount = (doc as any).internal.getNumberOfPages();
    for(let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text(`Page ${i} of ${pageCount} | Student Life Dashboard - Premium Habit Report | Generated: ${new Date().toLocaleDateString()}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
    }

    doc.save('Habit_Tracker_Premium_Report.pdf');
  };

  // --- Chart Data Generators ---
  
  // 1. Weekly Analysis (Bar)
  const getWeeklyChartData = () => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const data = [0, 0, 0, 0, 0, 0, 0];
    
    // Get start of current week (Mon)
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    monday.setHours(0,0,0,0);

    habits.forEach(h => {
        h.completedDates.forEach(dateStr => {
            const date = new Date(dateStr);
            if (date >= monday) {
                const dayIndex = date.getDay(); // 0=Sun, 1=Mon
                const chartIndex = dayIndex === 0 ? 6 : dayIndex - 1; // Map to 0-6 (Mon-Sun)
                data[chartIndex]++;
            }
        });
    });

    return {
      labels: days,
      datasets: [{
        label: 'Habits Completed',
        data: data,
        backgroundColor: '#6366f1',
        borderRadius: 4,
        barThickness: 20
      }]
    };
  };

  // 2. 30-Day Trend (Line)
  const getTrendChartData = () => {
    const labels = [];
    const data = [];
    
    for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        labels.push(d.getDate()); // Just day number
        
        let count = 0;
        habits.forEach(h => {
            if (h.completedDates.includes(dateStr)) count++;
        });
        data.push(count);
    }

    return {
      labels,
      datasets: [{
        label: 'Total Completions',
        data,
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.4,
        fill: true,
        pointRadius: 2
      }]
    };
  };

  // 3. Calendar Render Logic
  const renderCalendar = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(<div key={`pad-${i}`} />);
    
    for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${(month + 1).toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
        const isToday = dateStr === getToday();
        
        let completionCount = 0;
        habits.forEach(h => { if(h.completedDates.includes(dateStr)) completionCount++; });
        
        const intensity = Math.min(completionCount, 3); // 0-3 scale for color
        const bgColors = ['bg-transparent', 'bg-indigo-100', 'bg-indigo-300', 'bg-indigo-500 text-white'];
        
        days.push(
            <div key={d} className={`h-8 w-8 rounded-lg flex items-center justify-center text-xs font-medium ${isToday ? 'border-2 border-primary text-primary' : ''} ${completionCount > 0 ? bgColors[intensity] : 'text-slate-600'}`}>
                {d}
            </div>
        );
    }
    return days;
  };

  // --- Render Helpers ---
  const getLast5Days = () => {
    const dates = [];
    for (let i = 0; i < 5; i++) {
        const d = new Date();
        d.setDate(d.getDate() + i); 
        dates.push({
            dateObj: d,
            dateStr: d.toISOString().split('T')[0],
            dayName: d.toLocaleDateString('en-US', { weekday: 'short' }), // Mon
            dayNum: d.getDate()
        });
    }
    return dates;
  };
  const displayDates = getLast5Days();

  return (
    <div className="space-y-8 pb-10 animate-fade-in relative">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
           <h1 className="text-3xl font-bold text-slate-800 dark:text-white">Habit Tracker</h1>
           <p className="text-slate-500 dark:text-slate-400">Build consistent habits, achieve your goals</p>
        </div>
        <div className="flex items-center gap-3 bg-white dark:bg-slate-800 px-4 py-2 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700">
           <i className="fa-regular fa-calendar text-primary"></i>
           <span className="font-semibold text-slate-700 dark:text-slate-200">
             {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
           </span>
           <div className="h-4 w-[1px] bg-slate-200 mx-2"></div>
           <div className="text-xs text-slate-500">Current Streak: {stats.longestStreak} days</div>
        </div>
      </div>

      {/* Top Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
         <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border-t-4 border-indigo-500 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center text-white text-xl shadow-lg shadow-indigo-200 dark:shadow-none">
               <i className="fa-solid fa-fire"></i>
            </div>
            <div>
               <div className="text-2xl font-bold text-slate-800 dark:text-white">{stats.longestStreak}</div>
               <div className="text-xs text-slate-500 dark:text-slate-400">Longest Streak</div>
            </div>
         </div>
         <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border-t-4 border-sky-500 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-sky-500 flex items-center justify-center text-white text-xl shadow-lg shadow-sky-200 dark:shadow-none">
               <i className="fa-solid fa-percent"></i>
            </div>
            <div>
               <div className="text-2xl font-bold text-slate-800 dark:text-white">{stats.completionRate}%</div>
               <div className="text-xs text-slate-500 dark:text-slate-400">Overall Completion</div>
            </div>
         </div>
         <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border-t-4 border-orange-500 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-orange-500 flex items-center justify-center text-white text-xl shadow-lg shadow-orange-200 dark:shadow-none">
               <i className="fa-regular fa-calendar-check"></i>
            </div>
            <div>
               <div className="text-2xl font-bold text-slate-800 dark:text-white">{stats.weeklyCount}</div>
               <div className="text-xs text-slate-500 dark:text-slate-400">Weekly Completions</div>
            </div>
         </div>
         <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border-t-4 border-lime-500 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-lime-500 flex items-center justify-center text-white text-xl shadow-lg shadow-lime-200 dark:shadow-none">
               <i className="fa-regular fa-calendar"></i>
            </div>
            <div>
               <div className="text-2xl font-bold text-slate-800 dark:text-white">{stats.monthlyCount}</div>
               <div className="text-xs text-slate-500 dark:text-slate-400">Monthly Completions</div>
            </div>
         </div>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
         
         {/* Left Col: Habit List & Tracker */}
         <div className="lg:col-span-2 space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 p-6 min-h-[500px]">
               {/* Controls */}
               <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
                  <div className="flex items-center gap-2">
                     <div className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center gap-2 text-slate-500 dark:text-slate-300 font-bold text-sm">
                        <i className="fa-solid fa-list-check"></i> Your Habits
                     </div>
                     <div className="flex bg-slate-100 dark:bg-slate-700 rounded-lg p-1">
                        <button onClick={() => setViewMode('grid')} className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${viewMode === 'grid' ? 'bg-white dark:bg-slate-600 shadow text-primary' : 'text-slate-400'}`}>
                           <i className="fa-solid fa-table-cells"></i> Grid
                        </button>
                        <button onClick={() => setViewMode('list')} className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${viewMode === 'list' ? 'bg-white dark:bg-slate-600 shadow text-primary' : 'text-slate-400'}`}>
                           <i className="fa-solid fa-list"></i> List
                        </button>
                     </div>
                  </div>
                  <button onClick={() => setShowAddModal(true)} className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-bold shadow-lg shadow-primary/30 hover:bg-indigo-600 transition-all">
                     <i className="fa-solid fa-plus mr-2"></i> Add Habit
                  </button>
               </div>

               {/* Table Header (Days) */}
               <div className="grid grid-cols-12 gap-2 mb-4 text-center pb-2 border-b border-slate-100 dark:border-slate-700">
                  <div className="col-span-4 text-left pl-2 text-xs font-bold text-slate-400 uppercase tracking-wider">Habit</div>
                  {displayDates.map((d, i) => (
                     <div key={i} className={`col-span-1 flex flex-col items-center ${i===0 ? 'text-primary font-bold' : 'text-slate-400'}`}>
                        <span className="text-xs font-bold">{d.dayNum}</span>
                        <span className="text-[10px] uppercase">{d.dayName}</span>
                     </div>
                  ))}
               </div>

               {/* Habit Rows */}
               <div className="space-y-3">
                  {habits.length === 0 && (
                     <div className="text-center py-10 text-slate-400">
                        <i className="fa-solid fa-seedling text-4xl mb-3 opacity-50"></i>
                        <p>No habits yet. Start small today!</p>
                     </div>
                  )}
                  {habits.map(habit => (
                     <div key={habit.id} className="grid grid-cols-12 gap-2 items-center py-3 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors group">
                        {/* Name & Icon */}
                        <div className="col-span-4 flex items-center gap-3">
                           <div className={`w-2 h-8 rounded-full ${habit.color}`}></div>
                           <div className="flex-1">
                              <div className="font-bold text-slate-800 dark:text-white text-sm truncate">{habit.name}</div>
                              <div className="flex items-center gap-2 mt-1">
                                 <span className="text-[10px] bg-yellow-100 text-yellow-700 px-1.5 py-0.5 rounded font-bold flex items-center gap-1">
                                    <i className="fa-solid fa-fire text-orange-500"></i> {habit.streak}
                                 </span>
                                 <button onClick={() => {
                                     const newName = prompt("Rename Habit:", habit.name);
                                     if(newName) saveHabits(habits.map(h => h.id === habit.id ? {...h, name: newName} : h));
                                 }} className="text-slate-300 hover:text-slate-500 text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                                    <i className="fa-solid fa-pen"></i>
                                 </button>
                                 <button onClick={() => {
                                     if(confirm("Delete habit?")) saveHabits(habits.filter(h => h.id !== habit.id));
                                 }} className="text-slate-300 hover:text-red-500 text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                                    <i className="fa-solid fa-trash"></i>
                                 </button>
                              </div>
                           </div>
                        </div>

                        {/* Checkboxes for Days */}
                        {displayDates.map((d, i) => {
                           const isDone = habit.completedDates.includes(d.dateStr);
                           return (
                              <div key={i} className="col-span-1 flex justify-center">
                                 <button 
                                    onClick={() => toggleHabit(habit.id, d.dateStr)}
                                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 transform active:scale-90 ${
                                       isDone 
                                          ? 'bg-primary text-white shadow-lg shadow-primary/30' 
                                          : 'bg-slate-100 dark:bg-slate-700 text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                                    }`}
                                 >
                                    {isDone && <i className="fa-solid fa-check text-sm animate-bounce-short"></i>}
                                 </button>
                              </div>
                           );
                        })}
                     </div>
                  ))}
               </div>
               
               {/* Bulk Actions */}
               <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-700 flex flex-wrap gap-4">
                  <button onClick={exportPDF} className="px-4 py-2 bg-green-500 text-white rounded-lg text-sm font-bold shadow-lg shadow-green-500/20 hover:bg-green-600 transition-colors flex items-center gap-2">
                     <i className="fa-solid fa-file-pdf"></i> Export Premium Report
                  </button>
                  <button onClick={resetMonth} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors flex items-center gap-2">
                     <i className="fa-solid fa-rotate-right"></i> Reset Month
                  </button>
                  <button onClick={clearAll} className="px-4 py-2 bg-rose-500 text-white rounded-lg text-sm font-bold shadow-lg shadow-rose-500/20 hover:bg-rose-600 transition-colors flex items-center gap-2">
                     <i className="fa-solid fa-trash"></i> Clear All
                  </button>
               </div>

            </div>
         </div>

         {/* Right Col: Calendar & Mini Stats */}
         <div className="space-y-6">
            
            {/* Calendar */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
               <div className="flex justify-between items-center mb-6">
                  <div className="flex items-center gap-2">
                     <button onClick={() => setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() - 1)))} className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xs hover:bg-slate-200">
                        <i className="fa-solid fa-chevron-left"></i>
                     </button>
                     <h3 className="font-bold text-slate-800 dark:text-white text-sm">
                        {currentDate.toLocaleDateString('default', { month: 'long', year: 'numeric' })}
                     </h3>
                     <button onClick={() => setCurrentDate(new Date(currentDate.setMonth(currentDate.getMonth() + 1)))} className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xs hover:bg-slate-200">
                        <i className="fa-solid fa-chevron-right"></i>
                     </button>
                  </div>
               </div>
               
               <div className="grid grid-cols-7 gap-1 mb-2 text-center text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => <div key={d}>{d}</div>)}
               </div>
               <div className="grid grid-cols-7 gap-1">
                  {renderCalendar()}
               </div>
               
               <div className="mt-4 flex items-center justify-center gap-4 text-[10px] text-slate-400">
                  <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-primary"></div> Today</div>
                  <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-indigo-300"></div> Done</div>
               </div>
            </div>

            {/* Month Stats Summary */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
               <h3 className="font-bold text-slate-800 dark:text-white mb-4">Month Statistics</h3>
               <div className="grid grid-cols-2 gap-y-4 gap-x-2">
                  <div>
                     <div className="text-[10px] text-slate-400 uppercase font-bold">Total Habits</div>
                     <div className="text-xl font-bold text-slate-800 dark:text-white">{habits.length}</div>
                  </div>
                  <div>
                     <div className="text-[10px] text-slate-400 uppercase font-bold">Completed Today</div>
                     <div className="text-xl font-bold text-slate-800 dark:text-white">
                        {habits.filter(h => h.completedDates.includes(getToday())).length}/{habits.length}
                     </div>
                  </div>
                  <div>
                     <div className="text-[10px] text-slate-400 uppercase font-bold">Monthly Rate</div>
                     <div className="text-xl font-bold text-slate-800 dark:text-white">{stats.completionRate}%</div>
                  </div>
                  <div>
                     <div className="text-[10px] text-slate-400 uppercase font-bold">Total Completions</div>
                     <div className="text-xl font-bold text-slate-800 dark:text-white">{stats.monthlyCount}</div>
                  </div>
               </div>
            </div>

         </div>
      </div>

      {/* Bottom Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
         {/* Weekly Analysis */}
         <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 border-t-4 border-t-primary">
            <h3 className="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
               <i className="fa-solid fa-chart-column"></i> Weekly Analysis
            </h3>
            <div className="h-48">
               <Bar 
                  ref={weeklyChartRef}
                  data={getWeeklyChartData()} 
                  options={{ 
                     responsive: true, 
                     maintainAspectRatio: false, 
                     plugins: { legend: { display: false } },
                     scales: { x: { grid: { display: false } }, y: { display: false } }
                  }} 
               />
            </div>
         </div>

         {/* Habit Performance (Status List) */}
         <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 border-t-4 border-t-blue-500">
            <h3 className="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
               <i className="fa-solid fa-chart-pie"></i> Habit Performance
            </h3>
            <div className="h-48 overflow-y-auto pr-2 space-y-3">
               {habits.map(h => {
                   const total = 30; // Approx month
                   const done = h.completedDates.length; // Naive for this month
                   const rate = (done / total) * 100;
                   let status = 'Needs Improvement';
                   let color = 'text-red-500';
                   if (rate > 50) { status = 'Good'; color = 'text-orange-500'; }
                   if (rate > 80) { status = 'Excellent'; color = 'text-green-500'; }

                   return (
                      <div key={h.id} className="flex justify-between items-center text-sm">
                         <span className="font-medium text-slate-700 dark:text-slate-300">{h.name}</span>
                         <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-bold ${color}`}>{status}</span>
                            <div className={`w-2 h-2 rounded-full ${color.replace('text-', 'bg-')}`}></div>
                         </div>
                      </div>
                   );
               })}
               {habits.length === 0 && <p className="text-xs text-slate-400 text-center mt-10">No habits to analyze</p>}
            </div>
            {habits.length > 0 && (
               <div className="mt-4 flex justify-between text-[10px] text-slate-400 px-2">
                  <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-500"></div> Excellent (&gt;80%)</div>
                  <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-orange-500"></div> Good</div>
                  <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-red-500"></div> Poor (&lt;50%)</div>
               </div>
            )}
         </div>

         {/* 30-Day Trend */}
         <div className="md:col-span-2 lg:col-span-1 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 border-t-4 border-t-orange-500">
            <h3 className="font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
               <i className="fa-solid fa-arrow-trend-up"></i> 30-Day Progress Trend
            </h3>
            <div className="h-48">
               <Line 
                  ref={trendChartRef}
                  data={getTrendChartData()} 
                  options={{ 
                     responsive: true, 
                     maintainAspectRatio: false, 
                     plugins: { legend: { display: false } },
                     scales: { 
                        x: { display: false }, 
                        y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } } 
                     },
                     elements: { point: { radius: 0, hitRadius: 10 } }
                  }} 
               />
            </div>
         </div>
      </div>

      {/* --- Motivation Carousel --- */}
      <div className="mt-8 bg-gradient-to-r from-violet-600 to-indigo-600 rounded-2xl p-6 text-center text-white relative overflow-hidden shadow-lg">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-white/20 via-white/50 to-white/20"></div>
        {/* Decorative elements */}
        <div className="absolute -top-10 -left-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
        <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
        
        <div key={quoteIndex} className="transition-all duration-500 transform relative z-10">
           <i className="fa-solid fa-quote-left text-3xl text-white/20 mb-2 block animate-pulse"></i>
           <p className="text-lg md:text-xl font-light italic font-serif leading-relaxed">"{HABIT_QUOTES[quoteIndex]}"</p>
           <div className="mt-4 flex justify-center gap-2">
              {HABIT_QUOTES.map((_, i) => (
                <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === quoteIndex ? 'w-8 bg-white' : 'w-2 bg-white/30'}`}></div>
              ))}
           </div>
        </div>
      </div>

      {/* Add Habit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-2xl shadow-2xl p-6 animate-scale-in">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-4">Create New Habit</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Habit Name</label>
                <input 
                  value={newHabitName}
                  onChange={(e) => setNewHabitName(e.target.value)}
                  placeholder="e.g. Read 30 mins"
                  className="w-full px-4 py-2 rounded-lg border dark:bg-slate-700 dark:border-slate-600 dark:text-white"
                />
              </div>
              
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Icon</label>
                 <div className="flex gap-2 overflow-x-auto pb-2">
                    {['fa-star', 'fa-book', 'fa-dumbbell', 'fa-glass-water', 'fa-person-running', 'fa-bed', 'fa-utensils'].map(icon => (
                       <button 
                         key={icon}
                         onClick={() => setNewHabitIcon(icon)}
                         className={`w-10 h-10 rounded-lg flex-shrink-0 flex items-center justify-center transition-colors ${newHabitIcon === icon ? 'bg-primary text-white' : 'bg-slate-100 text-slate-400'}`}
                       >
                          <i className={`fa-solid ${icon}`}></i>
                       </button>
                    ))}
                 </div>
              </div>

              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Color Theme</label>
                 <div className="flex gap-2">
                    {['bg-indigo-500', 'bg-red-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500'].map(color => (
                       <button 
                         key={color}
                         onClick={() => setNewHabitColor(color)}
                         className={`w-8 h-8 rounded-full ${color} ${newHabitColor === color ? 'ring-2 ring-offset-2 ring-slate-400' : ''}`}
                       ></button>
                    ))}
                 </div>
              </div>

            </div>
            <div className="flex justify-end gap-3 mt-8">
              <button onClick={() => setShowAddModal(false)} className="px-4 py-2 text-slate-500 hover:bg-slate-100 rounded-lg font-medium">Cancel</button>
              <button onClick={addHabit} className="px-6 py-2 bg-primary text-white rounded-lg font-bold shadow-lg shadow-primary/30">Create Habit</button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="text-center text-xs text-slate-300 pt-8 pb-4 border-t border-slate-100 dark:border-slate-800">
         © 2026 Student Life Dashboard. All rights reserved. | Premium Edition v2.0.0
         <div className="mt-1">Habit data syncs automatically across all pages | Tap on calendar days for detailed reports</div>
      </div>

    </div>
  );
};

export default HabitTracker;