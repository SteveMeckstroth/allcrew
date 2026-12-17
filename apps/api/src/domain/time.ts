import { DomainError } from './errors.ts';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const NAIVE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/;

export function timestamp(date: string, time: string): string {
  if (!DATE.test(date)) {
    throw new DomainError('VALIDATION', 'Date must be YYYY-MM-DD');
  }
  if (!TIME.test(time)) {
    throw new DomainError('VALIDATION', 'Time must be HH:mm');
  }
  return `${date}T${time}:00`;
}

export function inclusiveDayRange(fromDate: string, toDate: string): { start: string; end: string } {
  if (!DATE.test(fromDate) || !DATE.test(toDate) || fromDate > toDate) {
    throw new DomainError('VALIDATION', 'The date range is not valid');
  }
  return { start: `${fromDate}T00:00:00`, end: `${toDate}T23:59:59` };
}

export function assertRange(startsAt: string, endsAt: string): void {
  if (!(startsAt < endsAt)) {
    throw new DomainError('VALIDATION', 'The end time must be after the start time');
  }
}

export function addMinutes(naive: string, minutes: number): string {
  return shiftNaive(naive, minutes * 60 * 1000);
}

export function addDays(naive: string, days: number): string {
  return shiftNaive(naive, days * 24 * 60 * 60 * 1000);
}

function shiftNaive(naive: string, deltaMs: number): string {
  const match = NAIVE.exec(naive);
  if (!match) {
    throw new DomainError('VALIDATION', 'Timestamp must be YYYY-MM-DDTHH:mm:ss');
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const utc = Date.UTC(year, month - 1, day, hour, minute, second);
  const next = new Date(utc + deltaMs);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}T${pad(next.getUTCHours())}:${pad(next.getUTCMinutes())}:${pad(next.getUTCSeconds())}`;
}

export function nowNaive(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

export function assertBirthDate(value: string): void {
  if (!DATE.test(value)) {
    throw new DomainError('VALIDATION', 'Birth date must be YYYY-MM-DD');
  }
}
