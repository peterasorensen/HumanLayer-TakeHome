import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  CircleDot,
  CheckCircle,
  XCircle,
  Loader2,
  Zap,
} from 'lucide-react';
import { Subagent } from '../types';
import { ToolCallDisplay } from './ToolCallDisplay';
import clsx from 'clsx';

interface SubagentCardProps {
  subagent: Subagent;
  onToggleExpanded: () => void;
}

export function SubagentCard({ subagent, onToggleExpanded }: SubagentCardProps) {
  const getStatusIcon = () => {
    switch (subagent.status) {
      case 'active':
      case 'thinking':
      case 'running':
        return <Loader2 className="w-4 h-4 text-accent-cyan animate-spin" />;
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-400" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-400" />;
      default:
        return <CircleDot className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStatusColor = () => {
    switch (subagent.status) {
      case 'active':
      case 'thinking':
      case 'running':
        return 'border-accent-cyan/30 shadow-accent-cyan/10';
      case 'completed':
        return 'border-green-500/30 shadow-green-500/10';
      case 'error':
        return 'border-red-500/30 shadow-red-500/10';
      default:
        return 'border-dark-600 shadow-none';
    }
  };

  const getStatusBadge = () => {
    const colors: Record<string, string> = {
      idle: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
      thinking: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
      running: 'bg-accent-cyan/20 text-accent-cyan border-accent-cyan/30',
      active: 'bg-accent-cyan/20 text-accent-cyan border-accent-cyan/30',
      completed: 'bg-green-500/20 text-green-400 border-green-500/30',
      error: 'bg-red-500/20 text-red-400 border-red-500/30',
    };

    return (
      <span
        className={clsx(
          'px-2 py-0.5 rounded-full text-xs font-medium border',
          colors[subagent.status]
        )}
      >
        {subagent.status}
      </span>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className={clsx(
        'card transition-all duration-200',
        getStatusColor(),
        subagent.isExpanded && 'ring-2 ring-accent-cyan/20'
      )}
    >
      {/* Header */}
      <button
        onClick={onToggleExpanded}
        className="w-full p-4 flex items-center gap-3 hover:bg-dark-700/50 transition-colors rounded-t-lg"
      >
        {subagent.isExpanded ? (
          <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
        )}

        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center flex-shrink-0">
          <Zap className="w-4 h-4 text-white" />
        </div>

        <div className="flex-1 text-left min-w-0">
          <div className="font-semibold text-sm text-gray-100 truncate">{subagent.name}</div>
          <div className="text-xs text-gray-500 truncate">{subagent.type}</div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {getStatusIcon()}
          {getStatusBadge()}
        </div>
      </button>

      {/* Expanded Content */}
      <AnimatePresence>
        {subagent.isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-dark-600"
          >
            <div className="p-4 space-y-4">
              {/* Current Task */}
              {subagent.currentTask && (
                <div>
                  <div className="text-xs font-semibold text-gray-400 mb-2">Current Task:</div>
                  <div className="bg-dark-900/50 rounded-lg p-3 text-sm text-gray-300">
                    {subagent.currentTask}
                  </div>
                </div>
              )}

              {/* Output */}
              {subagent.output && (
                <div>
                  <div className="text-xs font-semibold text-gray-400 mb-2">Output:</div>
                  <div className="bg-dark-900/50 rounded-lg p-3 max-h-48 overflow-y-auto scrollbar-thin">
                    <pre className="text-xs text-gray-300 whitespace-pre-wrap break-words font-mono">
                      {subagent.output}
                    </pre>
                  </div>
                </div>
              )}

              {/* Tool Calls */}
              {subagent.toolCalls.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-gray-400 mb-2">
                    Tool Calls ({subagent.toolCalls.length}):
                  </div>
                  <div className="space-y-2">
                    {subagent.toolCalls.map((toolCall) => (
                      <ToolCallDisplay key={toolCall.id} toolCall={toolCall} />
                    ))}
                  </div>
                </div>
              )}

              {/* Metadata */}
              <div className="text-xs text-gray-500 pt-2 border-t border-dark-600">
                Created {new Date(subagent.createdAt).toLocaleString()}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
