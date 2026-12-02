import React, { useState } from 'react';
import { CheckCircle2, XCircle, RotateCcw, Clock } from 'lucide-react';
import type { TaskDoc, TaskStatus } from '../../types/visara';

interface TasksScreenProps {
  tasks: TaskDoc[];
  onApprove: (task: TaskDoc) => Promise<void>;
  onReject: (task: TaskDoc) => Promise<void>;
  onRetry: (task: TaskDoc) => Promise<void>;
  onCancel: (task: TaskDoc) => Promise<void>;
}

export const TasksScreen: React.FC<TasksScreenProps> = ({
  tasks,
  onApprove,
  onReject,
  onRetry,
  onCancel,
}) => {
  const [filter, setFilter] = useState<'all' | TaskStatus>('all');

  const filtered = tasks.filter((t) => filter === 'all' || t.status === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
          Central AI Task Manager
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Every delegated AI operation with execution history, agent assignment, and approval controls
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B1730] rounded-xl w-fit border border-slate-200 dark:border-slate-800">
        {(
          ['all', 'awaiting_approval', 'pending', 'running', 'completed', 'failed', 'cancelled'] as const
        ).map((st) => (
          <button
            key={st}
            onClick={() => setFilter(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              filter === st
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {st === 'all' ? 'All Tasks' : st.replace('_', ' ')}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-12 text-center space-y-2">
          <Clock className="w-7 h-7 mx-auto text-slate-400" />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No tasks in this status yet.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((task) => (
            <div
              key={task.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-display text-base font-bold text-[#0B1B3A] dark:text-white">
                    {task.description}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {task.agentName} · Status:{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {task.status.replace('_', ' ')}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {task.status === 'awaiting_approval' && (
                    <>
                      <button
                        onClick={() => onApprove(task)}
                        className="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        onClick={() => onReject(task)}
                        className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}
                  {task.status === 'failed' && (
                    <button
                      onClick={() => onRetry(task)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-blue-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  )}
                  {(task.status === 'pending' || task.status === 'running') && (
                    <button
                      onClick={() => onCancel(task)}
                      className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              {task.actionSummary && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Action Plan:</strong> {task.actionSummary}
                </p>
              )}
              {task.resultSummary && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#071124] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {task.resultSummary}
                </div>
              )}
              {task.errorMessage && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                  {task.errorMessage}
                </div>
              )}

              {task.history && task.history.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  {task.history.map((h, i) => (
                    <p key={i} className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                      {h.at.slice(0, 19).replace('T', ' ')} · {h.status} · {h.note}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
