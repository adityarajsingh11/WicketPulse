const IST_TIME_ZONE = 'Asia/Kolkata';

const istDateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: IST_TIME_ZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric'
});

const istTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: IST_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: true
});

function parseValidDate(iso?: string | null): Date | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatMatchDateIST(iso?: string | null): string | null {
  const date = parseValidDate(iso);
  if (!date) return null;
  return istDateFormatter.format(date);
}

export function formatMatchTimeIST(iso?: string | null): string | null {
  const date = parseValidDate(iso);
  if (!date) return null;
  return `${istTimeFormatter.format(date).toUpperCase()} IST`;
}
