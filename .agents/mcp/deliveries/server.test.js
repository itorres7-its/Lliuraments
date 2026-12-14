import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidDate,
  getPendingPractices,
  validateAddDelivery,
  validateRemoveDelivery,
} from "./server.js";

// Sample data used by the tests. The tests never read or modify
// data/lliuraments.json.
function sampleData() {
  return {
    practices: [
      { id: 1, title: "Project 1: Version control basics", dueDate: "2026-10-15" },
      { id: 2, title: "Project 2: Data structures", dueDate: "2026-11-10" },
    ],
    students: [
      { id: 1, name: "Ada Lovelace", group: "2A" },
      { id: 2, name: "Alan Turing", group: "2A" },
      { id: 3, name: "Linus Torvalds", group: "2B" },
    ],
    deliveries: [{ studentId: 1, practiceId: 1, date: "2026-10-12" }],
  };
}

test("isValidDate accepts real calendar dates in YYYY-MM-DD format", () => {
  assert.equal(isValidDate("2026-12-14"), true);
  assert.equal(isValidDate("2024-02-29"), true, "leap year");
  assert.equal(isValidDate("2026-01-01"), true);
  assert.equal(isValidDate("2026-12-31"), true);
});

test("isValidDate rejects malformed or impossible dates", () => {
  assert.equal(isValidDate("2026-02-30"), false, "February 30 does not exist");
  assert.equal(isValidDate("2026-13-01"), false, "month 13 does not exist");
  assert.equal(isValidDate("2026-00-10"), false, "month 0 does not exist");
  assert.equal(isValidDate("2026-12-00"), false, "day 0 does not exist");
  assert.equal(isValidDate("2026-12-7"), false, "missing zero padding");
  assert.equal(isValidDate("14-12-2026"), false, "wrong order");
  assert.equal(isValidDate("2026-12-14T00:00:00Z"), false, "extra time part");
  assert.equal(isValidDate(""), false);
  assert.equal(isValidDate(null), false);
  assert.equal(isValidDate(20261214), false);
});

test("getPendingPractices lists undelivered practices for every student", () => {
  const result = getPendingPractices(sampleData());
  assert.equal(result.length, 3);
  assert.deepEqual(result[0], {
    studentId: 1,
    name: "Ada Lovelace",
    group: "2A",
    pending: [{ id: 2, title: "Project 2: Data structures", dueDate: "2026-11-10" }],
  });
  assert.deepEqual(
    result[1].pending.map((p) => p.id),
    [1, 2],
    "Alan Turing has delivered nothing"
  );
  assert.deepEqual(
    result[2].pending.map((p) => p.id),
    [1, 2],
    "Linus Torvalds has delivered nothing"
  );
});

test("getPendingPractices filters students by group", () => {
  const result = getPendingPractices(sampleData(), "2B");
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "Linus Torvalds");
});

test("getPendingPractices returns an empty list for an unknown group", () => {
  assert.deepEqual(getPendingPractices(sampleData(), "3A"), []);
});

test("validateAddDelivery accepts a valid request", () => {
  assert.equal(
    validateAddDelivery(sampleData(), {
      studentId: 2,
      practiceId: 1,
      date: "2026-10-18",
    }),
    null
  );
});

test("validateAddDelivery rejects an unknown student", () => {
  const error = validateAddDelivery(sampleData(), {
    studentId: 99,
    practiceId: 1,
    date: "2026-10-18",
  });
  assert.match(error, /Student 99 does not exist/);
});

test("validateAddDelivery rejects an unknown practice", () => {
  const error = validateAddDelivery(sampleData(), {
    studentId: 1,
    practiceId: 99,
    date: "2026-10-18",
  });
  assert.match(error, /Practice 99 does not exist/);
});

test("validateAddDelivery rejects an invalid date", () => {
  const error = validateAddDelivery(sampleData(), {
    studentId: 2,
    practiceId: 1,
    date: "2026-02-30",
  });
  assert.match(error, /YYYY-MM-DD/);
});

test("validateAddDelivery rejects a delivery that already exists", () => {
  const error = validateAddDelivery(sampleData(), {
    studentId: 1,
    practiceId: 1,
    date: "2026-10-13",
  });
  assert.match(error, /already delivered/);
  assert.match(error, /Ada Lovelace/);
});

test("validateRemoveDelivery accepts an existing delivery", () => {
  assert.equal(
    validateRemoveDelivery(sampleData(), { studentId: 1, practiceId: 1 }),
    null
  );
});

test("validateRemoveDelivery rejects a delivery that does not exist", () => {
  const error = validateRemoveDelivery(sampleData(), {
    studentId: 2,
    practiceId: 1,
  });
  assert.match(error, /does not exist/);
  assert.match(error, /student 2/);
  assert.match(error, /practice 1/);
});