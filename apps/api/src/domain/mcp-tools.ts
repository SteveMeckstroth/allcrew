export interface McpToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, { type: 'string'; description: string }>;
    required: string[];
    additionalProperties: false;
  };
  annotations: McpToolAnnotations;
}

const date = (description: string) => ({ type: 'string' as const, description });
const text = (description: string) => ({ type: 'string' as const, description });

function tool(
  name: string,
  description: string,
  annotations: McpToolAnnotations,
  properties: Record<string, { type: 'string'; description: string }>,
  required: string[],
): McpToolDefinition {
  return {
    name,
    description,
    annotations,
    inputSchema: { type: 'object', properties, required, additionalProperties: false },
  };
}

const readOnly: McpToolAnnotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true };
const booking: McpToolAnnotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: false };
const packing: McpToolAnnotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: true };

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  tool(
    'family_timeline',
    'Show this family\'s practices, events, and private sessions between two dates, in time order.',
    readOnly,
    {
      from: date('First date to include, as YYYY-MM-DD.'),
      to: date('Last date to include, as YYYY-MM-DD.'),
    },
    ['from', 'to'],
  ),
  tool(
    'schedule_conflicts',
    'Show schedule conflicts for this family\'s children and drivers between two dates.',
    readOnly,
    {
      from: date('First date to include, as YYYY-MM-DD.'),
      to: date('Last date to include, as YYYY-MM-DD.'),
    },
    ['from', 'to'],
  ),
  tool(
    'child_checklist',
    'Read one child\'s costume, gear, uniform, or packing checklist, including items that are not packed yet.',
    readOnly,
    {
      checklistId: text('Checklist to read.'),
      childId: text('Child whose packing progress to read.'),
    },
    ['checklistId', 'childId'],
  ),
  tool(
    'open_private_sessions',
    'List open 1-on-1 private session slots in the organizations linked to the signed-in user.',
    readOnly,
    {},
    [],
  ),
  tool(
    'organization_schedule',
    'Read the group schedule for one organization the signed-in user belongs to.',
    readOnly,
    { organizationId: text('Organization whose group schedule to read.') },
    ['organizationId'],
  ),
  tool(
    'book_private_session',
    'Book an open 1-on-1 private session for one child and name the driver.',
    booking,
    {
      slotId: text('Open private session to book.'),
      childId: text('Child who will attend.'),
      driverName: text('Person responsible for transportation.'),
    },
    ['slotId', 'childId', 'driverName'],
  ),
  tool(
    'mark_checklist_item_packed',
    'Mark one checklist item packed for one child. Marking it packed again leaves it packed.',
    packing,
    {
      itemId: text('Checklist item to mark packed.'),
      childId: text('Child the item is packed for.'),
    },
    ['itemId', 'childId'],
  ),
];

export function mcpToolCatalog(): McpToolDefinition[] {
  return MCP_TOOLS.map((entry) => ({
    name: entry.name,
    description: entry.description,
    inputSchema: entry.inputSchema,
    annotations: { ...entry.annotations },
  }));
}

export function findMcpTool(name: string): McpToolDefinition | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
