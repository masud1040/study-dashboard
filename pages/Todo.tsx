import React, { useState, useEffect, useRef } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Doughnut, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title
} from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement, Title);

interface TodoItem {
  id: string;
  text: string;
  description?: string;
  priority: 'low' | 'medium' | 'high';
  dueDate: string;
  completed: boolean;
  amount?: number;
  createdDate: string;
}

const Todo: React.FC = () => {
  // --- State ---
  const [todos, setTodos] = useState<TodoItem[]>([]);
  
  // Form State
  const [isEditing, setIsEditing] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    text: '',
    description: '',
    priority: 'medium' as 'low' | 'medium' | 'high',
    dueDate: '',
    amount: ''
  });

  // Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'completed' | 'pending'>('all');
  const [filterPriority, setFilterPriority] = useState<'all' | 'low' | 'medium' | 'high'>('all');

  // Refs for Charts
  const priorityChartRef = useRef<any>(null);
  const trendChartRef = useRef<any>(null);

  // --- Effects ---
  useEffect(() => {
    const saved = localStorage.getItem('todos');
    if (saved) setTodos(JSON.parse(saved));
  }, []);

  // Use functional updates to ensure we always have the latest state and sync to storage
  const updateTodosState = (updater: (prev: TodoItem[]) => TodoItem[]) => {
    setTodos(prevTodos => {
      const newTodos = updater(prevTodos);
      localStorage.setItem('todos', JSON.stringify(newTodos));
      window.dispatchEvent(new Event('storage'));
      return newTodos;
    });
  };

  // --- Statistics Calculation ---
  const stats = {
    total: todos.length,
    completed: todos.filter(t => t.completed).length,
    pending: todos.filter(t => !t.completed).length,
    totalAmount: todos.reduce((acc, curr) => acc + (curr.amount || 0), 0),
    pendingAmount: todos.filter(t => !t.completed).reduce((acc, curr) => acc + (curr.amount || 0), 0)
  };

  // --- Helper ---
  const generateId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  };

  // --- Actions ---
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Logic: If editing and text is empty, delete the todo
    if (!formData.text.trim()) {
        if (isEditing) {
            updateTodosState(prev => prev.filter(t => t.id !== isEditing));
            resetForm();
        }
        return;
    }

    updateTodosState(prev => {
        if (isEditing) {
            // Update Existing
            return prev.map(t => t.id === isEditing ? {
                ...t,
                text: formData.text,
                description: formData.description,
                priority: formData.priority,
                dueDate: formData.dueDate,
                amount: formData.amount ? parseFloat(formData.amount) : 0
            } : t);
        } else {
            // Create New
            const newTodo: TodoItem = {
                id: generateId(),
                text: formData.text,
                description: formData.description,
                priority: formData.priority,
                dueDate: formData.dueDate,
                amount: formData.amount ? parseFloat(formData.amount) : 0,
                completed: false,
                createdDate: new Date().toLocaleDateString()
            };
            return [newTodo, ...prev];
        }
    });
    
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      text: '',
      description: '',
      priority: 'medium',
      dueDate: '',
      amount: ''
    });
    setIsEditing(null);
  };

  const handleEdit = (todo: TodoItem) => {
    setFormData({
      text: todo.text,
      description: todo.description || '',
      priority: todo.priority,
      dueDate: todo.dueDate,
      amount: todo.amount ? todo.amount.toString() : ''
    });
    setIsEditing(todo.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleTodo = (id: string) => {
    updateTodosState(prev => prev.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const deleteTodo = (id: string) => {
    if(window.confirm("Delete this task?")) {
      updateTodosState(prev => prev.filter(t => t.id !== id));
    }
  };

  const clearCompleted = () => {
    if(window.confirm("Remove all completed tasks?")) {
      updateTodosState(prev => prev.filter(t => !t.completed));
    }
  };

  const deleteAll = () => {
    if(window.confirm("Permanently delete ALL tasks? This cannot be undone.")) {
      updateTodosState(() => []);
    }
  };

  // --- Premium PDF Export ---
  const exportPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const user = JSON.parse(localStorage.getItem('student_user') || '{}');
    
    // 1. Header
    doc.setFillColor(79, 70, 229);
    doc.rect(0, 0, pageWidth, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.setFont("helvetica", "bold");
    doc.text("TODO LIST REPORT", pageWidth / 2, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text("Premium Task Analysis", pageWidth / 2, 30, { align: 'center' });

    // 2. User Info
    doc.setTextColor(50, 50, 50);
    doc.setFontSize(10);
    doc.text(`User: ${user.name || 'Student'}`, 14, 50);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 55);

    // 3. Summary
    const completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Task Summary", 14, 70);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const summary = `You have ${stats.total} total tasks managed. Currently, ${stats.completed} tasks are completed (${completionRate}%) and ${stats.pending} are pending. Total pending financial amount is ${stats.pendingAmount} BDT.`;
    doc.text(doc.splitTextToSize(summary, pageWidth - 28), 14, 77);

    // 4. Tasks Table
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Detailed Task List", 14, 95);

    autoTable(doc, {
      startY: 100,
      head: [['Task', 'Priority', 'Due Date', 'Amount', 'Status']],
      body: todos.map(t => [
        t.text, 
        t.priority.toUpperCase(), 
        t.dueDate || '-', 
        t.amount ? `BDT ${t.amount}` : '-', 
        t.completed ? 'Done' : 'Pending'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [79, 70, 229] }
    });

    // 5. Charts
    let chartY = (doc as any).lastAutoTable.finalY + 20;
    if (chartY > pageHeight - 100) { doc.addPage(); chartY = 20; }
    
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Visual Analytics", 14, chartY);

    if (priorityChartRef.current && trendChartRef.current) {
         const img1 = priorityChartRef.current.toBase64Image();
         const img2 = trendChartRef.current.toBase64Image();
         doc.addImage(img1, 'PNG', 14, chartY + 10, 80, 50);
         doc.addImage(img2, 'PNG', 110, chartY + 10, 80, 50);
    }

    // Footer
    const pageCount = (doc as any).internal.getNumberOfPages();
    for(let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text(`Page ${i} of ${pageCount} | Student Life Dashboard - Premium Todo Report`, pageWidth / 2, pageHeight - 10, { align: 'center' });
    }

    doc.save("todo-report.pdf");
  };

  // --- Charts Data ---
  const priorityChartData = {
    labels: ['High', 'Medium', 'Low'],
    datasets: [{
      data: [
        todos.filter(t => t.priority === 'high').length,
        todos.filter(t => t.priority === 'medium').length,
        todos.filter(t => t.priority === 'low').length,
      ],
      backgroundColor: ['#f43f5e', '#f59e0b', '#3b82f6'],
      borderWidth: 0
    }]
  };

  const lineChartData = {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    datasets: [
      {
        label: 'Completion Rate',
        data: [0, 0, 0, 0, 0, 0, 0].map(() => Math.floor(Math.random() * 5)), // Mock data
        borderColor: '#6366f1',
        tension: 0.4,
        fill: false
      }
    ]
  };

  // --- Filtering Logic ---
  const filteredTodos = todos.filter(t => {
    const matchesSearch = t.text.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === 'all' 
      ? true 
      : filterStatus === 'completed' ? t.completed : !t.completed;
    const matchesPriority = filterPriority === 'all' ? true : t.priority === filterPriority;
    
    return matchesSearch && matchesStatus && matchesPriority;
  });

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      
      {/* Header Stats */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-6">
        <div>
           <h1 className="text-3xl font-bold text-slate-800 dark:text-white">Todo Manager</h1>
           <p className="text-slate-500 dark:text-slate-400">Organize your tasks and stay productive</p>
        </div>
        <div className="flex items-center gap-3 bg-white dark:bg-slate-800 px-4 py-2 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700">
           <i className="fa-regular fa-calendar text-primary"></i>
           <span className="font-semibold text-slate-700 dark:text-slate-200">
             {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
           </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
         {/* Total */}
         <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border-t-4 border-indigo-500 flex items-center justify-between">
            <div>
               <div className="text-3xl font-extrabold text-slate-800 dark:text-white">{stats.total}</div>
               <div className="text-xs font-bold text-slate-500 uppercase">Total Tasks</div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-xl shadow-lg shadow-indigo-200 dark:shadow-none">
               <i className="fa-solid fa-list-ul"></i>
            </div>
         </div>
         {/* Completed */}
         <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border-t-4 border-green-500 flex items-center justify-between">
            <div>
               <div className="text-3xl font-extrabold text-slate-800 dark:text-white">{stats.completed}</div>
               <div className="text-xs font-bold text-slate-500 uppercase">Completed</div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-lime-500 text-white flex items-center justify-center text-xl shadow-lg shadow-lime-200 dark:shadow-none">
               <i className="fa-solid fa-check"></i>
            </div>
         </div>
         {/* Pending */}
         <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border-t-4 border-orange-500 flex items-center justify-between">
            <div>
               <div className="text-3xl font-extrabold text-slate-800 dark:text-white">{stats.pending}</div>
               <div className="text-xs font-bold text-slate-500 uppercase">Pending</div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-orange-500 text-white flex items-center justify-center text-xl shadow-lg shadow-orange-200 dark:shadow-none">
               <i className="fa-solid fa-clock"></i>
            </div>
         </div>
         {/* Amount */}
         <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border-t-4 border-pink-500 flex items-center justify-between">
            <div>
               <div className="text-3xl font-extrabold text-slate-800 dark:text-white">৳{stats.totalAmount}</div>
               <div className="text-xs font-bold text-slate-500 uppercase">Total Amount</div>
            </div>
            <div className="w-12 h-12 rounded-xl bg-pink-500 text-white flex items-center justify-center text-xl shadow-lg shadow-pink-200 dark:shadow-none">
               <i className="fa-solid fa-money-bill-wave"></i>
            </div>
         </div>
      </div>

      {/* Input Form */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 border-l-4 border-l-primary relative overflow-hidden">
         <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
               <i className={`fa-solid ${isEditing ? 'fa-pen-to-square' : 'fa-circle-plus'} text-primary`}></i>
               {isEditing ? 'Edit Todo' : 'Add New Todo'}
            </h3>
            <button onClick={exportPDF} type="button" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold shadow-lg shadow-indigo-200 dark:shadow-none hover:bg-indigo-700 transition-colors">
               <i className="fa-solid fa-file-pdf mr-2"></i> Export PDF Report
            </button>
         </div>

         <form onSubmit={handleSubmit} className="space-y-4">
            <div>
               <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">Task Title *</label>
               <input 
                  value={formData.text}
                  onChange={e => setFormData({...formData, text: e.target.value})}
                  placeholder="What needs to be done?"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
               />
            </div>
            
            <div>
               <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">Description (Optional)</label>
               <textarea 
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                  placeholder="Add details about this task..."
                  rows={2}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all resize-none"
               />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">Priority</label>
                  <div className="flex gap-2">
                     {['low', 'medium', 'high'].map((p) => (
                        <button
                           key={p}
                           type="button"
                           onClick={() => setFormData({...formData, priority: p as any})}
                           className={`flex-1 py-2 rounded-lg text-sm font-bold capitalize transition-all border ${
                              formData.priority === p 
                                 ? p === 'high' ? 'bg-rose-500 text-white border-rose-500' 
                                 : p === 'medium' ? 'bg-amber-500 text-white border-amber-500' 
                                 : 'bg-sky-500 text-white border-sky-500'
                                 : 'bg-white dark:bg-slate-700 text-slate-500 border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600'
                           }`}
                        >
                           {p === 'high' && <i className="fa-solid fa-angles-up mr-2"></i>}
                           {p === 'medium' && <i className="fa-solid fa-angle-up mr-2"></i>}
                           {p === 'low' && <i className="fa-solid fa-angle-down mr-2"></i>}
                           {p}
                        </button>
                     ))}
                  </div>
               </div>
               
               <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">Due Date (Optional)</label>
                  <input 
                     type="date"
                     value={formData.dueDate}
                     onChange={e => setFormData({...formData, dueDate: e.target.value})}
                     className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                  />
               </div>
            </div>

            <div>
               <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">Amount (Optional)</label>
               <div className="relative">
                  <input 
                     type="number"
                     value={formData.amount}
                     onChange={e => setFormData({...formData, amount: e.target.value})}
                     placeholder="0.00"
                     className="w-full pl-4 pr-16 py-2 rounded-xl border border-slate-200 dark:border-slate-600 dark:bg-slate-700 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                  />
                  <div className="absolute right-0 top-0 h-full px-4 bg-slate-100 dark:bg-slate-600 rounded-r-xl border-l border-slate-200 dark:border-slate-500 flex items-center text-sm font-bold text-slate-500 dark:text-slate-300">
                     ৳ BDT
                  </div>
               </div>
               <p className="text-[10px] text-slate-400 mt-1">Leave empty if no amount associated with this task</p>
            </div>

            <div className="flex gap-3 pt-2">
               <button type="submit" className="px-6 py-2.5 bg-primary text-white rounded-xl font-bold shadow-lg shadow-indigo-200 dark:shadow-none hover:bg-indigo-700 transition-all flex items-center gap-2">
                  <i className={`fa-solid ${isEditing ? 'fa-check' : 'fa-plus'}`}></i>
                  {isEditing ? 'Update Todo' : 'Add Todo'}
               </button>
               <button type="button" onClick={resetForm} className="px-6 py-2.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl font-bold hover:bg-slate-200 dark:hover:bg-slate-600 transition-all flex items-center gap-2">
                  <i className="fa-solid fa-rotate-right"></i>
                  Clear Form
               </button>
            </div>
         </form>
      </div>

      {/* Todo List Header & Filters */}
      <div className="space-y-4">
         <div className="flex flex-wrap justify-between items-end gap-4 border-b border-slate-200 dark:border-slate-700 pb-4">
            <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
               <i className="fa-solid fa-list-check text-primary"></i> 
               My Todos <span className="text-sm font-normal text-slate-500">({filteredTodos.length})</span>
            </h2>
            <button onClick={clearCompleted} type="button" className="px-4 py-2 bg-rose-500 text-white rounded-lg text-xs font-bold hover:bg-rose-600 shadow-lg shadow-rose-200 dark:shadow-none transition-all">
               <i className="fa-solid fa-trash-can mr-1"></i> Clear Completed
            </button>
         </div>

         <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
               <i className="fa-solid fa-search absolute left-4 top-3.5 text-slate-400 text-sm"></i>
               <input 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search todos..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 focus:outline-none focus:border-primary"
               />
            </div>
            <div className="flex gap-2">
               <select 
                  value={filterStatus}
                  onChange={(e: any) => setFilterStatus(e.target.value)}
                  className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 focus:outline-none text-sm font-bold text-slate-600 dark:text-slate-300"
               >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
               </select>
               <select 
                  value={filterPriority}
                  onChange={(e: any) => setFilterPriority(e.target.value)}
                  className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 focus:outline-none text-sm font-bold text-slate-600 dark:text-slate-300"
               >
                  <option value="all">All Priorities</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
               </select>
            </div>
         </div>

         {/* List Items */}
         <div className="space-y-3">
            {filteredTodos.length === 0 ? (
               <div className="text-center py-12 bg-white dark:bg-slate-800 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
                  <i className="fa-solid fa-clipboard-check text-4xl text-slate-300 mb-3"></i>
                  <p className="text-slate-500 dark:text-slate-400 font-medium">No tasks found matching your filters</p>
               </div>
            ) : (
               filteredTodos.map(todo => (
                  <div 
                     key={todo.id} 
                     className={`group relative flex flex-col md:flex-row items-start md:items-center gap-4 p-5 rounded-2xl border transition-all duration-300 ${
                        todo.completed 
                           ? 'bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-700 opacity-75' 
                           : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md hover:border-primary/30'
                     } ${todo.priority === 'high' && !todo.completed ? 'border-l-4 border-l-rose-500' : ''}`}
                  >
                     <button 
                        type="button"
                        onClick={() => toggleTodo(todo.id)}
                        className={`mt-1 md:mt-0 flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                           todo.completed 
                              ? 'bg-green-500 border-green-500 text-white' 
                              : 'border-slate-300 hover:border-primary text-transparent'
                        }`}
                     >
                        <i className="fa-solid fa-check text-[10px]"></i>
                     </button>

                     <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                           <h4 className={`text-base font-bold truncate ${todo.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-white'}`}>
                              {todo.text}
                           </h4>
                           <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                              todo.priority === 'high' ? 'bg-rose-100 text-rose-600' :
                              todo.priority === 'medium' ? 'bg-amber-100 text-amber-600' :
                              'bg-sky-100 text-sky-600'
                           }`}>
                              {todo.priority === 'high' && <i className="fa-solid fa-fire mr-1"></i>}
                              {todo.priority}
                           </span>
                        </div>
                        {todo.description && (
                           <p className="text-sm text-slate-500 dark:text-slate-400 mb-2 line-clamp-2">{todo.description}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 font-medium">
                           {todo.dueDate && (
                              <span className="flex items-center gap-1">
                                 <i className="fa-regular fa-calendar"></i> Due: {new Date(todo.dueDate).toLocaleDateString()}
                              </span>
                           )}
                           <span className="flex items-center gap-1">
                              <i className="fa-regular fa-clock"></i> Created: {todo.createdDate}
                           </span>
                        </div>
                     </div>

                     <div className="flex flex-row md:flex-col items-center gap-2 md:gap-4 pl-0 md:pl-4 md:border-l border-slate-100 dark:border-slate-700 w-full md:w-auto justify-between md:justify-center">
                        {todo.amount && todo.amount > 0 && (
                           <div className="bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-lg text-sm font-bold text-slate-700 dark:text-slate-200">
                              ৳{todo.amount}
                           </div>
                        )}
                        <div className="flex gap-2 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                           <button 
                              type="button"
                              onClick={() => handleEdit(todo)}
                              className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-primary hover:bg-indigo-50 transition-colors flex items-center justify-center"
                           >
                              <i className="fa-solid fa-pen text-xs"></i>
                           </button>
                           <button 
                              type="button"
                              onClick={() => deleteTodo(todo.id)}
                              className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-red-500 hover:bg-red-50 transition-colors flex items-center justify-center"
                           >
                              <i className="fa-solid fa-trash text-xs"></i>
                           </button>
                        </div>
                     </div>
                  </div>
               ))
            )}
         </div>

         {/* Footer Summary */}
         <div className="flex flex-col sm:flex-row justify-between items-center text-xs text-slate-500 pt-4 border-t border-slate-200 dark:border-slate-700">
            <div>
               Showing {filteredTodos.length} of {todos.length} todos 
               <span className="mx-2">|</span>
               <span className="font-bold text-slate-800 dark:text-slate-300">Total Pending Amount: ৳{stats.pendingAmount}</span>
            </div>
            {todos.length > 0 && (
               <button onClick={deleteAll} type="button" className="mt-2 sm:mt-0 px-4 py-2 bg-pink-600 text-white rounded-lg font-bold hover:bg-pink-700 transition-colors">
                  <i className="fa-solid fa-trash mr-1"></i> Delete All
               </button>
            )}
         </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6">
         <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border-t-4 border-orange-500">
            <h3 className="font-bold text-slate-800 dark:text-white mb-6 flex items-center gap-2">
               <i className="fa-solid fa-chart-pie"></i> Priority Distribution
            </h3>
            <div className="h-64 flex justify-center">
               <Doughnut 
                  ref={priorityChartRef}
                  data={priorityChartData} 
                  options={{ 
                     maintainAspectRatio: false,
                     plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, padding: 20 } } }
                  }} 
               />
            </div>
         </div>

         <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border-t-4 border-orange-500">
            <h3 className="font-bold text-slate-800 dark:text-white mb-6 flex items-center gap-2">
               <i className="fa-solid fa-arrow-trend-up"></i> Completion Trend
            </h3>
            <div className="h-64">
               <Line 
                  ref={trendChartRef}
                  data={lineChartData} 
                  options={{ 
                     maintainAspectRatio: false,
                     scales: { 
                        y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
                        x: { grid: { display: false } }
                     },
                     plugins: { legend: { display: false } }
                  }} 
               />
            </div>
         </div>
      </div>

    </div>
  );
};

export default Todo;