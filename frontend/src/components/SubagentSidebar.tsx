import { motion, AnimatePresence } from 'framer-motion';
import { Users, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Subagent } from '../types';
import { SubagentCard } from './SubagentCard';
import clsx from 'clsx';

interface SubagentSidebarProps {
  subagents: Subagent[];
  onToggleSubagentExpanded: (subagentId: string) => void;
}

export function SubagentSidebar({ subagents, onToggleSubagentExpanded }: SubagentSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const activeCount = subagents.filter((sa) => sa.status === 'active' || sa.status === 'thinking').length;

  return (
    <>
      {/* Toggle Button */}
      <motion.button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className={clsx(
          'fixed top-20 z-50 p-2 rounded-l-lg bg-dark-800 border border-r-0 border-dark-600',
          'hover:bg-dark-700 transition-all shadow-lg',
          isCollapsed ? 'right-0' : 'right-[30%]'
        )}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        {isCollapsed ? (
          <ChevronLeft className="w-4 h-4 text-gray-400" />
        ) : (
          <ChevronRight className="w-4 h-4 text-gray-400" />
        )}
      </motion.button>

      {/* Sidebar */}
      <motion.div
        initial={false}
        animate={{ width: isCollapsed ? 0 : '30%' }}
        transition={{ duration: 0.3 }}
        className="h-full overflow-hidden border-l border-dark-600 bg-dark-800/30 backdrop-blur-sm"
      >
        <div className="h-full flex flex-col">
          {/* Header */}
          <div className="flex-shrink-0 border-b border-dark-600 px-6 py-4 bg-dark-800/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg">
                  <Users className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-100">Subagents</h2>
                  <p className="text-xs text-gray-500">{subagents.length} total</p>
                </div>
              </div>

              {activeCount > 0 && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="px-3 py-1.5 rounded-full bg-accent-cyan/10 border border-accent-cyan/30"
                >
                  <span className="text-xs text-accent-cyan font-medium">{activeCount} active</span>
                </motion.div>
              )}
            </div>
          </div>

          {/* Subagent List */}
          <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
            <AnimatePresence>
              {subagents.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center py-12"
                >
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-dark-700 border border-dark-600 flex items-center justify-center">
                    <Users className="w-8 h-8 text-gray-600" />
                  </div>
                  <p className="text-sm text-gray-500">No subagents yet</p>
                  <p className="text-xs text-gray-600 mt-1">
                    Subagents will appear here when spawned
                  </p>
                </motion.div>
              ) : (
                <div className="space-y-3">
                  {subagents.map((subagent) => (
                    <SubagentCard
                      key={subagent.id}
                      subagent={subagent}
                      onToggleExpanded={() => onToggleSubagentExpanded(subagent.id)}
                    />
                  ))}
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </>
  );
}
