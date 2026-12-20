export const health = {
  status: "ok",
  service: "basalt",
  model: "local",
  loaded: true,
  loading: false,
  max_context: 32768,
};

export const model = {
  id: "local",
  object: "model",
  created: 1790000000,
  owned_by: "basalt",
  status: { value: "loaded" },
  asleep: false,
  context_length: 65536,
  meta: { n_ctx: 65536 },
  architecture: {
    input_modalities: ["text", "image"],
    output_modalities: ["text"],
  },
  reasoning: {
    supported_efforts: ["none", "low", "high"],
    default_effort: "high",
  },
};

export const props = {
  model_alias: "local",
  default_generation_settings: { n_ctx: 32768 },
  modalities: { vision: false, video: false },
  is_sleeping: false,
  chat_template_caps: {
    supports_reasoning_effort: true,
    supports_preserve_reasoning: false,
  },
};
