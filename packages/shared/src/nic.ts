// Sri Lankan NIC numbers. Both formats carry the birth date: the year, then the day of the year
// (plus 500 for women). Old: 9 digits and V or X. New: 12 digits.
// The day count always includes 29 February, so 1 March is day 61 in every year.
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const pad = (n: number) => String(n).padStart(2, '0')

export const normaliseNic = (nic: string): string => nic.replace(/[\s-]/g, '').toUpperCase()

/** The birth date in a NIC number as YYYY-MM-DD, or null when it is not a valid number. */
export function birthDateFromNic(nic: string): string | null {
  const n = normaliseNic(nic)
  const old = /^(\d{2})(\d{3})\d{4}[VX]$/.exec(n)
  const m = old || /^(\d{4})(\d{3})\d{5}$/.exec(n)
  if (!m) return null
  const year = Number(m[1]) + (old ? 1900 : 0)
  let day = Number(m[2])
  if (day > 500) day -= 500
  if (year < 1900 || day < 1 || day > 366) return null
  let month = 0
  while (day > MONTH_DAYS[month]!) day -= MONTH_DAYS[month++]!
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  if (month === 1 && day === 29 && !leap) return null
  return `${year}-${pad(month + 1)}-${pad(day)}`
}
