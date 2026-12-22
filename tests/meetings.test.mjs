// Unit tests for lib/meetings.ts. Run with `npm test` (Node's built-in runner; Node strips TS types).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validateOfferSlots,
  groupMeetingsForTeam,
  pickHighlightMeeting,
  isOverdue,
  buildIcs,
  rpcErrorMessage,
} from "../lib/meetings.ts";

const NOW = new Date("2027-01-10T10:00:00Z");
const m = (o) => ({
  id: "m",
  status: "requested",
  urgent: false,
  respond_by: null,
  created_at: "2027-01-09T10:00:00Z",
  confirmed_start: null,
  ...o,
});

test("validateOfferSlots: accepts 1-3 future slots, sorted", () => {
  const r = validateOfferSlots(
    [
      { startIso: "2027-01-12T09:00:00Z", durationMinutes: 30 },
      { startIso: "2027-01-11T09:00:00Z", durationMinutes: 45 },
    ],
    NOW,
  );
  assert.equal(r.ok, true);
  assert.deepEqual(
    r.slots.map((s) => s.startIso),
    ["2027-01-11T09:00:00.000Z", "2027-01-12T09:00:00.000Z"],
  );
});

test("validateOfferSlots: rejects past, duplicate, empty, >3, bad duration", () => {
  assert.equal(validateOfferSlots([], NOW).ok, false);
  assert.equal(
    validateOfferSlots([{ startIso: "2027-01-09T09:00:00Z", durationMinutes: 30 }], NOW).ok,
    false,
  );
  const same = { startIso: "2027-01-11T09:00:00Z", durationMinutes: 30 };
  assert.equal(validateOfferSlots([same, same], NOW).ok, false);
  assert.equal(
    validateOfferSlots(
      [1, 2, 3, 4].map((d) => ({ startIso: `2027-01-1${d}T09:00:00Z`, durationMinutes: 30 })),
      NOW,
    ).ok,
    false,
  );
  assert.equal(
    validateOfferSlots([{ startIso: "2027-01-11T09:00:00Z", durationMinutes: 20 }], NOW).ok,
    false,
  );
  assert.equal(validateOfferSlots([{ startIso: "not a date", durationMinutes: 30 }], NOW).ok, false);
});

test("isOverdue: only urgent requested meetings past respond_by", () => {
  assert.equal(isOverdue(m({ urgent: true, respond_by: "2027-01-10T09:00:00Z" }), NOW), true);
  assert.equal(isOverdue(m({ urgent: true, respond_by: "2027-01-10T11:00:00Z" }), NOW), false);
  assert.equal(
    isOverdue(m({ urgent: true, status: "times_offered", respond_by: "2027-01-10T09:00:00Z" }), NOW),
    false,
  );
  assert.equal(isOverdue(m({}), NOW), false);
});

test("groupMeetingsForTeam: columns, urgent first, upcoming soonest first", () => {
  const g = groupMeetingsForTeam(
    [
      m({ id: "a" }),
      m({ id: "b", urgent: true, respond_by: "2027-01-11T00:00:00Z" }),
      m({ id: "c", status: "times_offered" }),
      m({ id: "d", status: "confirmed", confirmed_start: "2027-01-12T09:00:00Z" }),
      m({ id: "e", status: "confirmed", confirmed_start: "2027-01-09T09:00:00Z" }),
      m({ id: "f", status: "done" }),
      m({ id: "g", status: "cancelled" }),
    ],
    NOW,
  );
  assert.deepEqual(g.needsTimes.map((x) => x.id), ["b", "a"]);
  assert.deepEqual(g.waitingForClient.map((x) => x.id), ["c"]);
  assert.deepEqual(g.upcoming.map((x) => x.id), ["e", "d"]);
  assert.deepEqual(g.past.map((x) => x.id).sort(), ["f", "g"]);
});

test("pickHighlightMeeting: confirmed future > times_offered > requested", () => {
  const list = [
    m({ id: "r" }),
    m({ id: "t", status: "times_offered" }),
    m({ id: "c", status: "confirmed", confirmed_start: "2027-01-12T09:00:00Z" }),
  ];
  assert.equal(pickHighlightMeeting(list, NOW)?.id, "c");
  assert.equal(pickHighlightMeeting(list.slice(0, 2), NOW)?.id, "t");
  assert.equal(pickHighlightMeeting([m({ id: "x", status: "done" })], NOW), null);
});

test("buildIcs: valid VEVENT with escaped text and CRLF", () => {
  const ics = buildIcs({
    uid: "abc",
    title: "Talk; about, login\nflow",
    description: "Line",
    startIso: "2027-01-12T09:00:00Z",
    durationMinutes: 45,
    location: "https://meet.example/x",
    now: NOW,
  });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20270112T090000Z\r\n/);
  assert.match(ics, /DTEND:20270112T094500Z\r\n/);
  assert.match(ics, /SUMMARY:Talk\\; about\\, login\\nflow\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
});

test("rpcErrorMessage: maps known database errors to plain words", () => {
  assert.match(rpcErrorMessage("Those times changed"), /times changed/i);
  assert.match(rpcErrorMessage("Meeting already confirmed"), /already confirmed/i);
  assert.match(rpcErrorMessage("That time has already passed"), /passed/i);
  assert.match(rpcErrorMessage("weird"), /try again/i);
});
