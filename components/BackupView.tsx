import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { backupFileName, exportBackup, importBackup, lastExportAt } from '@/lib/backup';
import { downloadText } from './hooks';

export default function BackupView() {
  const [message, setMessage] = useState('');
  const lastExport = useLiveQuery(() => lastExportAt(db), []);

  const doExport = async () => {
    const backup = await exportBackup(db);
    downloadText(backupFileName(), JSON.stringify(backup, null, 2), 'application/json');
    setMessage(`Exported ${backup.cards.length} cards and ${backup.lists.length} lists.`);
  };

  const doImport = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      const result = await importBackup(db, data);
      setMessage(
        `Import done. ${result.cardsAdded} new cards, ${result.cardsMerged} cards merged, ` +
          `${result.listsAdded} new lists, ${result.listsMerged} lists merged.`,
      );
    } catch (error) {
      setMessage(
        error instanceof SyntaxError
          ? 'The file is not a valid JSON file.'
          : `Import failed: ${error instanceof Error ? error.message : error}`,
      );
    }
  };

  return (
    <div className="backup-view">
      <p>
        Your cards are stored only on this computer. If you uninstall the extension, Chrome deletes them. Export a
        backup file often and keep it in a safe place, for example a cloud drive.
      </p>
      <p className="muted small">
        Last export: {lastExport ? new Date(lastExport).toLocaleString() : 'never'}
      </p>
      <button type="button" className="primary" onClick={() => void doExport()}>
        Export backup (JSON)
      </button>

      <h3>Import a backup</h3>
      <p className="muted small">
        Import adds the cards and lists from the file. It does not delete anything. A card that you already have is
        merged with the card in the file.
      </p>
      <input
        type="file"
        accept="application/json,.json"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void doImport(file);
          event.target.value = '';
        }}
      />
      {message && <p className="status">{message}</p>}
    </div>
  );
}
