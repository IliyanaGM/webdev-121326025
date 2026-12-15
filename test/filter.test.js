import test from 'node:test';
import assert from 'node:assert';
import { filterEvents } from '../public/js/filter.js';

test("AC-43: filterEvents mode 'all' returns the same events in the same order", () => {
  const events = [
    { id: 1, mySignUpId: null },
    { id: 2, mySignUpId: 10 }
  ];
  const result = filterEvents(events, 'all');
  assert.deepStrictEqual(result, events);
});

test("AC-43: filterEvents mode 'mine' returns only events whose mySignUpId is not null, order kept", () => {
  const events = [
    { id: 1, mySignUpId: null },
    { id: 2, mySignUpId: 10 },
    { id: 3, mySignUpId: null },
    { id: 4, mySignUpId: 20 }
  ];
  const result = filterEvents(events, 'mine');
  assert.deepStrictEqual(result, [
    { id: 2, mySignUpId: 10 },
    { id: 4, mySignUpId: 20 }
  ]);
});

test("AC-43: filterEvents mode 'mine' with no sign-ups returns []", () => {
  const events = [
    { id: 1, mySignUpId: null },
    { id: 2, mySignUpId: null }
  ];
  const result = filterEvents(events, 'mine');
  assert.deepStrictEqual(result, []);
});

test("AC-43: filterEvents unknown mode behaves like 'all'", () => {
  const events = [
    { id: 1, mySignUpId: null },
    { id: 2, mySignUpId: 10 }
  ];
  const result = filterEvents(events, 'unknown');
  assert.deepStrictEqual(result, events);
});

test("AC-43: filterEvents input array is not changed", () => {
  const events = [
    { id: 1, mySignUpId: null },
    { id: 2, mySignUpId: 10 }
  ];
  const copy = [...events];
  filterEvents(events, 'mine');
  assert.deepStrictEqual(events, copy);
});

test("AC-43: filterEvents mode 'mine-clubs' returns only events with isMember === true, order kept", () => {
  const events = [
    { id: 1, isMember: false },
    { id: 2, isMember: true },
    { id: 3, isMember: false },
    { id: 4, isMember: true }
  ];
  const result = filterEvents(events, 'mine-clubs');
  assert.deepStrictEqual(result, [
    { id: 2, isMember: true },
    { id: 4, isMember: true }
  ]);
});

test("AC-43: filterEvents mode 'mine-clubs' with no member events returns []", () => {
  const events = [
    { id: 1, isMember: false },
    { id: 2, isMember: false }
  ];
  const result = filterEvents(events, 'mine-clubs');
  assert.deepStrictEqual(result, []);
});
