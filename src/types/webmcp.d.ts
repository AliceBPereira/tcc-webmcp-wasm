type JsonSchemaPrimitiveType = 'string' | 'number' | 'integer' | 'boolean';

type JsonSchemaValue = {
  type?: 'object' | JsonSchemaPrimitiveType;
  description?: string;
  enum?: readonly (string | number)[];
  properties?: Record<string, JsonSchemaValue>;
  required?: string[];
  [key: string]: unknown;
};

interface ModelContextToolAnnotations {
  readOnlyHint?: boolean;
  consequentialHint?: boolean;
  untrustedContentHint?: boolean;
}

interface ModelContextToolExecutionContext {
  signal?: AbortSignal;
}

interface ModelContextTool<Input extends Record<string, unknown> = Record<string, unknown>> {
  name: string;
  description: string;
  inputSchema: JsonSchemaValue;
  annotations?: ModelContextToolAnnotations;
  execute: (input: Input, context?: ModelContextToolExecutionContext) => unknown | Promise<unknown>;
}

interface ModelContextRegisterOptions {
  signal?: AbortSignal;
  exposedTo?: string[];
}

interface ModelContext {
  registerTool<Input extends Record<string, unknown> = Record<string, unknown>>(
    tool: ModelContextTool<Input>,
    options?: ModelContextRegisterOptions,
  ): void | Promise<void>;
  getTools?: (options?: { fromOrigins?: string[] }) => Promise<unknown[]>;
  executeTool?: (tool: unknown, inputJson: string, options?: { signal?: AbortSignal }) => Promise<unknown>;
  addEventListener?: (type: string, listener: (event: Event) => void) => void;
  removeEventListener?: (type: string, listener: (event: Event) => void) => void;
}

interface Document {
  modelContext?: ModelContext;
}

interface Navigator {
  modelContext?: ModelContext;
}

