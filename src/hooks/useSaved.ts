import { useCallback } from 'react';
import { useAccountId } from '@/hooks/useAuth';
import { callApi } from '@/lib/api';
import {
  addSaved, buildSaved, importSavedBackup, parseBackup, readSaved, writeSaved,
  type ImportOutcome, type NewSaved, type SavedProblem, type SaveOutcome,
} from '@/lib/saved-problems';
import { errorMessage } from '@/lib/utils';

/** Saved items live in the account when signed in, and in this browser otherwise. */
export function useSaved() {
  const inAccount = useAccountId() !== null;

  const list = useCallback(async (): Promise<SavedProblem[]> =>
    inAccount ? (await callApi<{ items: SavedProblem[] }>('saved-problems', undefined, 'GET')).items : readSaved(), [inAccount]);

  const save = async (input: NewSaved): Promise<SaveOutcome> => {
    if (!inAccount) return addSaved(input);
    const built = buildSaved(input);
    if (built.ok === false) return built;
    try {
      await callApi('saved-problems', { items: [built.saved] });
      return built;
    } catch (error) {
      return { ok: false, reason: errorMessage(error) };
    }
  };

  /** Returns why it failed, or null once the item is gone. */
  const remove = async (id: string): Promise<string | null> => {
    if (!inAccount) return writeSaved(readSaved().filter(p => p.id !== id)) ? null : 'Browser storage is full or blocked, so this change was not stored. Free some space or exit private browsing and try again.';
    try {
      await callApi(`saved-problems/${encodeURIComponent(id)}`, undefined, 'DELETE');
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  };

  const importBackup = async (text: string): Promise<ImportOutcome> => {
    if (!inAccount) return importSavedBackup(text);
    const backup = parseBackup(text);
    if (backup.ok === false) return backup;
    if (!backup.items.length) return { ok: true, added: 0, skipped: 0, invalid: backup.invalid };
    try {
      const { added, skipped } = await callApi<{ added: number; skipped: number }>('saved-problems', { items: backup.items });
      return { ok: true, added, skipped, invalid: backup.invalid };
    } catch (error) {
      return { ok: false, reason: errorMessage(error) };
    }
  };

  return { inAccount, list, save, remove, importBackup };
}
