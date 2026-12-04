/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Check, ClipboardList, Plus, Trash2 } from 'lucide-react';

/**
 * Data model for a single To-Do item.
 */
interface Task {
  id: string;
  title: string;
  completed: boolean;
  createdAt: number;
}

type FilterMode = 'all' | 'active' | 'completed';

const STORAGE_KEY = 'tasklist.tasks.v1';

/**
 * READ (Persistence):
 * Safely reads and validates persisted tasks from localStorage on initial render.
 * Falls back to an empty list if storage is unavailable or contains malformed JSON.
 */
function loadTasksFromStorage(): Task[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item): item is Task =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as Task).id === 'string' &&
        typeof (item as Task).title === 'string' &&
        typeof (item as Task).completed === 'boolean'
    );
  } catch {
    return [];
  }
}

/**
 * Generates a unique identifier for newly created tasks.
 */
function createTaskId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  // READ: Initialize task list lazily from localStorage so state survives page refreshes.
  const [tasks, setTasks] = useState<Task[]>(() => loadTasksFromStorage());

  // Controlled state for the "Add Task" input field.
  const [newTaskTitle, setNewTaskTitle] = useState('');

  // Active list filter ('all' | 'active' | 'completed').
  const [filter, setFilter] = useState<FilterMode>('all');

  // Inline editing state triggered when a user double-clicks a task title.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Refs for smooth keyboard focus management.
  const addInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  // PERSIST: Synchronize every task state change (Create, Update, Delete) back to localStorage.
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota or private-mode restrictions gracefully.
    }
  }, [tasks]);

  // Automatically focus and select the inline edit input when entering edit mode.
  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  /**
   * CREATE:
   * Adds a new task from the input field (via clicking "Add Task" or pressing Enter).
   * Trims whitespace and ignores empty submissions.
   */
  const handleAddTask = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) {
      addInputRef.current?.focus();
      return;
    }

    const nextTask: Task = {
      id: createTaskId(),
      title: trimmed,
      completed: false,
      createdAt: Date.now(),
    };

    setTasks((prev) => [...prev, nextTask]);
    setNewTaskTitle('');

    // If the user is currently viewing only completed tasks, switch back to 'all'
    // so they immediately see the newly added task.
    if (filter === 'completed') {
      setFilter('all');
    }

    addInputRef.current?.focus();
  };

  /**
   * UPDATE (Toggle Status):
   * Flips the `completed` boolean for the task matching the given ID.
   */
  const handleToggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task
      )
    );
  };

  /**
   * UPDATE (Start Inline Edit):
   * Enters edit mode for the double-clicked task and pre-populates the inline input.
   */
  const handleStartEdit = (task: Task) => {
    setEditingId(task.id);
    setEditingTitle(task.title);
  };

  /**
   * UPDATE (Commit Inline Edit):
   * Saves the edited title for the active task. If cleared to whitespace,
   * keeps the original title so tasks cannot accidentally become blank.
   */
  const handleSaveEdit = () => {
    if (!editingId) return;

    const trimmed = editingTitle.trim();
    if (trimmed) {
      setTasks((prev) =>
        prev.map((task) =>
          task.id === editingId ? { ...task, title: trimmed } : task
        )
      );
    }

    setEditingId(null);
    setEditingTitle('');
  };

  /**
   * UPDATE (Cancel Inline Edit):
   * Discards unsaved inline title changes when the user presses Escape.
   */
  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  /**
   * Keyboard handler for the inline task title editor (Enter to save, Escape to cancel).
   */
  const handleEditKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleSaveEdit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      handleCancelEdit();
    }
  };

  /**
   * DELETE (Single Task):
   * Removes the task matching the given ID from state (and clears edit state if active).
   */
  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((task) => task.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setEditingTitle('');
    }
  };

  /**
   * DELETE (Bulk Clear Completed):
   * Removes all tasks that have been marked complete.
   */
  const handleClearCompleted = () => {
    setTasks((prev) => prev.filter((task) => !task.completed));
  };

  // Derived counters and filtered list for rendering (READ).
  const completedCount = tasks.filter((task) => task.completed).length;
  const remainingCount = tasks.length - completedCount;

  const filteredTasks = tasks.filter((task) => {
    if (filter === 'active') return !task.completed;
    if (filter === 'completed') return task.completed;
    return true;
  });

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] text-slate-900 flex flex-col items-center justify-center px-4 py-10 sm:py-16">
      {/* Main centered card: max-width 600px, generous padding, 16px rounded corners */}
      <main className="w-full max-w-[600px] bg-white rounded-[16px] border border-slate-200/90 shadow-[0_14px_38px_-18px_rgba(15,23,42,0.10)] overflow-hidden">
        {/* Header Section */}
        <header className="px-6 pt-7 pb-6 sm:px-8 sm:pt-8 sm:pb-6 border-b border-slate-100">
          <div className="flex items-baseline justify-between gap-4">
            <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight text-slate-900 text-balance">
              To-Do List
            </h1>
            <p className="text-[13px] text-slate-500 whitespace-nowrap shrink-0">
              {formattedDate}
            </p>
          </div>

          {/* Unboxed metadata summary with tabular numerals */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-y-2 gap-x-4 text-[13px] text-slate-500">
            <div className="flex items-center gap-2 tabular-nums">
              <span>
                {remainingCount} {remainingCount === 1 ? 'task' : 'tasks'} remaining
              </span>
              <span aria-hidden="true">·</span>
              <span>{completedCount} completed</span>
            </div>

            {completedCount > 0 && (
              <button
                type="button"
                onClick={handleClearCompleted}
                className="text-[13px] font-medium text-slate-500 hover:text-[#4F46E5] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 rounded"
              >
                Clear completed
              </button>
            )}
          </div>

          {/* Interactive segmented filter tabs (shown once at least one task exists) */}
          {tasks.length > 0 && (
            <div
              role="tablist"
              aria-label="Filter tasks"
              className="mt-5 inline-flex items-center gap-1 p-1 bg-slate-100/90 rounded-[10px]"
            >
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'active', label: 'Active' },
                  { key: 'completed', label: 'Completed' },
                ] as const
              ).map((tab) => {
                const isActive = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setFilter(tab.key)}
                    className={`px-3.5 py-1.5 text-[13px] font-medium rounded-[8px] whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
                      isActive
                        ? 'bg-[#4F46E5] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* Task List Section (READ + UPDATE + DELETE) */}
        <section aria-label="Task list" className="px-6 sm:px-8">
          {tasks.length === 0 ? (
            /* Empty state when no tasks exist */
            <div className="py-14 flex flex-col items-center justify-center text-center">
              <div
                aria-hidden="true"
                className="h-12 w-12 rounded-[12px] bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center mb-4"
              >
                <ClipboardList className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <p className="text-[15px] font-medium text-slate-600">
                No tasks yet. Add one below!
              </p>
            </div>
          ) : filteredTasks.length === 0 ? (
            /* Contextual empty state when current filter has no matches */
            <div className="py-12 flex flex-col items-center justify-center text-center">
              <p className="text-[15px] text-slate-500">
                {filter === 'active'
                  ? 'All tasks are completed.'
                  : 'No completed tasks yet.'}
              </p>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-2 text-[13px] font-medium text-[#4F46E5] hover:text-[#4338CA] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 rounded"
              >
                Show all tasks
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 py-2">
              {filteredTasks.map((task) => {
                const isEditing = editingId === task.id;

                return (
                  <li
                    key={task.id}
                    className="group flex items-center gap-3 py-3 transition-colors duration-150"
                  >
                    {/* Accessible Checkbox Toggle (UPDATE completed status) */}
                    <label className="relative flex items-center justify-center h-10 w-10 -ml-2 shrink-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={task.completed}
                        onChange={() => handleToggleTask(task.id)}
                        aria-label={`Mark "${task.title}" as ${
                          task.completed ? 'incomplete' : 'complete'
                        }`}
                        className="peer sr-only"
                      />
                      <span
                        className={`h-5 w-5 rounded-[6px] border flex items-center justify-center transition-all duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-[#4F46E5] peer-focus-visible:ring-offset-2 ${
                          task.completed
                            ? 'bg-[#4F46E5] border-[#4F46E5] text-white'
                            : 'bg-white border-slate-300 group-hover:border-[#4F46E5]/70'
                        }`}
                      >
                        {task.completed && (
                          <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
                        )}
                      </span>
                    </label>

                    {/* Task Title or Inline Editor (UPDATE title via double-click) */}
                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <input
                          ref={editInputRef}
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onBlur={handleSaveEdit}
                          onKeyDown={handleEditKeyDown}
                          aria-label="Edit task title"
                          className="w-full h-9 px-3 text-[15px] text-slate-900 bg-white border border-[#4F46E5] rounded-[8px] focus:outline-none focus:ring-3 focus:ring-[#4F46E5]/15"
                        />
                      ) : (
                        <span
                          onDoubleClick={() => handleStartEdit(task)}
                          title="Double-click to edit"
                          className={`block py-1 text-[15px] leading-relaxed break-words cursor-text select-none transition-colors duration-150 ${
                            task.completed
                              ? 'line-through text-slate-400'
                              : 'text-slate-800'
                          }`}
                        >
                          {task.title}
                        </span>
                      )}
                    </div>

                    {/* Delete Task Button (DELETE) */}
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(task.id)}
                      aria-label={`Delete "${task.title}"`}
                      title="Delete task"
                      className="h-10 w-10 -mr-2 shrink-0 rounded-[10px] flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
                    >
                      <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.85} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Add Task Form Section (CREATE) */}
        <footer className="px-6 py-5 sm:px-8 sm:py-6 bg-slate-50/70 border-t border-slate-100">
          <form
            onSubmit={handleAddTask}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <input
              ref={addInputRef}
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="What needs to be done?"
              aria-label="New task title"
              className="flex-1 min-w-0 h-11 px-4 text-[15px] text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200/90 rounded-[10px] transition-all duration-150 focus:outline-none focus:border-[#4F46E5] focus:ring-3 focus:ring-[#4F46E5]/15"
            />
            <button
              type="submit"
              className="h-11 px-5 rounded-[10px] bg-[#4F46E5] hover:bg-[#4338CA] active:scale-[0.99] text-white text-[14px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 shadow-xs transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>Add Task</span>
            </button>
          </form>

          {tasks.length > 0 && (
            <p className="mt-3 text-[12px] text-slate-400">
              Double-click any task title to edit · Saved automatically in your browser
            </p>
          )}
        </footer>
      </main>
    </div>
  );
}
