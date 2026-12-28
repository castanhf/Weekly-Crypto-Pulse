/**
 * Stored weekly titles read "Weekly Crypto Pulse: <headline>". Pages that already
 * show a "Weekly" label use the headline alone.
 */
export const getReportHeadline = (storedTitle: string): string => {
  const colonIndex = storedTitle.indexOf(':');
  return colonIndex >= 0 ? storedTitle.slice(colonIndex + 1).trim() : storedTitle;
};
