export function filterEvents(events, mode) {
  if (mode === 'mine') {
    return events.filter(e => e.mySignUpId !== null && e.mySignUpId !== undefined);
  }
  return [...events];
}
