

export type AiProviderId =
  | 'cloud_default'
  | 'ollama'
  | 'lmstudio'
  | 'llamacpp_openai'
  | 'local_vision_offline';

export interface AiProviderConfig {
  provider: AiProviderId;
  endpointUrl: string;
  modelName: string;
  temperature: number;
  autoFallback: boolean;
}

export const AI_PROVIDER_META: Record<
  AiProviderId,
  {
    label: string;
    shortLabel: string;
    defaultEndpoint: string;
    defaultModel: string;
    suggestedModels: string[];
    description: string;
    helpHint: string;
  }
> = {
  cloud_default: {
    label: 'IA en Nube Integrada (Por Defecto)',
    shortLabel: 'IA Nube',
    defaultEndpoint: '',
    defaultModel: 'cloud-vision-3d',
    suggestedModels: ['cloud-vision-3d'],
    description:
      'Usa el motor multimodal del servidor con síntesis morfológica automática.',
    helpHint: 'No requiere instalar nada adicional en tu PC.',
  },
  ollama: {
    label: 'Ollama Local en tu PC (Puerto 11434)',
    shortLabel: 'Ollama Local',
    defaultEndpoint: 'http://127.0.0.1:11434',
    defaultModel: 'llama3.2-vision',
    suggestedModels: [
      'llama3.2-vision',
      'llava:latest',
      'llava-llama3',
      'qwen2.5-vl',
      'minicpm-v',
      'gemma3:12b',
      'bakllava',
      'moondream',
    ],
    description:
      'Conecta directamente con Ollama ejecutándose en tu ordenador para analizar la imagen con modelos de visión locales.',
    helpHint:
      'Ejecuta "ollama serve" y descarga un modelo con visión, ej: "ollama pull llama3.2-vision" o "ollama pull llava".',
  },
  lmstudio: {
    label: 'LM Studio Local (Servidor Puerto 1234)',
    shortLabel: 'LM Studio',
    defaultEndpoint: 'http://127.0.0.1:1234/v1',
    defaultModel: 'qwen2.5-vl-7b-instruct',
    suggestedModels: [
      'qwen2.5-vl-7b-instruct',
      'llava-v1.5-7b',
      'pixtral-12b',
      'minicpm-v-2_6',
      'gemma-3-12b-it',
    ],
    description:
      'Usa el servidor local de LM Studio (pestaña Developer / Local Server) con cualquier modelo VLM cargado.',
    helpHint:
      'En LM Studio activa "Start Server" (puerto 1234) y habilita CORS si usas el navegador.',
  },
  llamacpp_openai: {
    label: 'Llama.cpp / LocalAI / Jan / vLLM (OpenAI Local)',
    shortLabel: 'Llama.cpp / LocalAI',
    defaultEndpoint: 'http://127.0.0.1:8080/v1',
    defaultModel: 'llava-v1.6',
    suggestedModels: ['llava-v1.6', 'qwen2-vl', 'minicpm-v', 'default'],
    description:
      'Conecta con cualquier servidor local compatible con la ruta /v1/chat/completions (llama-server, LocalAI, Jan, KoboldCpp, TextGenWebUI).',
    helpHint: 'Asegúrate de iniciar llama-server con soporte multimodal (--mmproj).',
  },
  local_vision_offline: {
    label: 'Visión Computacional Local Offline (Instantáneo sin LLM)',
    shortLabel: 'Visión Offline',
    defaultEndpoint: '',
    defaultModel: 'pixel-morph-v2',
    suggestedModels: ['pixel-morph-v2'],
    description:
      'Analiza en milisegundos la silueta, espinosidad, apertura y paleta cromática directamente desde los píxeles en tu PC sin depender de servidores externos.',
    helpHint: 'Funciona 100% sin conexión a internet ni modelos pesados.',
  },
};

export function isVisionCapableModelName(modelName: string): boolean {
  return /vision|vl\b|qwen2\.?5?-?vl|qwen3-?vl|llava|bakllava|moondream|minicpm-?v|pixtral|gemma3|mistral-small3|internvl|cogvlm|llama4|granite3\.2-vision/i.test(
    modelName || ''
  );
}

const AI_CONFIG_STORAGE_KEY = 'arborea_ai_provider_config_v1';

export const DEFAULT_AI_PROVIDER_CONFIG: AiProviderConfig = {
  provider: 'cloud_default',
  endpointUrl: 'http://127.0.0.1:11434',
  modelName: 'llama3.2-vision',
  temperature: 0.3,
  autoFallback: true,
};

export function loadAiProviderConfig(): AiProviderConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AI_PROVIDER_CONFIG };
    const parsed = JSON.parse(raw);
    const provider: AiProviderId =
      parsed?.provider && AI_PROVIDER_META[parsed.provider as AiProviderId]
        ? (parsed.provider as AiProviderId)
        : 'cloud_default';
    const meta = AI_PROVIDER_META[provider];
    return {
      provider,
      endpointUrl:
        typeof parsed?.endpointUrl === 'string' && parsed.endpointUrl.trim()
          ? parsed.endpointUrl.trim()
          : meta.defaultEndpoint,
      modelName:
        typeof parsed?.modelName === 'string' && parsed.modelName.trim()
          ? parsed.modelName.trim()
          : meta.defaultModel,
      temperature:
        typeof parsed?.temperature === 'number' && Number.isFinite(parsed.temperature)
          ? Math.max(0, Math.min(1.2, parsed.temperature))
          : 0.3,
      autoFallback: parsed?.autoFallback !== false,
    };
  } catch {
    return { ...DEFAULT_AI_PROVIDER_CONFIG };
  }
}

export function saveAiProviderConfig(cfg: AiProviderConfig): void {
  try {
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Detects installed models in local Ollama / LM Studio / Llama.cpp:
 * Tries direct browser localhost connection first (works even if frontend is opened from remote preview),
 * then falls back to the local Express backend route `/api/ai/local-models`.
 */
export async function detectLocalAiModels(
  cfg: AiProviderConfig
): Promise<{ ok: boolean; models: string[]; message: string }> {
  if (cfg.provider === 'cloud_default' || cfg.provider === 'local_vision_offline') {
    const meta = AI_PROVIDER_META[cfg.provider];
    return {
      ok: true,
      models: meta.suggestedModels,
      message: `${meta.shortLabel} listo para usar.`,
    };
  }

  const base = (cfg.endpointUrl || AI_PROVIDER_META[cfg.provider].defaultEndpoint).replace(
    /\/+$/,
    ''
  );

  // 1. Try direct browser fetch to localhost (skip on HTTPS -> http:// to avoid Mixed Content delay)
  const isMixedContentBlocked =
    typeof window !== 'undefined' &&
    window.location?.protocol === 'https:' &&
    base.toLowerCase().startsWith('http://');

  if (!isMixedContentBlocked) {
    try {
      if (cfg.provider === 'ollama') {
        const r = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(2500) });
        if (r.ok) {
          const data = await r.json();
          const models: string[] = Array.isArray(data?.models)
            ? data.models.map((m: any) => String(m.name || m.model || '')).filter(Boolean)
            : [];
          return {
            ok: true,
            models,
            message:
              models.length > 0
                ? `Conectado a Ollama (${models.length} modelos detectados)`
                : 'Conectado a Ollama (0 modelos instalados; ejecuta "ollama pull llama3.2-vision")',
          };
        }
      } else {
        const modelsUrl = base.endsWith('/v1') ? `${base}/models` : `${base}/v1/models`;
        const r = await fetch(modelsUrl, { signal: AbortSignal.timeout(2500) });
        if (r.ok) {
          const data = await r.json();
          const models: string[] = Array.isArray(data?.data)
            ? data.data.map((m: any) => String(m.id || '')).filter(Boolean)
            : [];
          return {
            ok: true,
            models,
            message: `Conectado al servidor local (${models.length} modelos detectados)`,
          };
        }
      }
    } catch {
      // Browser direct fetch may be blocked by CORS if OLLAMA_ORIGINS is not set; try backend proxy next
    }
  }

  // 2. Try via the Express backend proxy `/api/ai/local-models` (works with zero CORS when running locally on PC)
  try {
    const r = await fetch('/api/ai/local-models', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: cfg.provider,
        endpointUrl: base,
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (r.ok && data?.ok) {
      const models: string[] = Array.isArray(data.models) ? data.models : [];
      return {
        ok: true,
        models,
        message:
          models.length > 0
            ? `Conectado vía servidor local (${models.length} modelos detectados)`
            : 'Servidor local conectado.',
      };
    }
    return {
      ok: false,
      models: [],
      message:
        data?.error ||
        `No se detectó ${AI_PROVIDER_META[cfg.provider].shortLabel} en ${base}.`,
    };
  } catch (err: any) {
    return {
      ok: false,
      models: [],
      message:
        err?.message ||
        `No se pudo conectar con ${AI_PROVIDER_META[cfg.provider].shortLabel} en ${base}.`,
    };
  }
}
