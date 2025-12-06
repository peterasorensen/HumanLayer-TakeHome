import { motion } from 'framer-motion';
import { User, Bot } from 'lucide-react';
import { Message } from '../types';
import { StreamingText } from './StreamingText';
import { ToolCallDisplay } from './ToolCallDisplay';
import clsx from 'clsx';

interface MessageBubbleProps {
  message: Message;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={clsx('flex gap-3', isUser ? 'flex-row-reverse' : 'flex-row')}
    >
      <div
        className={clsx(
          'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center',
          isUser
            ? 'bg-gradient-to-br from-accent-cyan to-blue-500'
            : 'bg-gradient-to-br from-purple-500 to-pink-500'
        )}
      >
        {isUser ? <User className="w-4 h-4 text-white" /> : <Bot className="w-4 h-4 text-white" />}
      </div>

      <div className={clsx('flex-1 max-w-[80%]', isUser && 'flex justify-end')}>
        <div
          className={clsx(
            'rounded-2xl px-4 py-3 shadow-lg',
            isUser
              ? 'bg-gradient-to-br from-accent-cyan/20 to-blue-500/20 border border-accent-cyan/30'
              : 'bg-dark-800 border border-dark-600'
          )}
        >
          <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
            <StreamingText
              text={message.content}
              isStreaming={message.isStreaming}
              className="text-gray-100"
            />
          </div>

          {message.toolCalls && message.toolCalls.length > 0 && (
            <div className="mt-3 space-y-2">
              {message.toolCalls.map((toolCall) => (
                <ToolCallDisplay key={toolCall.id} toolCall={toolCall} />
              ))}
            </div>
          )}

          <div className="mt-2 text-xs text-gray-500">
            {new Date(message.timestamp).toLocaleTimeString()}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
