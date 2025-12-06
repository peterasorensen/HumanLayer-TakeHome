import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';
import type { LanguageModel } from 'ai';

export type Provider = 'openai' | 'anthropic';

// Default to OpenAI
export const DEFAULT_PROVIDER: Provider = (process.env.LLM_PROVIDER as Provider) || 'openai';

// Model configurations per provider
const MODEL_CONFIG = {
  openai: {
    orchestrator: process.env.ORCHESTRATOR_MODEL || 'gpt-4o',
    subagent: process.env.SUBAGENT_MODEL || 'gpt-4o-mini',
    contextReducer: process.env.CONTEXT_REDUCER_MODEL || 'gpt-4o-mini',
  },
  anthropic: {
    orchestrator: process.env.ORCHESTRATOR_MODEL || 'claude-opus-4-5-20251101',
    subagent: process.env.SUBAGENT_MODEL || 'claude-sonnet-4-5-20250929',
    contextReducer: process.env.CONTEXT_REDUCER_MODEL || 'claude-3-5-haiku-20241022',
  },
};

/**
 * Get the configured LLM provider
 */
export function getProvider(): Provider {
  return DEFAULT_PROVIDER;
}

/**
 * Get the orchestrator model for the current provider
 */
export function getOrchestratorModel(): LanguageModel {
  const provider = getProvider();
  const modelId = MODEL_CONFIG[provider].orchestrator;

  if (provider === 'openai') {
    return openai(modelId) as unknown as LanguageModel;
  }
  return anthropic(modelId) as unknown as LanguageModel;
}

/**
 * Get the subagent model for the current provider
 */
export function getSubagentModel(): LanguageModel {
  const provider = getProvider();
  const modelId = MODEL_CONFIG[provider].subagent;

  if (provider === 'openai') {
    return openai(modelId) as unknown as LanguageModel;
  }
  return anthropic(modelId) as unknown as LanguageModel;
}

/**
 * Get the context reducer model for the current provider
 */
export function getContextReducerModel(): LanguageModel {
  const provider = getProvider();
  const modelId = MODEL_CONFIG[provider].contextReducer;

  if (provider === 'openai') {
    return openai(modelId) as unknown as LanguageModel;
  }
  return anthropic(modelId) as unknown as LanguageModel;
}

/**
 * Get model name for logging
 */
export function getModelNames(): { orchestrator: string; subagent: string; contextReducer: string } {
  const provider = getProvider();
  return MODEL_CONFIG[provider];
}
