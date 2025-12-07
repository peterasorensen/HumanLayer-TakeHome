import { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

interface InputBarProps {
  onSend: (message: string) => void;
  onSpawnSubagent?: () => void;
  disabled?: boolean;
  isProcessing?: boolean;
  placeholder?: string;
}

export function InputBar({
  onSend,
  onSpawnSubagent,
  disabled = false,
  isProcessing = false,
  placeholder = 'Type your message...',
}: InputBarProps) {
  const [input, setInput] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [input]);

  const handleSend = () => {
    if (input.trim() && !disabled) {
      onSend(input.trim());
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-dark-600 bg-dark-800/50 backdrop-blur-sm p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex gap-3 items-end">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={disabled}
              rows={1}
              className={clsx(
                'w-full bg-dark-700 border border-dark-600 rounded-xl px-4 py-3 text-gray-100',
                'placeholder-gray-500 resize-none outline-none transition-all',
                'focus:border-accent-cyan focus:ring-2 focus:ring-accent-cyan/20',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                'scrollbar-thin max-h-32'
              )}
            />
            <div className="absolute bottom-2 right-2 text-xs text-gray-500">
              {isProcessing ? 'Processing...' : 'Cmd+Enter to send'}
            </div>
          </div>

          <div className="flex gap-2">
            {onSpawnSubagent && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={onSpawnSubagent}
                disabled={disabled}
                className={clsx(
                  'px-4 py-3 rounded-xl font-medium transition-all',
                  'bg-purple-600 hover:bg-purple-500 text-white',
                  'disabled:opacity-50 disabled:cursor-not-allowed',
                  'flex items-center gap-2 shadow-lg hover:shadow-xl'
                )}
                title="Spawn a new subagent"
              >
                <Sparkles className="w-4 h-4" />
              </motion.button>
            )}

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSend}
              disabled={disabled || !input.trim()}
              className={clsx(
                'px-6 py-3 rounded-xl font-medium transition-all',
                'bg-gradient-to-r from-accent-cyan to-blue-500',
                'hover:from-accent-cyan-light hover:to-blue-400',
                'text-dark-900 font-semibold',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                'flex items-center gap-2 shadow-lg hover:shadow-xl hover:glow'
              )}
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}
