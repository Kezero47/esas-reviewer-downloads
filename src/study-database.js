// Store independently changed fields in one transaction with a per-account
// revision. The revision check and writes share the same IndexedDB lock.
const collections = new Set(['quizLibrary','restoredExamLibrary']);
function indexRows(rows) {
  const indexed = new Map();
  const occurrences = new Map();
  for (const row of rows || []) {
    const id = row?.id ?? null;
    const index = occurrences.get(id) || 0;
    occurrences.set(id,index+1);
    indexed.set(JSON.stringify([id,index]),row);
  }
  return indexed;
}

export function createStudyDatabase(factory) {
  let opening;
  function open() {
    opening ||= new Promise((resolve, reject) => {
      const request = factory.open('esas-study', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('records');
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          opening = undefined;
        };
        resolve(database);
      };
      request.onerror = () => reject(request.error);
    }).catch(error => {
      opening = undefined;
      throw error;
    });
    return opening;
  }

  async function read(uid) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('records', 'readonly');
      const revision = transaction.objectStore('records').get([uid]);
      const data = {};
      const entries = new Map();
      const range = IDBKeyRange.bound([uid, ''], [uid, []], false, true);
      const cursor = transaction.objectStore('records').openCursor(range);
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        const [,name,id] = row.key;
        if (id === undefined) data[name] = row.value;
        else {
          if (!entries.has(name)) entries.set(name,new Map());
          entries.get(name).set(id,row.value);
        }
        row.continue();
      };
      transaction.oncomplete = () => {
        try {
          for (const name of collections) {
            if (data[name]) data[name] = data[name].map(id => {
              const row = entries.get(name)?.get(id);
              if (row === undefined) throw Error('Study collection entry is missing');
              return row;
            });
          }
          resolve({revision: revision.result, data});
        } catch (error) {
          reject(error);
        }
      };
      transaction.onabort = () => reject(transaction.error);
    });
  }

  async function write(uid, expected, fields, previous) {
    const database = await open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('records', 'readwrite');
      const records = transaction.objectStore('records');
      const revision = records.get([uid]);
      const next = (expected || 0) + 1;
      let conflict = false;
      let error;
      revision.onsuccess = () => {
        if (revision.result !== expected) {
          conflict = true;
          transaction.abort();
          return;
        }
        try {
          for (const [name, value] of Object.entries(fields)) {
            if (!collections.has(name)) {
              if (value === undefined) records.delete([uid,name]);
              else records.put(value,[uid,name]);
              continue;
            }
            const old = indexRows(previous?.[name]);
            const rows = indexRows(value);
            for (const id of old.keys()) if (!rows.has(id)) records.delete([uid,name,id]);
            for (const [id,row] of rows) if (row !== old.get(id)) records.put(row,[uid,name,id]);
            if (value === undefined) records.delete([uid,name]);
            else records.put([...rows.keys()],[uid,name]);
          }
          records.put(next, [uid]);
        } catch (failure) {
          error = failure;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(next);
      transaction.onabort = () => reject(conflict ? new Error('StudyConflict') : error || transaction.error);
    });
  }

  return {read, write};
}
