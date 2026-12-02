// Report defaults use the same UTC+8 civil clock as the chart inputs.
export function chinaReportClock(now = new Date()) {
  const [date, time] = new Date(now.getTime() + 8 * 3600000).toISOString().split("T");
  return { date, time: time.slice(0, 8) };
}
