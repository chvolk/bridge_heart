import type { Tool } from "./types.js";

const operations = {
  add: (a: number, b: number) => a + b,
  subtract: (a: number, b: number) => a - b,
  multiply: (a: number, b: number) => a * b,
  divide: (a: number, b: number) => a / b,
  percent: (a: number, b: number) => (a / b) * 100,
};

export const calculateTool: Tool = {
  name: "calculate",
  description:
    "Calculate labeled numeric pairs in one batch. For percentages use operation percent with a = part, b = total. Results use floating-point arithmetic. No expressions or scripts.",
  parameters: {
    type: "object",
    additionalProperties: false,
    required: ["operation", "rows"],
    properties: {
      operation: { type: "string", enum: Object.keys(operations) },
      rows: {
        type: "array",
        minItems: 1,
        maxItems: 100,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["label", "a", "b"],
          properties: {
            label: { type: "string", minLength: 1, maxLength: 80 },
            a: { type: "number" },
            b: { type: "number" },
          },
        },
      },
    },
  },
  async call(args) {
    const op = args.operation as keyof typeof operations;
    const rows = args.rows as { label: string; a: number; b: number }[];
    const results = [];
    for (const { label, a, b } of rows) {
      const result = operations[op](a, b);
      if (!Number.isFinite(result))
        return {
          isError: true,
          content: "Non-finite result for " + JSON.stringify(label) + ". Check the operands and denominator.",
        };
      results.push({ label, result });
    }
    return { content: JSON.stringify(results) };
  },
};
