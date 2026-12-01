// Remembers which account the user had open, so a page refresh goes straight back to it.
// Keyed by user id: on a shared browser, one user's choice never applies to another.
const KEY_PREFIX = "banking.lastAccount.";

export function getLastAccount(userId: string): string | null {
  try {
    return localStorage.getItem(KEY_PREFIX + userId);
  } catch {
    return null;
  }
}

export function setLastAccount(userId: string, accountNumber: string): void {
  try {
    localStorage.setItem(KEY_PREFIX + userId, accountNumber);
  } catch {
    // storage unavailable (private mode): the app still works, it just won't remember
  }
}
