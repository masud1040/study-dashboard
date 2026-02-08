import React, { useState, useEffect, useRef } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

// --- Types ---
interface Subject {
  id: string;
  name: string;
  color: string;
  targetHours: number; // Monthly target
}

interface Session {
  id: string;
  subjectId: string;
  startTime: string; // ISO String
  duration: number; // minutes
  date: string; // YYYY-MM-DD for easier filtering
}

interface Assignment {
  id: string;
  subjectId: string;
  topic: string;
  deadline: string; // YYYY-MM-DD
}

// --- Motivational Quotes ---
const MOTIVATION_QUOTES = [
  "Success is the sum of small efforts, repeated day in and day out.",
  "The secret of getting ahead is getting started.",
  "Don't watch the clock; do what it does. Keep going.",
  "The expert in anything was once a beginner.",
  "Motivation is what gets you started. Habit is what keeps you going.",
  "Your future is created by what you do today, not tomorrow.",
  "Believe you can and you're halfway there.",
  "Study hard, for the well is deep, and our brains are shallow.",
  "There are no shortcuts to any place worth going.",
  "Failure is the opportunity to begin again more intelligently.",
  "Education is the passport to the future.",
  "Push yourself, because no one else is going to do it for you."
];

const StudyTracker: React.FC = () => {
  // --- State ---
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  
  // Timer State
  const [activeSession, setActiveSession] = useState<{subjectId: string, startTime: number} | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  
  // Subject Management State
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [subjectForm, setSubjectForm] = useState({ id: '', name: '', targetHours: 20 });
  const [isEditing, setIsEditing] = useState(false);

  // Assignment Management State
  const [showAssignmentForm, setShowAssignmentForm] = useState(false);
  const [assignmentForm, setAssignmentForm] = useState({ id: '', subjectId: '', topic: '', deadline: '' });
  const [assignmentSubjectName, setAssignmentSubjectName] = useState(''); // Allow typing new subject
  const [isEditingAssignment, setIsEditingAssignment] = useState(false);
  
  // Manual Entry State
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualEntry, setManualEntry] = useState({ subjectId: '', date: new Date().toISOString().split('T')[0], hours: 0, minutes: 0 });

  // Date/Calendar State
  const [currentDate] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);

  // Motivation State
  const [quoteIndex, setQuoteIndex] = useState(0);

  // Refs for Charts
  const timerRef = useRef<number | null>(null);
  const weeklyChartRef = useRef<any>(null);
  const distChartRef = useRef<any>(null);

  // --- Effects ---

  // Load Data
  useEffect(() => {
    const savedSubjects = localStorage.getItem('subjects');
    const savedSessions = localStorage.getItem('study_sessions');
    const savedAssignments = localStorage.getItem('study_assignments');

    if (savedSubjects) {
      const parsed = JSON.parse(savedSubjects);
      setSubjects(parsed);
      if (parsed.length > 0) setSelectedSubjectId(parsed[0].id);
    } 

    if (savedSessions) setSessions(JSON.parse(savedSessions));

    // Load Assignments & Auto-delete expired
    if (savedAssignments) {
        const parsedAssignments = JSON.parse(savedAssignments);
        const today = new Date().toISOString().split('T')[0];
        
        // Auto-delete: Keep only if deadline is today or in future
        const validAssignments = parsedAssignments.filter((a: Assignment) => a.deadline >= today);
        
        if (validAssignments.length !== parsedAssignments.length) {
            localStorage.setItem('study_assignments', JSON.stringify(validAssignments));
        }
        setAssignments(validAssignments);
    }
  }, []);

  // Timer Logic
  useEffect(() => {
    if (activeSession) {
      timerRef.current = window.setInterval(() => {
        setElapsed(Math.floor((Date.now() - activeSession.startTime) / 1000));
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [activeSession]);

  // Quote Rotation
  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIndex((prev) => (prev + 1) % MOTIVATION_QUOTES.length);
    }, 4000); // 4 seconds per quote
    return () => clearInterval(interval);
  }, []);

  // --- Helper Functions ---

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')} : ${m.toString().padStart(2, '0')} : ${s.toString().padStart(2, '0')}`;
  };

  const getStats = () => {
    const now = new Date();
    const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const todayStr = new Date().toISOString().split('T')[0];

    let total = 0, today = 0, week = 0, month = 0;

    sessions.forEach(s => {
      total += s.duration;
      if (s.date === todayStr) today += s.duration;
      if (new Date(s.date) >= startOfWeek) week += s.duration;
      if (new Date(s.date) >= startOfMonth) month += s.duration;
    });

    return {
      total: (total / 60).toFixed(1),
      today: (today / 60).toFixed(1),
      week: (week / 60).toFixed(1),
      month: (month / 60).toFixed(1)
    };
  };

  const getSubjectProgress = (subjectId: string) => {
    const totalMinutes = sessions
      .filter(s => s.subjectId === subjectId)
      .reduce((acc, curr) => acc + curr.duration, 0);
    return (totalMinutes / 60);
  };

  // --- Actions ---

  const toggleTimer = () => {
    if (activeSession) {
      // Stop
      const durationMin = Math.ceil(elapsed / 60); // Round up for very short sessions
      if (durationMin > 0) {
        const newSession: Session = {
          id: Date.now().toString(),
          subjectId: activeSession.subjectId,
          startTime: new Date(activeSession.startTime).toISOString(),
          duration: durationMin,
          date: new Date().toISOString().split('T')[0]
        };
        const updatedSessions = [newSession, ...sessions];
        setSessions(updatedSessions);
        localStorage.setItem('study_sessions', JSON.stringify(updatedSessions));
      }
      setActiveSession(null);
      setElapsed(0);
    } else {
      // Start
      if (!selectedSubjectId) return alert("Select a subject first");
      setActiveSession({ subjectId: selectedSubjectId, startTime: Date.now() });
    }
  };

  const saveManualEntry = () => {
    const totalMinutes = (parseInt(manualEntry.hours as any) || 0) * 60 + (parseInt(manualEntry.minutes as any) || 0);
    if (totalMinutes <= 0 || !manualEntry.subjectId) return;

    const newSession: Session = {
      id: Date.now().toString(),
      subjectId: manualEntry.subjectId,
      startTime: new Date().toISOString(), // Just a placeholder
      duration: totalMinutes,
      date: manualEntry.date
    };

    const updatedSessions = [newSession, ...sessions];
    setSessions(updatedSessions);
    localStorage.setItem('study_sessions', JSON.stringify(updatedSessions));
    setShowManualModal(false);
    setManualEntry({ subjectId: '', date: new Date().toISOString().split('T')[0], hours: 0, minutes: 0 });
  };

  // --- Subject Management (Add/Edit/Delete) ---

  const deleteSubject = (id: string) => {
    // Safety Check: Active Session
    if (activeSession && activeSession.subjectId === id) {
        alert("Cannot delete this subject because a study timer is currently running for it. Please stop the session first.");
        return;
    }

    // Use current state to filter
    const updatedSubjects = subjects.filter(s => s.id !== id);
    const updatedSessions = sessions.filter(s => s.subjectId !== id);
    const updatedAssignments = assignments.filter(a => a.subjectId !== id);

    // Update State
    setSubjects(updatedSubjects);
    setSessions(updatedSessions);
    setAssignments(updatedAssignments);
    
    // Update Storage
    localStorage.setItem('subjects', JSON.stringify(updatedSubjects));
    localStorage.setItem('study_sessions', JSON.stringify(updatedSessions));
    localStorage.setItem('study_assignments', JSON.stringify(updatedAssignments));
    
    // Handle Active Selection
    if (selectedSubjectId === id) {
        setSelectedSubjectId(updatedSubjects.length > 0 ? updatedSubjects[0].id : '');
    }
    
    // Notify App
    window.dispatchEvent(new Event('storage'));
  };

  const clearAllSubjects = () => {
    if (window.confirm("Are you sure you want to delete ALL subjects? This will permanently remove all subjects, study sessions, and assignments.")) {
      setSubjects([]);
      setSessions([]);
      setAssignments([]);
      setSelectedSubjectId('');
      if (activeSession) setActiveSession(null);
      
      localStorage.removeItem('subjects');
      localStorage.removeItem('study_sessions');
      localStorage.removeItem('study_assignments');
      
      window.dispatchEvent(new Event('storage'));
    }
  };

  const handleSaveSubject = () => {
    // Logic: If editing and name is empty, delete
    if (!subjectForm.name.trim()) {
        if (isEditing) {
            if(window.confirm("Subject name is empty. Delete this subject?")) {
               deleteSubject(subjectForm.id);
               setIsEditing(false);
               setShowSubjectForm(false);
            }
        }
        return;
    }

    let updatedSubjects = [...subjects];
    let newId = '';
    
    if (isEditing) {
      updatedSubjects = updatedSubjects.map(s => 
        s.id === subjectForm.id 
          ? { ...s, name: subjectForm.name, targetHours: Number(subjectForm.targetHours) }
          : s
      );
    } else {
      const newSub: Subject = {
        id: Date.now().toString(),
        name: subjectForm.name,
        color: '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0'),
        targetHours: Number(subjectForm.targetHours)
      };
      updatedSubjects.push(newSub);
      newId = newSub.id;
    }

    setSubjects(updatedSubjects);
    localStorage.setItem('subjects', JSON.stringify(updatedSubjects));
    
    // Auto select if first one
    if (!isEditing && subjects.length === 0 && newId) {
        setSelectedSubjectId(newId);
    }
    
    // Reset Form
    setSubjectForm({ id: '', name: '', targetHours: 20 });
    setIsEditing(false);
    setShowSubjectForm(false);
  };

  const startEditSubject = (e: React.MouseEvent, subject: Subject) => {
    e.stopPropagation();
    setSubjectForm({ id: subject.id, name: subject.name, targetHours: subject.targetHours });
    setIsEditing(true);
    setShowSubjectForm(true);
  };

  // --- Assignment Management ---

  const deleteAssignment = (id: string) => {
      const updated = assignments.filter(a => a.id !== id);
      setAssignments(updated);
      localStorage.setItem('study_assignments', JSON.stringify(updated));
  };

  const clearAllAssignments = () => {
    if (window.confirm("Are you sure you want to delete ALL upcoming assignments?")) {
      setAssignments([]);
      localStorage.removeItem('study_assignments');
      window.dispatchEvent(new Event('storage'));
    }
  };

  const handleSaveAssignment = () => {
    // Logic: If editing and topic is empty, delete
    if (!assignmentForm.topic.trim()) {
        if (isEditingAssignment) {
            if(window.confirm("Topic is empty. Delete this assignment?")) {
                deleteAssignment(assignmentForm.id);
                setIsEditingAssignment(false);
                setShowAssignmentForm(false);
            }
        } else {
            alert("Please enter a topic");
        }
        return;
    }

    if (!assignmentSubjectName.trim()) {
        alert("Please select or enter a subject");
        return;
    }

    if (!assignmentForm.deadline) {
        alert("Please select a deadline");
        return;
    }

    // Handle Manual Subject Logic
    let finalSubjectId = assignmentForm.subjectId;
    
    // If user typed a name, find if it exists or create new
    if (assignmentSubjectName) {
        const existingSubject = subjects.find(s => s.name.toLowerCase() === assignmentSubjectName.toLowerCase());
        if (existingSubject) {
            finalSubjectId = existingSubject.id;
        } else {
            // Create new subject automatically
            const newSub: Subject = {
                id: Date.now().toString(),
                name: assignmentSubjectName,
                color: '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0'),
                targetHours: 10 // Default
            };
            const updatedSubjects = [...subjects, newSub];
            setSubjects(updatedSubjects);
            localStorage.setItem('subjects', JSON.stringify(updatedSubjects));
            finalSubjectId = newSub.id;
        }
    }

    let updatedAssignments = [...assignments];

    if (isEditingAssignment) {
        updatedAssignments = updatedAssignments.map(a => 
            a.id === assignmentForm.id 
                ? { ...a, subjectId: finalSubjectId, topic: assignmentForm.topic, deadline: assignmentForm.deadline }
                : a
        );
    } else {
        const newAssignment: Assignment = {
            id: Date.now().toString(),
            subjectId: finalSubjectId,
            topic: assignmentForm.topic,
            deadline: assignmentForm.deadline
        };
        updatedAssignments.push(newAssignment);
    }

    // Sort by deadline
    updatedAssignments.sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());

    setAssignments(updatedAssignments);
    localStorage.setItem('study_assignments', JSON.stringify(updatedAssignments));
    
    setAssignmentForm({ id: '', subjectId: '', topic: '', deadline: '' });
    setAssignmentSubjectName('');
    setIsEditingAssignment(false);
    setShowAssignmentForm(false);
  };

  const startEditAssignment = (assignment: Assignment) => {
      const subject = subjects.find(s => s.id === assignment.subjectId);
      setAssignmentForm(assignment);
      setAssignmentSubjectName(subject ? subject.name : '');
      setIsEditingAssignment(true);
      setShowAssignmentForm(true);
  };

  // --- Premium Report Generation ---
  const downloadStudyReport = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const user = JSON.parse(localStorage.getItem('student_user') || '{}');
    const userName = user.name || 'Student';

    // 1. Header
    doc.setFillColor(79, 70, 229); // Indigo-600
    doc.rect(0, 0, pageWidth, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("STUDY TRACKER REPORT", pageWidth / 2, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text("Premium Academic Analysis", pageWidth / 2, 30, { align: 'center' });

    // 2. User Info
    doc.setTextColor(50, 50, 50);
    doc.setFontSize(10);
    doc.text(`Student: ${userName}`, 14, 50);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 55);

    // 3. Executive Summary
    const stats = getStats();
    // Find top subject
    let topSubName = "N/A";
    let maxDuration = 0;
    subjects.forEach(s => {
       const d = sessions.filter(x => x.subjectId === s.id).reduce((a,b) => a + b.duration, 0);
       if(d > maxDuration) { maxDuration = d; topSubName = s.name; }
    });

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Executive Summary", 14, 70);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const summary = `You have logged a total of ${stats.total} hours of study time across ${subjects.length} subjects. Your most studied subject is ${topSubName}. This week, you achieved ${stats.week} hours of focus time. You have ${assignments.length} pending assignments.`;
    doc.text(doc.splitTextToSize(summary, pageWidth - 28), 14, 77);

    // 4. Metrics Table
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Study Metrics", 14, 95);

    autoTable(doc, {
      startY: 100,
      head: [['Metric', 'Value', 'Assessment']],
      body: [
        ['Total Hours', `${stats.total} hrs`, 'Accumulated'],
        ['This Week', `${stats.week} hrs`, parseFloat(stats.week) > 10 ? 'Excellent' : 'Good'],
        ['Top Subject', topSubName, 'Highest Focus'],
        ['Active Subjects', subjects.length, 'Tracked'],
        ['Assignments', assignments.length, 'Pending']
      ],
      theme: 'striped',
      headStyles: { fillColor: [79, 70, 229] }
    });

    // 5. Subject Breakdown Table
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Subject Breakdown", 14, (doc as any).lastAutoTable.finalY + 15);

    const subRows = subjects.map(s => {
        const h = getSubjectProgress(s.id);
        const p = Math.min(100, Math.round((h / s.targetHours) * 100));
        return [s.name, `${h.toFixed(1)} hrs`, `${s.targetHours} hrs`, `${p}%`];
    });

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 20,
      head: [['Subject', 'Hours Studied', 'Target', 'Progress']],
      body: subRows,
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229] }
    });

    // 6. Charts
    let chartY = (doc as any).lastAutoTable.finalY + 20;
    if (chartY > pageHeight - 100) { doc.addPage(); chartY = 20; }

    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Visual Analytics", 14, chartY);

    if (weeklyChartRef.current && distChartRef.current) {
         const img1 = weeklyChartRef.current.toBase64Image();
         const img2 = distChartRef.current.toBase64Image();
         doc.addImage(img1, 'PNG', 14, chartY + 10, 80, 50);
         doc.addImage(img2, 'PNG', 110, chartY + 10, 80, 50);
    }

    // Footer
    const pageCount = (doc as any).internal.getNumberOfPages();
    for(let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text(`Page ${i} of ${pageCount} | Student Life Dashboard - Premium Study Report`, pageWidth / 2, pageHeight - 10, { align: 'center' });
    }

    doc.save(`Study_Report_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // --- Calendar Helpers ---
  const renderCalendar = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const days = [];
    // Padding
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`pad-${i}`} className="h-10"></div>);
    }
    // Days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${(month + 1).toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
      const daySessions = sessions.filter(s => s.date === dateStr);
      const hasData = daySessions.length > 0;
      const isSelected = selectedCalendarDate === dateStr;
      const isToday = dateStr === new Date().toISOString().split('T')[0];

      days.push(
        <button
          key={d}
          onClick={() => setSelectedCalendarDate(dateStr)}
          className={`h-10 w-10 rounded-lg flex flex-col items-center justify-center text-sm font-medium transition-all relative
            ${isSelected ? 'bg-primary text-white shadow-lg shadow-primary/40' : 'hover:bg-slate-100 text-slate-700'}
            ${isToday && !isSelected ? 'border border-primary text-primary' : ''}
          `}
        >
          {d}
          {hasData && !isSelected && (
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 absolute bottom-1"></div>
          )}
        </button>
      );
    }
    return days;
  };

  // --- Charts Data ---
  const weeklyData = {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    datasets: [{
      label: 'Hours',
      data: [0,0,0,0,0,0,0], 
      backgroundColor: '#6366f1',
      borderRadius: 4
    }]
  };
  
  // Real Weekly Data Calculation
  const last7Days = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.toISOString().split('T')[0];
  }).reverse();
  
  weeklyData.labels = last7Days.map(d => new Date(d).toLocaleDateString('en-US', { weekday: 'short' }));
  weeklyData.datasets[0].data = last7Days.map(dateStr => {
    const mins = sessions.filter(s => s.date === dateStr).reduce((acc, curr) => acc + curr.duration, 0);
    return parseFloat((mins / 60).toFixed(1));
  });

  const doughnutData = {
    labels: subjects.length ? subjects.map(s => s.name) : ['No Subjects'],
    datasets: [{
      data: subjects.length ? subjects.map(s => getSubjectProgress(s.id)) : [1],
      backgroundColor: subjects.length ? subjects.map(s => s.color) : ['#e2e8f0'],
      borderWidth: 0
    }]
  };

  const stats = getStats();

  return (
    <div className="space-y-8 animate-fade-in relative pb-10">
      
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
           <h2 className="text-3xl font-bold text-slate-800 dark:text-white">Study Tracker</h2>
           <p className="text-slate-500 dark:text-slate-400">Track, analyze, and optimize your study sessions</p>
        </div>
        <div className="flex items-center gap-3">
            <button onClick={downloadStudyReport} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-bold shadow-md transition-all flex items-center gap-2">
                <i className="fa-solid fa-file-pdf"></i> Premium Report
            </button>
            <div className="flex items-center gap-3 bg-white dark:bg-slate-800 px-4 py-2 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700">
                <i className="fa-regular fa-calendar text-primary"></i>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </span>
            </div>
        </div>
      </div>

      {/* --- Timer Banner --- */}
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-3xl p-6 md:p-10 shadow-xl shadow-indigo-500/20 text-white flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden">
        {/* Decorative Circles */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-5 rounded-full -mr-20 -mt-20"></div>
        <div className="absolute bottom-0 left-0 w-40 h-40 bg-white opacity-5 rounded-full -ml-10 -mb-10"></div>

        <div className="flex items-center gap-6 z-10">
          <div className={`w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-3xl shadow-inner ${activeSession ? 'animate-pulse' : ''}`}>
             <i className="fa-solid fa-clock"></i>
          </div>
          <div>
            <h3 className="text-xl font-bold opacity-90">{activeSession ? 'Focus Mode On' : 'Ready to Study?'}</h3>
            <p className="text-indigo-100 text-sm">{activeSession ? 'Keep going! You are doing great.' : 'Select a subject and start your timer'}</p>
          </div>
        </div>

        <div className="flex flex-col items-center z-10">
           <div className="text-6xl font-mono font-bold tracking-wider drop-shadow-lg">
             {activeSession ? formatTime(elapsed) : '00 : 00 : 00'}
           </div>
        </div>

        <div className="flex items-center gap-4 z-10 w-full md:w-auto">
          <select 
            className="bg-white/10 border border-white/20 text-white rounded-xl px-4 py-3 focus:outline-none focus:bg-white/20 transition-colors w-full md:w-48"
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            disabled={activeSession !== null}
          >
            <option value="" className="text-slate-800">Select Subject</option>
            {subjects.map(s => <option key={s.id} value={s.id} className="text-slate-800">{s.name}</option>)}
          </select>
          
          <button 
            onClick={toggleTimer}
            className={`px-8 py-3 rounded-xl font-bold shadow-lg transition-all transform hover:scale-105 flex items-center gap-2 whitespace-nowrap
              ${activeSession ? 'bg-rose-500 hover:bg-rose-600 text-white' : 'bg-lime-400 hover:bg-lime-500 text-slate-900'}
            `}
          >
            <i className={`fa-solid ${activeSession ? 'fa-stop' : 'fa-play'}`}></i>
            {activeSession ? 'Stop Session' : 'Start Timer'}
          </button>
        </div>
      </div>

      {/* --- Stats Cards --- */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Study Hours', value: stats.total, icon: 'fa-chart-simple', color: 'bg-indigo-500' },
          { label: "Today's Hours", value: stats.today, icon: 'fa-calendar-day', color: 'bg-sky-500' },
          { label: 'This Week', value: stats.week, icon: 'fa-calendar-week', color: 'bg-orange-500' },
          { label: 'This Month', value: stats.month, icon: 'fa-calendar', color: 'bg-emerald-500' },
        ].map((stat, i) => (
          <div key={i} className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center gap-4 hover:-translate-y-1 transition-transform">
            <div className={`w-12 h-12 rounded-xl ${stat.color} flex items-center justify-center text-white text-lg shadow-md`}>
              <i className={`fa-solid ${stat.icon}`}></i>
            </div>
            <div>
              <div className="text-2xl font-bold text-slate-800 dark:text-white">{stat.value}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* --- Left Column: Subjects & Assignments --- */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Subjects Section */}
          <div className="space-y-6">
            <div className="flex justify-between items-center">
               <div className="flex items-center gap-4">
                   <h3 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                     <i className="fa-solid fa-book-open text-primary"></i> Your Subjects
                   </h3>
                   {subjects.length > 0 && (
                     <button onClick={clearAllSubjects} className="text-xs text-red-500 hover:text-red-600 hover:underline font-bold transition-colors">
                        Clear All
                     </button>
                   )}
               </div>
               <div className="flex gap-2">
                 <button 
                  onClick={() => {
                    setSubjectForm({ id: '', name: '', targetHours: 20 });
                    setIsEditing(false);
                    setShowSubjectForm(!showSubjectForm);
                  }} 
                  className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium shadow-lg shadow-primary/30 hover:bg-indigo-600 transition-colors"
                 >
                   <i className="fa-solid fa-plus mr-1"></i> Add Subject
                 </button>
               </div>
            </div>

            {showSubjectForm && (
              <div className="bg-slate-100 dark:bg-slate-700 p-6 rounded-xl animate-fade-in border border-slate-200 dark:border-slate-600">
                <h4 className="font-bold text-slate-800 dark:text-white mb-3">{isEditing ? 'Edit Subject' : 'New Subject'}</h4>
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1">
                    <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Subject Name</label>
                    <input 
                      value={subjectForm.name}
                      onChange={(e) => setSubjectForm({...subjectForm, name: e.target.value})}
                      placeholder="Enter subject name..."
                      className="w-full px-4 py-2 rounded-lg border focus:ring-2 focus:ring-primary dark:bg-slate-800 dark:text-white dark:border-slate-600"
                    />
                  </div>
                  <div className="w-full md:w-40">
                    <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Target (Hours)</label>
                     <input 
                      type="number"
                      value={subjectForm.targetHours}
                      onChange={(e) => setSubjectForm({...subjectForm, targetHours: Number(e.target.value)})}
                      placeholder="20"
                      className="w-full px-4 py-2 rounded-lg border focus:ring-2 focus:ring-primary dark:bg-slate-800 dark:text-white dark:border-slate-600"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                     <button onClick={handleSaveSubject} className="px-6 py-2 bg-green-500 text-white rounded-lg font-bold hover:bg-green-600 h-[42px]">Save</button>
                     <button onClick={() => setShowSubjectForm(false)} className="px-4 py-2 text-slate-500 hover:bg-slate-200 rounded-lg h-[42px]">Cancel</button>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-4">
              {subjects.length === 0 && <p className="text-center text-slate-400 py-4">No subjects added yet. Add a subject to start tracking.</p>}
              {subjects.map(subject => {
                const hours = getSubjectProgress(subject.id);
                const percent = Math.min((hours / subject.targetHours) * 100, 100);
                
                return (
                  <div key={subject.id} className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 relative group transition-all hover:shadow-md">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl shadow-sm" style={{ backgroundColor: subject.color }}>
                          <i className="fa-solid fa-book"></i>
                        </div>
                        <div>
                          <h4 className="text-lg font-bold text-slate-800 dark:text-white">{subject.name}</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400">Target: {subject.targetHours} hours/month</p>
                        </div>
                      </div>
                      <div className="flex gap-2 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => startEditSubject(e, subject)} 
                          className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-primary flex items-center justify-center"
                          title="Edit Subject"
                        >
                          <i className="fa-solid fa-pen text-xs"></i>
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); if(confirm("Delete subject?")) deleteSubject(subject.id); }} 
                          className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-red-500 flex items-center justify-center"
                           title="Delete Subject"
                        >
                          <i className="fa-solid fa-trash text-xs"></i>
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-between text-sm font-bold text-slate-600 dark:text-slate-300 mb-1">
                      <span>Progress</span>
                      <span>{percent.toFixed(1)}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden mb-4">
                      <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${percent}%`, backgroundColor: subject.color }}></div>
                    </div>

                    <div className="flex justify-between items-center">
                      <div className="text-xs text-slate-400">
                        <span className="font-bold text-slate-800 dark:text-white">{hours.toFixed(1)} hours</span> studied
                      </div>
                      <button 
                        onClick={() => {
                          setManualEntry(prev => ({ ...prev, subjectId: subject.id }));
                          setShowManualModal(true);
                        }}
                        className="px-4 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 text-xs font-bold rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
                      >
                        <i className="fa-solid fa-circle-plus mr-1"></i> Add Manual Time
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Assignments Section */}
          <div className="space-y-6">
             <div className="flex justify-between items-center">
               <div className="flex items-center gap-4">
                   <h3 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                     <i className="fa-solid fa-clipboard-list text-orange-500"></i> Upcoming Assignments
                   </h3>
                   {assignments.length > 0 && (
                     <button onClick={clearAllAssignments} className="text-xs text-red-500 hover:text-red-600 hover:underline font-bold transition-colors">
                        Clear All
                     </button>
                   )}
               </div>
               <button 
                  onClick={() => {
                    setAssignmentForm({ id: '', subjectId: '', topic: '', deadline: '' });
                    setAssignmentSubjectName('');
                    setIsEditingAssignment(false);
                    setShowAssignmentForm(!showAssignmentForm);
                  }}
                  className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium shadow-lg shadow-orange-500/30 hover:bg-orange-600 transition-colors"
               >
                 <i className="fa-solid fa-plus mr-1"></i> Add Assignment
               </button>
             </div>

             {/* Assignment Form */}
             {showAssignmentForm && (
               <div className="bg-slate-100 dark:bg-slate-700 p-6 rounded-xl animate-slide-down border border-slate-200 dark:border-slate-600">
                  <h4 className="font-bold text-slate-800 dark:text-white mb-3">{isEditingAssignment ? 'Edit Assignment' : 'New Assignment'}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                     <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Subject</label>
                        <input 
                           list="subjects-list"
                           value={assignmentSubjectName}
                           onChange={(e) => setAssignmentSubjectName(e.target.value)}
                           placeholder="Select or type subject..."
                           className="w-full px-4 py-2 rounded-lg border focus:ring-2 focus:ring-orange-500 dark:bg-slate-800 dark:text-white dark:border-slate-600"
                        />
                        <datalist id="subjects-list">
                           {subjects.map(s => <option key={s.id} value={s.name} />)}
                        </datalist>
                     </div>
                     <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Topic</label>
                        <input 
                           value={assignmentForm.topic}
                           onChange={(e) => setAssignmentForm({...assignmentForm, topic: e.target.value})}
                           placeholder="e.g. Chapter 5 Summary"
                           className="w-full px-4 py-2 rounded-lg border focus:ring-2 focus:ring-orange-500 dark:bg-slate-800 dark:text-white dark:border-slate-600"
                        />
                     </div>
                     <div>
                        <label className="block text-xs font-bold text-slate-500 mb-1 uppercase">Last Date</label>
                        <input 
                           type="date"
                           value={assignmentForm.deadline}
                           onChange={(e) => setAssignmentForm({...assignmentForm, deadline: e.target.value})}
                           className="w-full px-4 py-2 rounded-lg border focus:ring-2 focus:ring-orange-500 dark:bg-slate-800 dark:text-white dark:border-slate-600"
                        />
                     </div>
                  </div>
                  <div className="flex justify-end gap-2">
                     <button onClick={() => setShowAssignmentForm(false)} className="px-4 py-2 text-slate-500 hover:bg-slate-200 rounded-lg">Cancel</button>
                     <button onClick={handleSaveAssignment} className="px-6 py-2 bg-orange-500 text-white rounded-lg font-bold hover:bg-orange-600">Save Assignment</button>
                  </div>
               </div>
             )}

             {/* Assignments List */}
             <div className="space-y-3">
                {assignments.length === 0 ? (
                   <div className="text-center py-8 bg-slate-50 dark:bg-slate-800 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-slate-400">
                      <p>No pending assignments. Assignments are auto-deleted after the deadline passes.</p>
                   </div>
                ) : (
                   assignments.map(assign => {
                      const subject = subjects.find(s => s.id === assign.subjectId);
                      const isDueSoon = new Date(assign.deadline).getTime() - new Date().getTime() < 3 * 24 * 60 * 60 * 1000;
                      return (
                         <div key={assign.id} className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md transition-all group">
                            <div className="flex items-center gap-4">
                               <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold" style={{ backgroundColor: subject?.color || '#ccc' }}>
                                  {subject?.name.substring(0, 1) || '?'}
                               </div>
                               <div>
                                  <h4 className="font-bold text-slate-800 dark:text-white">{assign.topic}</h4>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">{subject?.name} • Due: {assign.deadline}</p>
                               </div>
                            </div>
                            <div className="flex items-center gap-3">
                               {isDueSoon && <span className="text-[10px] font-bold text-red-500 bg-red-50 dark:bg-red-900/20 px-2 py-1 rounded animate-pulse">Due Soon</span>}
                               <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button onClick={() => startEditAssignment(assign)} className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-primary flex items-center justify-center">
                                     <i className="fa-solid fa-pen text-xs"></i>
                                  </button>
                                  <button onClick={() => { if(confirm("Delete assignment?")) deleteAssignment(assign.id); }} className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-red-500 flex items-center justify-center">
                                     <i className="fa-solid fa-trash text-xs"></i>
                                  </button>
                               </div>
                            </div>
                         </div>
                      );
                   })
                )}
             </div>
          </div>

        </div>

        {/* --- Right Column: Calendar & Charts --- */}
        <div className="space-y-6">
          
          {/* Calendar Widget */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-slate-800 dark:text-white">Study Calendar</h3>
              <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
                {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
              </div>
            </div>
            
            <div className="grid grid-cols-7 gap-1 mb-2 text-center text-xs font-bold text-slate-400">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <div key={d}>{d}</div>)}
            </div>
            
            <div className="grid grid-cols-7 gap-1">
              {renderCalendar()}
            </div>
            
            <div className="flex items-center justify-center gap-4 mt-4 text-[10px] text-slate-400">
               <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-primary"></div> Selected</div>
               <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-500"></div> Studied</div>
            </div>
          </div>

          {/* Charts */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
             <h3 className="font-bold text-slate-800 dark:text-white mb-4 text-sm flex items-center gap-2">
               <i className="fa-solid fa-chart-bar text-primary"></i> Weekly Progress
             </h3>
             <div className="h-40">
               <Bar 
                 ref={weeklyChartRef}
                 data={weeklyData} 
                 options={{ 
                   responsive: true, 
                   maintainAspectRatio: false,
                   plugins: { legend: { display: false } },
                   scales: { x: { grid: { display: false } }, y: { display: false } }
                 }} 
               />
             </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700">
             <h3 className="font-bold text-slate-800 dark:text-white mb-4 text-sm flex items-center gap-2">
               <i className="fa-solid fa-chart-pie text-orange-500"></i> Overall Distribution
             </h3>
             <div className="h-40 flex justify-center">
               <Doughnut 
                 ref={distChartRef}
                 data={doughnutData} 
                 options={{ 
                   responsive: true, 
                   maintainAspectRatio: false,
                   plugins: { legend: { position: 'right', labels: { boxWidth: 10, font: { size: 10 } } } }
                 }} 
               />
             </div>
          </div>

        </div>
      </div>

      {/* --- Motivation Carousel --- */}
      <div className="mt-8 bg-gradient-to-r from-slate-800 to-slate-900 rounded-2xl p-6 text-center text-white relative overflow-hidden shadow-lg">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-purple-500 to-pink-500"></div>
        <div className="transition-all duration-500 transform key={quoteIndex}">
           <i className="fa-solid fa-quote-left text-3xl text-white/10 mb-2 block"></i>
           <p className="text-lg md:text-xl font-light italic font-serif">"{MOTIVATION_QUOTES[quoteIndex]}"</p>
           <div className="mt-4 flex justify-center gap-2">
              {MOTIVATION_QUOTES.map((_, i) => (
                <div key={i} className={`h-1 rounded-full transition-all duration-300 ${i === quoteIndex ? 'w-6 bg-white' : 'w-2 bg-white/30'}`}></div>
              ))}
           </div>
        </div>
      </div>

      {/* --- Modals --- */}
      
      {/* 1. Manual Entry Modal */}
      {showManualModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-2xl shadow-2xl p-6 animate-scale-in">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-4">Add Manual Study Time</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Subject</label>
                <select 
                  className="w-full px-4 py-2 rounded-lg border dark:bg-slate-700 dark:border-slate-600 dark:text-white"
                  value={manualEntry.subjectId}
                  onChange={e => setManualEntry({...manualEntry, subjectId: e.target.value})}
                >
                  <option value="">Select Subject</option>
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Date</label>
                <input 
                  type="date"
                  className="w-full px-4 py-2 rounded-lg border dark:bg-slate-700 dark:border-slate-600 dark:text-white"
                  value={manualEntry.date}
                  onChange={e => setManualEntry({...manualEntry, date: e.target.value})}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                 <div>
                   <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Hours</label>
                   <input type="number" min="0" className="w-full px-4 py-2 rounded-lg border dark:bg-slate-700 dark:border-slate-600 dark:text-white" value={manualEntry.hours} onChange={e => setManualEntry({...manualEntry, hours: parseInt(e.target.value)})} />
                 </div>
                 <div>
                   <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Minutes</label>
                   <input type="number" min="0" max="59" className="w-full px-4 py-2 rounded-lg border dark:bg-slate-700 dark:border-slate-600 dark:text-white" value={manualEntry.minutes} onChange={e => setManualEntry({...manualEntry, minutes: parseInt(e.target.value)})} />
                 </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setShowManualModal(false)} className="px-4 py-2 text-slate-500 hover:bg-slate-100 rounded-lg">Cancel</button>
              <button onClick={saveManualEntry} className="px-6 py-2 bg-primary text-white rounded-lg font-bold">Save Session</button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Calendar Daily Summary Modal */}
      {selectedCalendarDate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setSelectedCalendarDate(null)}>
          <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-2xl shadow-2xl p-6" onClick={e => e.stopPropagation()}>
             <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-4">
               <div>
                  <h3 className="text-xl font-bold text-slate-800 dark:text-white">
                    {new Date(selectedCalendarDate).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">Daily Summary</p>
               </div>
               <button onClick={() => setSelectedCalendarDate(null)} className="text-slate-400 hover:text-slate-600"><i className="fa-solid fa-xmark text-xl"></i></button>
             </div>
             
             <div className="space-y-3 max-h-60 overflow-y-auto mb-4">
               {sessions.filter(s => s.date === selectedCalendarDate).length === 0 ? (
                 <div className="text-center py-8 text-slate-400">
                   <i className="fa-regular fa-calendar-xmark text-3xl mb-2"></i>
                   <p>No study sessions recorded for this day.</p>
                 </div>
               ) : (
                 sessions.filter(s => s.date === selectedCalendarDate).map((sess, idx) => {
                   const sub = subjects.find(s => s.id === sess.subjectId);
                   return (
                     <div key={idx} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700 rounded-xl">
                       <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white text-sm" style={{ backgroundColor: sub?.color || '#ccc' }}>
                         <i className="fa-solid fa-book"></i>
                       </div>
                       <div>
                         <div className="font-bold text-slate-800 dark:text-white">{sub?.name || 'Unknown Subject'}</div>
                         <div className="text-xs text-slate-500 dark:text-slate-300">
                           {Math.floor(sess.duration / 60)}h {sess.duration % 60}m duration
                         </div>
                       </div>
                     </div>
                   );
                 })
               )}
             </div>
             
          </div>
        </div>
      )}

    </div>
  );
};

export default StudyTracker;