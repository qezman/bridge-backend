import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveStatus } from "../src/lib/status.ts";

const created = "2026-01-01T00:00:00.000Z";
const at = (seconds: number) => new Date(created).getTime() + seconds * 1000;

test("pending for the first 5 seconds", () => {
  assert.equal(deriveStatus(created, at(0)), "pending");
  assert.equal(deriveStatus(created, at(4.9)), "pending");
});

test("processing from 5 to 20 seconds", () => {
  assert.equal(deriveStatus(created, at(5)), "processing");
  assert.equal(deriveStatus(created, at(19.9)), "processing");
});

test("completed after 20 seconds", () => {
  assert.equal(deriveStatus(created, at(20)), "completed");
  assert.equal(deriveStatus(created, at(3600)), "completed");
});
