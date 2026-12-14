import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { z } from "zod";

// Resolve the data file relative to this module, not the current working
// directory: OpenCode starts MCP servers from an arbitrary folder.
const DATA_FILE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../data/lliuraments.json"
);

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Returns true when value is a real calendar date in YYYY-MM-DD format. */
export function isValidDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Returns, for each student (or only those in `group` when given), the
 * practices they have not delivered yet.
 */
export function getPendingPractices(data, group) {
  const delivered = new Set(
    data.deliveries.map((d) => `${d.studentId}:${d.practiceId}`)
  );
  const students = group
    ? data.students.filter((student) => student.group === group)
    : data.students;
  return students.map((student) => ({
    studentId: student.id,
    name: student.name,
    group: student.group,
    pending: data.practices
      .filter((practice) => !delivered.has(`${student.id}:${practice.id}`))
      .map((practice) => ({
        id: practice.id,
        title: practice.title,
        dueDate: practice.dueDate,
      })),
  }));
}

/**
 * Validates an add_delivery request against the data. Returns an error
 * message describing what fails, or null when the request is valid.
 */
export function validateAddDelivery(data, { studentId, practiceId, date }) {
  const student = data.students.find((s) => s.id === studentId);
  if (!student) return `Student ${studentId} does not exist.`;
  const practice = data.practices.find((p) => p.id === practiceId);
  if (!practice) return `Practice ${practiceId} does not exist.`;
  if (!isValidDate(date)) {
    return `Date "${date}" is not a real date in YYYY-MM-DD format.`;
  }
  const alreadyDelivered = data.deliveries.some(
    (d) => d.studentId === studentId && d.practiceId === practiceId
  );
  if (alreadyDelivered) {
    return `Student ${student.name} has already delivered practice ${practice.title}.`;
  }
  return null;
}

/**
 * Validates a remove_delivery request against the data. Returns an error
 * message describing what fails, or null when the request is valid.
 */
export function validateRemoveDelivery(data, { studentId, practiceId }) {
  const exists = data.deliveries.some(
    (d) => d.studentId === studentId && d.practiceId === practiceId
  );
  if (!exists) {
    return `Delivery for student ${studentId} and practice ${practiceId} does not exist.`;
  }
  return null;
}

async function readData() {
  const raw = await readFile(DATA_FILE, "utf8");
  return JSON.parse(raw);
}

async function writeData(data) {
  // Match the repository convention: 2-space indentation, no trailing newline.
  await writeFile(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

function toolResult(payload) {
  return { content: [{ type: "text", text: JSON.stringify(payload, null, 2) }] };
}

function toolError(message) {
  return { content: [{ type: "text", text: message }], isError: true };
}

const server = new McpServer({
  name: "deliveries",
  version: "1.0.0",
});

server.registerTool(
  "list_pending",
  {
    title: "List pending deliveries",
    description:
      "List, for each student (or only those in the given group), the practices they have not delivered yet.",
    inputSchema: {
      group: z.string().optional().describe("Filter students by group, e.g. 2A"),
    },
  },
  async ({ group }) => {
    const data = await readData();
    return toolResult(getPendingPractices(data, group));
  }
);

server.registerTool(
  "add_delivery",
  {
    title: "Add a delivery",
    description:
      "Record that a student delivered a practice on the given date (YYYY-MM-DD) and save the data file.",
    inputSchema: {
      studentId: z.number().int().describe("Id of the student"),
      practiceId: z.number().int().describe("Id of the practice"),
      date: z.string().describe("Delivery date in YYYY-MM-DD format"),
    },
  },
  async ({ studentId, practiceId, date }) => {
    const data = await readData();
    const error = validateAddDelivery(data, { studentId, practiceId, date });
    if (error) return toolError(error);
    data.deliveries.push({ studentId, practiceId, date });
    await writeData(data);
    return toolResult({
      added: { studentId, practiceId, date },
      totalDeliveries: data.deliveries.length,
    });
  }
);

server.registerTool(
  "remove_delivery",
  {
    title: "Remove a delivery",
    description:
      "Remove the delivery of a practice by a student and save the data file.",
    inputSchema: {
      studentId: z.number().int().describe("Id of the student"),
      practiceId: z.number().int().describe("Id of the practice"),
    },
  },
  async ({ studentId, practiceId }) => {
    const data = await readData();
    const error = validateRemoveDelivery(data, { studentId, practiceId });
    if (error) return toolError(error);
    data.deliveries = data.deliveries.filter(
      (d) => !(d.studentId === studentId && d.practiceId === practiceId)
    );
    await writeData(data);
    return toolResult({
      removed: { studentId, practiceId },
      totalDeliveries: data.deliveries.length,
    });
  }
);

// Only start the stdio server when this module is run directly, so tests
// can import the pure logic without keeping the process alive.
const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}