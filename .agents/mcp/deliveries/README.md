# Deliveries MCP server

A simple Model Context Protocol (MCP) server, written in Node.js with ES
modules, that lets an agent consult, add and remove student deliveries in
`data/lliuraments.json` without editing the file by hand.

The only dependencies are the official `@modelcontextprotocol/sdk` and `zod`.

## Data file

The server reads and writes `data/lliuraments.json` at the repository root.
The path is resolved from this module's location (`import.meta.url`), not from
the current working directory, because OpenCode starts MCP servers from an
arbitrary folder. The file structure is:

- `practices`: `{ id, title, dueDate }`
- `students`: `{ id, name, group }`
- `deliveries`: `{ studentId, practiceId, date }`

The server never changes this structure. The file is always saved as JSON with
2-space indentation.

## Tools

### `list_pending`

Returns, for each student (or only those in the given group), the practices
they have not delivered yet.

| Parameter | Type   | Required | Description                          |
|-----------|--------|----------|--------------------------------------|
| `group`   | string | no       | Filter students by group, e.g. `2A`  |

### `add_delivery`

Records that a student delivered a practice on the given date and saves the
data file. Returns a clear error, without saving anything, when:

- the student does not exist,
- the practice does not exist,
- the date is not a real date in `YYYY-MM-DD` format,
- the student has already delivered that practice.

| Parameter    | Type    | Required | Description                     |
|--------------|---------|----------|---------------------------------|
| `studentId`  | integer | yes      | Id of the student               |
| `practiceId` | integer | yes      | Id of the practice              |
| `date`       | string  | yes      | Delivery date, `YYYY-MM-DD`     |

### `remove_delivery`

Removes the delivery of a practice by a student and saves the data file.
Returns an error when that delivery does not exist.

| Parameter    | Type    | Required | Description         |
|--------------|---------|----------|---------------------|
| `studentId`  | integer | yes      | Id of the student   |
| `practiceId` | integer | yes      | Id of the practice  |

## Run

```sh
node server.js
```

The server speaks MCP over stdio. It is registered in the project's
`opencode.json` as a local MCP server with the command
`["node", ".agents/mcp/deliveries/server.js"]`.

## Test

The pure logic (pending calculation and validation) lives in exported
functions that receive the data as a parameter, so the tests use sample data
and never read or modify `data/lliuraments.json`.

```sh
npm install
npm test
```