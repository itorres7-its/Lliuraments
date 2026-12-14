# T07 · Filter students by name

Depends on: T01

## Goal

The teacher can filter the student table by name: typing text into a search field shows only the rows whose student name contains that text (case-insensitive), clearing the field shows all students again, and when nothing matches the page shows a clear "no results" message. The filtering itself is a pure function in `webs/lliuraments.js`, unit-tested with `npm test`.

## Context

GitHub issue #1 ("Filtrar la taula d'alumnes pel nom", https://github.com/itorres7-its/Lliuraments/issues/1) asks for a search field next to the student table that filters the rows in real time as the teacher types, without reloading the page. T01 provides the grid and the read-only data flow; this task adds the filtering rule and the search field that uses it. All domain logic stays in `webs/lliuraments.js` as pure functions, so the same rules are unit-testable with `node --test`.

## Do not

- Do not add, remove or change any `/api` route or its behaviour (filtering is client-side only).
- Do not modify `data/lliuraments.json` or any stored data.
- Do not add any npm dependency, framework or build step.
- Do not change the behaviour of the existing exports of `webs/lliuraments.js` (only the new filter helper may be added).

## Acceptance criteria

1. **Logic:** `webs/lliuraments.js` exports one new pure function, `filterStudentsByName(students, query)`:
   - Returns a new array with the students whose `name` contains `query` as a substring, ignoring case (e.g. `"ada"` matches `"Ada Lovelace"`).
   - An empty or whitespace-only `query` returns all students (a shallow copy of the input array).
   - When no student matches, returns an empty array.
   - Does not mutate the input array or the student objects.

2. **Page:** `webs/index.html` shows a text input with the label "Cerca per nom" next to the student table. `webs/main.js` wires it so that every keystroke re-renders the grid showing only the students returned by `filterStudentsByName`, without a full page reload; the data still comes from `GET /api/data` and nothing is hardcoded in the front-end. When the result is empty, the page shows the message "No s'han trobat alumnes" instead of the grid rows. Clearing the field restores the full list.

3. **Tests:** `npm test` passes. `tests/lliuraments.test.mjs` covers `filterStudentsByName`: case-insensitive substring match; empty query returns all students; no match returns an empty array; the input array and its objects are not mutated.

## Tests

- `tests/lliuraments.test.mjs`: unit tests for `filterStudentsByName` (match, case-insensitivity, empty query, no match, no mutation), plus every test from T01–T06 still passing.
- `tests/api.test.mjs`: unchanged endpoint coverage, still green against the temporary data copy.