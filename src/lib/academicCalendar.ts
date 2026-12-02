import { useEffect, useSyncExternalStore } from "react";
import { fetchAcademicCalendar, type AcademicTerm } from "../services/api";
import {
  applyAcademicTerms,
  bundledAcademicTerms,
  formatLocalDate,
  getAcademicTerms,
  getCachedCalendarFetchedAt,
  getTermCompletionDate,
  inferCalendarTermKey,
  isAcademicTerm,
  mergeTerms,
  subscribeAcademicTerms,
} from "./academicCalendarData";

export {
  bundledAcademicTerms,
  formatLocalDate,
  getAcademicTerms,
  getTermCompletionDate,
  inferCalendarTermKey,
  mergeTerms,
};

const cacheLifetime = 24 * 60 * 60 * 1000;
const retryDelay = 5 * 60 * 1000;

let nextFetch = getCachedCalendarFetchedAt() + cacheLifetime;

async function refreshCalendar() {
  if (Date.now() < nextFetch) return;
  nextFetch = Date.now() + retryDelay;
  let incoming: AcademicTerm[];
  try {
    incoming = await fetchAcademicCalendar();
  } catch {
    return;
  }
  if (incoming.length === 0 || !incoming.every(isAcademicTerm)) return;

  nextFetch = Date.now() + cacheLifetime;
  applyAcademicTerms(incoming);
}

export function useAcademicCalendar(): readonly AcademicTerm[] {
  useEffect(() => {
    const refresh = () => { void refreshCalendar(); };
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  return useSyncExternalStore(subscribeAcademicTerms, getAcademicTerms, () => bundledAcademicTerms);
}
