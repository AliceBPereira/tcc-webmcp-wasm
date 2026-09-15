type JsonSchemaPrimitiveType = 'string' | 'number' | 'integer' | 'boolean';

type JsonSchemaValue = {
  type?: 'object' | JsonSchemaPrimitiveType;
  description?: string;
  enum?: readonly (string | number)[];
  properties?: Record<string, JsonSchemaValue>;
  required?: string[];
};

interface ModelContextTool<Input extends Record<string, unknown> = Record<string, unknown>> {
  name: string;
  description: string;
  inputSchema: JsonSchemaValue;
  execute: (input: Input) => unknown | Promise<unknown>;
}

interface ModelContextRegisterOptions {
  signal?: AbortSignal;
}

interface ModelContext {
  registerTool<Input extends Record<string, unknown> = Record<string, unknown>>(
    tool: ModelContextTool<Input>,
    options?: ModelContextRegisterOptions,
  ): void;
}

interface Navigator {
  modelContext?: ModelContext;
}
