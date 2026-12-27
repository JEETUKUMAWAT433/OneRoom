function getDateTimeParts(value, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value)
  return Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]))
}

export function getDateTimeInputValues(value, timeZone) {
  const parts = getDateTimeParts(new Date(value), timeZone)
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  }
}

export function zonedDateTimeToUtc(date, time, timeZone) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  if (hour > 23 || minute > 59) return null

  const targetTime = Date.UTC(year, month - 1, day, hour, minute)
  const targetDate = new Date(targetTime)
  if (
    targetDate.getUTCFullYear() !== year ||
    targetDate.getUTCMonth() !== month - 1 ||
    targetDate.getUTCDate() !== day
  ) {
    return null
  }

  let candidate = new Date(targetTime)
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = getDateTimeParts(candidate, timeZone)
    const representedTime = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    )
    const adjustment = targetTime - representedTime
    if (adjustment === 0) return candidate
    candidate = new Date(candidate.getTime() + adjustment)
  }

  return null
}

