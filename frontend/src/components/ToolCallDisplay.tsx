import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronRight, Terminal, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { ToolCall } from '../types';
import clsx from 'clsx';

interface ToolCallDisplayProps {
  toolCall: ToolCall;
}

export function ToolCallDisplay({ toolCall }: ToolCallDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const getStatusIcon = () => {
    switch (toolCall.status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-400" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-400" />;
      case 'running':
        return <Loader2 className="w-4 h-4 text-accent-cyan animate-spin" />;
      default:
        return <Terminal className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStatusColor = () => {
    switch (toolCall.status) {
      case 'success':
        return 'border-green-500/30 bg-green-500/5';
      case 'error':
        return 'border-red-500/30 bg-red-500/5';
      case 'running':
        return 'border-accent-cyan/30 bg-accent-cyan/5';
      default:
        return 'border-dark-600 bg-dark-800/50';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={clsx('rounded-lg border p-3 transition-colors', getStatusColor())}
    >
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center gap-2 text-left hover:opacity-80 transition-opacity"
      >
        {isExpanded ? (
          <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
        )}
        {getStatusIcon()}
        <span className="font-mono text-sm text-accent-cyan font-medium">{toolCall.name}</span>
        <span className="text-xs text-gray-500 ml-auto">
          {new Date(toolCall.timestamp).toLocaleTimeString()}
        </span>
      </button>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-2">
              <div>
                <div className="text-xs text-gray-400 font-semibold mb-1">Arguments:</div>
                <pre className="text-xs bg-dark-900/50 rounded p-2 overflow-x-auto scrollbar-thin">
                  <code className="text-gray-300">
                    {JSON.stringify(toolCall.arguments, null, 2)}
                  </code>
                </pre>
              </div>

              {toolCall.result !== undefined && (
                <div>
                  <div className="text-xs text-gray-400 font-semibold mb-1">Result:</div>
                  <pre className="text-xs bg-dark-900/50 rounded p-2 overflow-x-auto scrollbar-thin">
                    <code className="text-gray-300">
                      {typeof toolCall.result === 'string'
                        ? toolCall.result
                        : JSON.stringify(toolCall.result, null, 2)}
                    </code>
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
