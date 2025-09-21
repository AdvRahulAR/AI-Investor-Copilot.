
import { AnalysisRecord } from '../types';
import { STORAGE_KEY, MAX_HISTORY_RECORDS } from '../constants';

export const storageService = {
  getAll: (): AnalysisRecord[] => {
    try {
      const recordsJSON = localStorage.getItem(STORAGE_KEY);
      if (!recordsJSON) return [];
      const records: AnalysisRecord[] = JSON.parse(recordsJSON);
      return records.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (error) {
      console.error('Failed to get records from localStorage', error);
      return [];
    }
  },

  get: (id: string): AnalysisRecord | undefined => {
    const records = storageService.getAll();
    return records.find(record => record.id === id);
  },

  save: (record: AnalysisRecord): { pruned: boolean } => {
    try {
      let records = storageService.getAll();
      const existingIndex = records.findIndex(r => r.id === record.id);

      if (existingIndex > -1) {
        records[existingIndex] = record;
      } else {
        records.unshift(record);
      }
      
      let pruned = false;
      if (records.length > MAX_HISTORY_RECORDS) {
        records = records.slice(0, MAX_HISTORY_RECORDS);
        pruned = true;
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      return { pruned };
    } catch (error) {
      console.error('Failed to save record to localStorage', error);
      alert('Could not save analysis. Local storage might be full.');
      return { pruned: false };
    }
  },

  remove: (id: string): void => {
    try {
      let records = storageService.getAll();
      records = records.filter(record => record.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (error) {
      console.error('Failed to remove record from localStorage', error);
    }
  },

  export: (ids?: string[]): string => {
    let recordsToExport = storageService.getAll();
    if (ids && ids.length > 0) {
      recordsToExport = recordsToExport.filter(r => ids.includes(r.id));
    }
    return JSON.stringify(recordsToExport, null, 2);
  },

  import: (jsonString: string): { imported: number; skipped: number } => {
    try {
      const newRecords: AnalysisRecord[] = JSON.parse(jsonString);
      if (!Array.isArray(newRecords)) {
          throw new Error("Imported data is not an array.");
      }
      
      let existingRecords = storageService.getAll();
      const existingIds = new Set(existingRecords.map(r => r.id));
      let imported = 0;
      let skipped = 0;

      newRecords.forEach(newRecord => {
        if (newRecord.id && !existingIds.has(newRecord.id)) {
          existingRecords.push(newRecord);
          imported++;
        } else {
          skipped++;
        }
      });
      
      existingRecords.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      if (existingRecords.length > MAX_HISTORY_RECORDS) {
        existingRecords = existingRecords.slice(0, MAX_HISTORY_RECORDS);
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(existingRecords));
      return { imported, skipped };
    } catch (error) {
      console.error('Failed to import records', error);
      alert('Import failed. The file may be corrupt or not in the correct format.');
      return { imported: 0, skipped: 0 };
    }
  },
};
