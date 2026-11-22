import Actions from '../modules/tinyintent-actions';

export type ModelInfo = { id: string; label: string; file: string };

export const MODELS: ModelInfo[] = [
  { id: 'qwen3-0.6b', label: 'Qwen3 0.6B', file: 'Qwen3-0.6B-Q4_K_M.gguf' },
  { id: 'qwen2.5-0.5b', label: 'Qwen2.5 0.5B', file: 'qwen2.5-0.5b-instruct-q4_k_m.gguf' },
  { id: 'qwen2.5-1.5b', label: 'Qwen2.5 1.5B', file: 'qwen2.5-1.5b-instruct-q4_k_m.gguf' },
];

/** Models are pushed by scripts/push_models.ps1 to /sdcard/Android/data/<pkg>/files/models. */
export const modelsDir = () => `${Actions.externalFilesDir()}/models`;

export function installedModels(): Set<string> {
  return new Set(Actions.listFiles('models').map((f) => f.name));
}
