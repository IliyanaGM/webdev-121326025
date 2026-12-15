export function filterEvents(events, mode) {
  if (mode === 'mine') {
    return events.filter(e => e.mySignUpId !== null && e.mySignUpId !== undefined);
  }
  if (mode === 'mine-clubs') {
    return events.filter(e => e.isMember === true);
  }
  return [...events];
}
