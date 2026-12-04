import type { Address } from '../types/shared_interface';
import type { JobType } from '../types/client_interface';
import { emojiMap } from '../types/client_interface';

// A plain day ("2026-11-21") as "21 Nov 2026", with no time (read at midday so time zones can't move the day)
export const formatDay = (day?: string | null) =>
  day ? new Date(`${day.slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

// "Today", "Tomorrow" or "Tue 9 Dec": a day near now, short (e.g. on app tiles)
export function formatShortDay(day: string, now = new Date()): string {
  const date = new Date(`${day.slice(0, 10)}T12:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const days = Math.round((date.getTime() - today.getTime()) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

export const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

export const formatAddress = (address?: Address) => {
    if (!address) return 'N/A';
    const parts = [
        address.street,
        address.city,
        address.region,
        address.postalCode,
        address.country
    ].filter(Boolean);
    return parts.join(', ') || 'No address provided';
};

export const formatTagText = (tagText: string) => {
    return tagText.split('-').map(word => 
        word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
};

export const formatIcon = (icon: string): string => {
  return emojiMap[icon as JobType] || '❓';
};

// ---------- Option lists ----------

export interface Option<T extends string> {
  value: T;
  label: string;
}

// The label for a value in an option list, e.g. labelFrom(VENDOR_TYPE_OPTIONS, 'dry-cleaner') → 'Dry cleaner'.
// Falls back to the value itself, or '' when there's no value.
export const labelFrom = <T extends string>(options: Option<T>[], value?: T | null): string =>
  options.find((option) => option.value === value)?.label ?? value ?? '';

// ---------- Text typed into forms ----------

// A simple check that typed text looks like an email address (something@something.something)
export const isValidEmail = (email: string) => /^\S+@\S+\.\S+$/.test(email.trim());

// ---------- Numbers typed into forms ----------

// Typed text → a number above 0 (one decimal place, "2,5" accepted), or null when empty or not valid
export function toPositiveNumber(value: string): number | null {
  if (value.trim() === '') return null;
  const number = Number(value.replace(',', '.'));
  return Number.isFinite(number) && number > 0 ? Math.round(number * 10) / 10 : null;
}

// Typed text → a whole number of 1 or more (minutes, days, rpm), or null when empty or not valid
export function toPositiveWholeNumber(value: string): number | null {
  const number = toPositiveNumber(value);
  return number === null ? null : Math.max(1, Math.round(number));
}

// Typed text → a whole number of 0 or more, or null when empty or not valid
export function toWholeNumber(value: string): number | null {
  if (value.trim() === '') return null;
  const number = Number(value.replace(',', '.'));
  return Number.isFinite(number) && number >= 0 ? Math.round(number) : null;
}

// A saved number → text for an input box ('' when not set)
export const numberToText = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value));

// Adds the value to the list, or takes it out if it's already there (for tick lists)
export const toggleIn = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value]);

// "1 load", "3 loads"
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
// "Good morning" / "Good afternoon" / "Good evening"
export function greeting(now = new Date()): string {
  const hour = now.getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}
