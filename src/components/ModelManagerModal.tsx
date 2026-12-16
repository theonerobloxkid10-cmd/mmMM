import React, { useState } from 'react';
import { X, Check, Cpu, Globe, Wand2, Sparkles } from 'lucide-react';
import type {
  AIProviderConfig,
  AIProviderId,
  AIWorkflowRole,
} from '../types/studio';

interface ModelManagerModalProps {
  providers: AIProviderConfig[];
  roleAssignments: Record<AIWorkflowRole, AIProviderId>;
  onUpdateProvider: (id: AIProviderId, patch: Partial<AIProviderConfig>) => void;
  onAssignRole: (role: AIWorkflowRole, providerId: AIProviderId) => void;
  onClose: () => void;
}

export const DEFAULT_AI_PROVIDERS: AIProviderConfig[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    modelId: 'gemini-4-hydrogen',
    endpoint: 'Built-in Studio Engine',
    apiKey: '',
    enabled: true,
    isBuiltIn: true,
    description: 'Default built-in multimodal engine with Google Search grounding and texture generation.',
  },
  {
    id: 'openai',
    name: 'OpenAI ChatGPT',
    modelId: 'gpt-4o-mini',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    apiKey: '',
    enabled: false,
    description: 'Bring your OpenAI API key for GPT-4o apparel critiques and prompt engineering.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    modelId: 'claude-3-7-sonnet-latest',
    endpoint: 'https://api.anthropic.com/v1/messages',
    apiKey: '',
    enabled: false,
    description: 'Bring your Anthropic key for structured garment construction and palette feedback.',
  },
  {
    id: 'kimi',
    name: 'Moonshot Kimi',
    modelId: 'moonshot-v1-8k',
    endpoint: 'https://api.moonshot.cn/v1/chat/completions',
    apiKey: '',
    enabled: false,
    description: 'Connect Moonshot Kimi for long-context design briefs and collection planning.',
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    modelId: 'sonar-pro',
    endpoint: 'https://api.perplexity.ai/chat/completions',
    apiKey: '',
    enabled: false,
    description: 'Live web-grounded streetwear and Roblox UGC trend research via Sonar.',
  },
  {
    id: 'custom',
    name: 'Custom OpenAI-Compatible',
    modelId: 'local-model',
    endpoint: 'http://localhost:11434/v1/chat/completions',
    apiKey: '',
    enabled: false,
    description: 'Connect Ollama, vLLM, Groq, OpenRouter, or any OpenAI-compatible endpoint.',
  },
];

export const ModelManagerModal: React.FC<ModelManagerModalProps> = ({
  providers,
  roleAssignments,
  onUpdateProvider,
  onAssignRole,
  onClose,
}) => {
  const [selectedTab, setSelectedTab] = useState<AIProviderId>('gemini');
  const activeProvider = providers.find((p) => p.id === selectedTab) || providers[0];

  const ROLES: Array<{ id: AIWorkflowRole; label: string; icon: React.ReactNode }> = [
    { id: 'copilot', label: 'Design Co-Pilot', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'researcher', label: 'Trend Researcher', icon: <Globe className="w-3.5 h-3.5" /> },
    { id: 'enhancer', label: 'Prompt Enhancer', icon: <Wand2 className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="model-manager-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-[#13151B] border border-white/10 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-[#E58E26]" />
            <h2 id="model-manager-title" className="font-display text-lg font-bold text-white">
              AI Models &amp; Integrations Hub
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close AI model manager"
            onClick={onClose}
            className="p-2 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Workflow Role Assignments */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#C4C9D4]">
              Default Model per Studio Workflow
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {ROLES.map((role) => (
                <div
                  key={role.id}
                  className="rounded-xl bg-[#181B22] border border-white/8 p-3 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <span className="text-[#E58E26]">{role.icon}</span>
                    <span>{role.label}</span>
                  </div>
                  <select
                    aria-label={`Model for ${role.label}`}
                    value={roleAssignments[role.id]}
                    onChange={(e) => onAssignRole(role.id, e.target.value as AIProviderId)}
                    className="w-full rounded-lg bg-[#101218] border border-white/10 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#E58E26]"
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.isBuiltIn ? '(Built-in)' : p.apiKey ? '(Key Ready)' : '(Needs Key)'}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Provider Selector & Config */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              {providers.map((p) => {
                const isSelected = p.id === activeProvider.id;
                const ready = p.isBuiltIn || Boolean(p.apiKey.trim());
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedTab(p.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-[#1D212B] border-[#E58E26] text-white'
                        : 'bg-[#171A21] border-white/8 text-[#C4C9D4] hover:border-white/20'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{p.name}</div>
                      <div className="text-[11px] font-mono text-[#9CA3AF] truncate">{p.modelId}</div>
                    </div>
                    <span
                      className={`text-[10px] font-medium shrink-0 ml-2 ${
                        ready ? 'text-emerald-400' : 'text-[#6B7280]'
                      }`}
                    >
                      {p.isBuiltIn ? 'Built-in' : ready ? 'Ready' : 'Optional'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="md:col-span-2 rounded-xl bg-[#181B22] border border-white/8 p-5 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    {activeProvider.name}
                  </h3>
                  <p className="text-xs text-[#9CA3AF] mt-1">{activeProvider.description}</p>
                </div>
                {activeProvider.isBuiltIn && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 shrink-0">
                    <Check className="w-3.5 h-3.5" />
                    <span>Active</span>
                  </span>
                )}
              </div>

              {activeProvider.isBuiltIn ? (
                <div className="rounded-lg bg-[#12151C] border border-white/8 p-4 space-y-2 text-xs text-[#C4C9D4]">
                  <div>
                    Engine: <span className="font-mono text-white">gemini-4-hydrogen</span> &amp;{' '}
                    <span className="font-mono text-white">gemini-3.1-flash-lite-image</span>
                  </div>
                  <p className="text-[#9CA3AF] leading-relaxed">
                    Google Gemini runs automatically through the studio backend using environment secrets. No manual API key entry is needed.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="provider-model-id"
                      className="block text-xs font-medium text-[#C4C9D4] mb-1"
                    >
                      Model ID
                    </label>
                    <input
                      id="provider-model-id"
                      type="text"
                      value={activeProvider.modelId}
                      onChange={(e) =>
                        onUpdateProvider(activeProvider.id, { modelId: e.target.value })
                      }
                      className="w-full rounded-lg bg-[#101218] border border-white/10 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#E58E26]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="provider-endpoint"
                      className="block text-xs font-medium text-[#C4C9D4] mb-1"
                    >
                      Endpoint URL
                    </label>
                    <input
                      id="provider-endpoint"
                      type="url"
                      value={activeProvider.endpoint}
                      onChange={(e) =>
                        onUpdateProvider(activeProvider.id, { endpoint: e.target.value })
                      }
                      className="w-full rounded-lg bg-[#101218] border border-white/10 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#E58E26]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="provider-api-key"
                      className="block text-xs font-medium text-[#C4C9D4] mb-1"
                    >
                      API Key (stored locally in your browser session)
                    </label>
                    <input
                      id="provider-api-key"
                      type="password"
                      value={activeProvider.apiKey}
                      onChange={(e) =>
                        onUpdateProvider(activeProvider.id, {
                          apiKey: e.target.value,
                          enabled: Boolean(e.target.value.trim()),
                        })
                      }
                      placeholder={`Enter ${activeProvider.name} key...`}
                      className="w-full rounded-lg bg-[#101218] border border-white/10 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#E58E26]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-white/8 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#E58E26] hover:bg-[#F59E0B] text-xs font-semibold text-[#0C0D10] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
