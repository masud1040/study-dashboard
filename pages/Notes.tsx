import React, { useState, useEffect, useRef } from 'react';
import { jsPDF } from 'jspdf';

interface Note {
  id: string;
  title: string;
  content: string; // HTML content
  date: string; // Last modified
  tags?: string[];
}

const Notes: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [currentNoteId, setCurrentNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Editor State
  const editorRef = useRef<HTMLDivElement>(null);
  const [lastSaved, setLastSaved] = useState<string>('');

  // --- Effects ---
  useEffect(() => {
    const saved = localStorage.getItem('notes');
    if (saved) {
      try {
        setNotes(JSON.parse(saved));
      } catch (e) {
        console.error("Error loading notes", e);
      }
    }
  }, []);

  // --- Core Functions ---
  const saveNotesToStorage = (updatedNotes: Note[]) => {
    setNotes(updatedNotes);
    localStorage.setItem('notes', JSON.stringify(updatedNotes));
    setLastSaved(new Date().toLocaleTimeString());
  };

  const createNote = () => {
    const newNote: Note = {
      id: Date.now().toString(),
      title: 'Untitled Document',
      content: 'Start typing...',
      date: new Date().toLocaleDateString()
    };
    const updated = [newNote, ...notes];
    saveNotesToStorage(updated);
    setCurrentNoteId(newNote.id);
  };

  // Fixed delete function using functional state update
  const deleteNote = (e: React.MouseEvent, id: string) => {
    e.stopPropagation(); // Stop click from opening the note
    if(confirm("Delete this document?")) {
        setNotes(prevNotes => {
            const updated = prevNotes.filter(n => n.id !== id);
            localStorage.setItem('notes', JSON.stringify(updated));
            return updated;
        });
        if (currentNoteId === id) setCurrentNoteId(null);
    }
  };

  const updateCurrentNote = (updates: Partial<Note>) => {
    if (!currentNoteId) return;
    
    // Update local state immediately for responsiveness
    setNotes(prevNotes => {
        const updatedNotes = prevNotes.map(n => 
            n.id === currentNoteId ? { ...n, ...updates, date: new Date().toLocaleDateString() } : n
        );
        // Persist to storage
        localStorage.setItem('notes', JSON.stringify(updatedNotes));
        return updatedNotes;
    });
    setLastSaved(new Date().toLocaleTimeString());
  };

  // --- Editor Toolbar Functions ---
  const execCmd = (command: string, value: string | undefined = undefined) => {
    document.execCommand(command, false, value);
    // Focus back on editor
    if (editorRef.current) {
        editorRef.current.focus();
    }
  };

  const exportPDF = () => {
    const note = notes.find(n => n.id === currentNoteId);
    if (!note || !editorRef.current) return;
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    
    // Simple HTML to Text conversion for PDF (standard jsPDF text support)
    const plainText = editorRef.current.innerText;

    doc.setFontSize(22);
    doc.text(note.title, 20, 20);
    
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    const splitText = doc.splitTextToSize(plainText, pageWidth - 40);
    doc.text(splitText, 20, 40);
    
    doc.save(`${note.title}.pdf`);
  };

  // --- Views ---

  // 1. The "Google Docs" Style Home List
  const renderHome = () => {
    const filteredNotes = notes.filter(n => 
        n.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-8 animate-fade-in pb-12">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                <div className="relative w-full md:w-96">
                    <i className="fa-solid fa-search absolute left-4 top-3.5 text-slate-400"></i>
                    <input 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search documents..."
                        className="w-full pl-10 pr-4 py-3 rounded-full bg-slate-200 dark:bg-slate-700/50 border-none focus:ring-2 focus:ring-primary outline-none transition-all dark:text-white"
                    />
                </div>
                <div className="flex items-center gap-4">
                    <button className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600">
                        <i className="fa-solid fa-folder"></i>
                    </button>
                    <button className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600">
                        <i className="fa-solid fa-arrow-down-a-z"></i>
                    </button>
                </div>
            </div>

            {/* Start New Document Section */}
            <div>
                <h3 className="text-sm font-medium text-slate-500 mb-4 px-2">Start a new document</h3>
                <div className="flex gap-4">
                    <div onClick={createNote} className="cursor-pointer group">
                        <div className="w-32 h-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl hover:border-primary transition-all flex items-center justify-center relative overflow-hidden shadow-sm hover:shadow-md">
                            <i className="fa-solid fa-plus text-4xl text-primary/50 group-hover:text-primary transition-colors"></i>
                        </div>
                        <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200 px-1">Blank</p>
                    </div>
                    {/* Templates (Mock) */}
                    <div className="hidden md:block opacity-60 cursor-not-allowed">
                        <div className="w-32 h-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl flex flex-col p-3 shadow-sm">
                            <div className="h-2 w-16 bg-slate-200 dark:bg-slate-700 rounded mb-2"></div>
                            <div className="h-1 w-full bg-slate-100 dark:bg-slate-700 rounded mb-1"></div>
                            <div className="h-1 w-20 bg-slate-100 dark:bg-slate-700 rounded mb-1"></div>
                        </div>
                        <p className="mt-2 text-sm font-medium text-slate-500 px-1">Lecture Notes</p>
                    </div>
                </div>
            </div>

            {/* Recent Documents Grid */}
            <div>
                <h3 className="text-sm font-medium text-slate-500 mb-4 px-2">Recent documents</h3>
                {filteredNotes.length === 0 ? (
                    <div className="text-center py-10">
                        <p className="text-slate-400 text-sm">No documents found.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {filteredNotes.map(note => (
                            <div 
                                key={note.id} 
                                onClick={() => setCurrentNoteId(note.id)}
                                className="group cursor-pointer"
                            >
                                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl h-60 p-4 relative shadow-sm hover:shadow-md hover:border-primary/50 transition-all flex flex-col overflow-hidden">
                                    {/* Mini Preview of Text */}
                                    <div className="flex-1 overflow-hidden opacity-50 text-[8px] leading-relaxed text-slate-400 select-none pointer-events-none">
                                        {note.content.replace(/<[^>]*>?/gm, '').substring(0, 500)}
                                    </div>
                                    
                                    {/* Hover Actions */}
                                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button 
                                            onClick={(e) => deleteNote(e, note.id)}
                                            className="w-8 h-8 bg-white dark:bg-slate-700 rounded-full shadow text-slate-400 hover:text-red-500 flex items-center justify-center"
                                        >
                                            <i className="fa-solid fa-trash-can text-xs"></i>
                                        </button>
                                    </div>
                                </div>
                                <div className="mt-3 px-1">
                                    <h4 className="text-sm font-bold text-slate-800 dark:text-white truncate">{note.title}</h4>
                                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                                        <i className="fa-solid fa-file-lines text-[10px]"></i>
                                        <span>Opened {note.date}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
  };

  // 2. The Editor View
  const renderEditor = () => {
    const note = notes.find(n => n.id === currentNoteId);
    if (!note) return null;

    return (
        <div className="fixed inset-0 z-[60] bg-slate-50 dark:bg-slate-900 flex flex-col animate-fade-in">
            {/* Editor Navbar */}
            <div className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 py-3 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-4">
                    <button onClick={() => setCurrentNoteId(null)} className="w-10 h-10 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors">
                        <i className="fa-solid fa-arrow-left"></i>
                    </button>
                    <div className="flex flex-col">
                        <input 
                            value={note.title}
                            onChange={(e) => updateCurrentNote({ title: e.target.value })}
                            className="font-bold text-lg text-slate-800 dark:text-white bg-transparent border-none outline-none placeholder-slate-400"
                            placeholder="Untitled Document"
                        />
                        <div className="text-xs text-slate-400 flex items-center gap-2">
                            <span>File</span>
                            <span>Edit</span>
                            <span>View</span>
                            <span className="text-slate-300">|</span>
                            {lastSaved && <span>Saved {lastSaved}</span>}
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={exportPDF} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-md flex items-center gap-2 transition-colors">
                        <i className="fa-solid fa-lock"></i> Share
                    </button>
                    <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-primary font-bold text-xs">
                        ME
                    </div>
                </div>
            </div>

            {/* Editor Toolbar */}
            <div className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 py-2 px-4 flex items-center gap-2 overflow-x-auto">
                <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-600 flex items-center p-1">
                    <button onClick={() => execCmd('undo')} className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300">
                        <i className="fa-solid fa-rotate-left text-xs"></i>
                    </button>
                    <button onClick={() => execCmd('redo')} className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300">
                        <i className="fa-solid fa-rotate-right text-xs"></i>
                    </button>
                </div>

                <div className="h-6 w-[1px] bg-slate-300 dark:bg-slate-600 mx-1"></div>

                <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-600 flex items-center p-1 gap-1">
                    <select 
                        onChange={(e) => execCmd('formatBlock', e.target.value)} 
                        className="h-8 px-2 text-xs font-medium bg-transparent outline-none text-slate-700 dark:text-slate-200"
                    >
                        <option value="p">Normal Text</option>
                        <option value="h1">Heading 1</option>
                        <option value="h2">Heading 2</option>
                        <option value="h3">Heading 3</option>
                    </select>
                    
                    <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-700 mx-1"></div>

                    <button onClick={() => execCmd('bold')} className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold">
                        B
                    </button>
                    <button onClick={() => execCmd('italic')} className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 italic font-serif">
                        I
                    </button>
                    <button onClick={() => execCmd('underline')} className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 underline">
                        U
                    </button>
                </div>

                <div className="h-6 w-[1px] bg-slate-300 dark:bg-slate-600 mx-1"></div>

                <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-600 flex items-center p-1 gap-1">
                    <button onClick={() => execCmd('justifyLeft')} className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300">
                        <i className="fa-solid fa-align-left text-xs"></i>
                    </button>
                    <button onClick={() => execCmd('justifyCenter')} className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300">
                        <i className="fa-solid fa-align-center text-xs"></i>
                    </button>
                    <button onClick={() => execCmd('justifyRight')} className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300">
                        <i className="fa-solid fa-align-right text-xs"></i>
                    </button>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-600 flex items-center p-1 gap-1 ml-2">
                    <button onClick={() => execCmd('insertUnorderedList')} className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300">
                        <i className="fa-solid fa-list-ul text-xs"></i>
                    </button>
                    <button onClick={() => execCmd('insertOrderedList')} className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300">
                        <i className="fa-solid fa-list-ol text-xs"></i>
                    </button>
                </div>
            </div>

            {/* Document Page Area */}
            <div className="flex-1 overflow-y-auto bg-slate-100 dark:bg-slate-900 p-8 flex justify-center cursor-text" onClick={() => editorRef.current?.focus()}>
                <div 
                    className="w-full max-w-[816px] min-h-[1056px] bg-white dark:bg-slate-800 shadow-xl mb-10 p-[1in] outline-none text-slate-800 dark:text-slate-100 leading-relaxed"
                    contentEditable
                    suppressContentEditableWarning
                    ref={editorRef}
                    onInput={(e) => updateCurrentNote({ content: e.currentTarget.innerHTML })}
                    dangerouslySetInnerHTML={{ __html: note.content }}
                    style={{ fontFamily: 'Times New Roman, serif', fontSize: '12pt' }} // Default doc style
                />
            </div>
        </div>
    );
  };

  return (
    <>
        {currentNoteId ? renderEditor() : renderHome()}
    </>
  );
};

export default Notes;