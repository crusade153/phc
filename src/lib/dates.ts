export function getKstDateParts(date = new Date()) {
  const kst = new Date(date.getTime() + 9 * 3600_000);
  return {
    date: kst.toISOString().slice(0, 10),
    time: `${String(kst.getUTCHours()).padStart(2, "0")}:${String(kst.getUTCMinutes()).padStart(2, "0")}`,
  };
}

export function isValidDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}
