import {createStudyDatabase} from './study-database.js';

// Original localStorage keys stay intact for recovery and older installations.
export const STUDY_KEYS = new Set(['session','lastResult','quizLibrary','quizHistory',
  'topicStats','rankProgress','rankSessions','quizCycles','notes','bookmarks',
  'lessonBookmarks','customSourceFolders','profileDetails','noteDraft','ocrDraft','restoredExamLibrary','restoredExamFolders']);
const copy = value => JSON.parse(JSON.stringify(value));
const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
const validSession = value => object(value) && Array.isArray(value.ids) && value.ids.length>0
  && value.ids.every(id=>typeof id==='string') && object(value.answers)
  && Number.isInteger(value.index) && value.index>=0 && value.index<value.ids.length;
export function validStudyData(data) {
  if (!object(data)) return false;
  for (const key of ['notes','bookmarks','lessonBookmarks','customSourceFolders','quizHistory','quizLibrary','restoredExamLibrary','restoredExamFolders']) {
    if (Object.hasOwn(data,key) && !Array.isArray(data[key])) return false;
  }
  for (const key of ['topicStats','rankProgress','rankSessions','quizCycles','profileDetails']) {
    if (Object.hasOwn(data,key) && !object(data[key])) return false;
  }
  if (data.session && !validSession(data.session)) return false;
  if (data.quizLibrary?.some(entry=>!object(entry)||!entry.id||!validSession(entry.session)||(entry.status==='Completed'&&!object(entry.result)))) return false;
  return true;
}
export function createStudyStore(storage, factory, onStatus = () => {}) {
  let uid = null;
  const accounts = new Map();
  const database = factory && createStudyDatabase(factory);
  const key = id => `esas.study.v1.${id}`;
  const current = () => accounts.get(uid);
  function legacyAccount(id) {
    const raw = storage.getItem(key(id)) ?? null;
    const record = raw ? JSON.parse(raw) : {version:1,data:{}};
    if (record.version !== 1 || !validStudyData(record.data)) throw Error('Invalid study record');
    return {data:record.data,lastRaw:raw};
  }
  function prepare(id) {
    if (!database || !id || accounts.has(id)) return;
    return database.read(id).then(({revision,data}) => {
      if (accounts.has(id)) return;
      if (revision === undefined) {
        const legacy = legacyAccount(id);
        data = legacy.data;
        for (const [key,name] of [[`esas.examLibrary.${id}`,'restoredExamLibrary'],[`esas.examFolders.${id}`,'restoredExamFolders']]) {
          const raw = storage.getItem(key);
          if (raw != null && !Object.hasOwn(data,name)) data[name] = JSON.parse(raw);
        }
      }
      if (!validStudyData(data)) throw Error('Invalid study record');
      accounts.set(id,{data,revision,savedData:revision===undefined?null:data,pending:{},dirty:false});
    }).catch(() => {
      if (!accounts.has(id)) accounts.set(id,{data:{},unreadable:true});
    });
  }
  function select(id) {
    uid = id || null;
    if (!uid || accounts.has(uid)) return;
    if (database) return prepare(uid);
    try {
      accounts.set(uid,{...legacyAccount(uid),dirty:false});
    } catch {
      accounts.set(uid,{data:{},dirty:false,unreadable:true});
    }
  }
  function flushDatabase(account, id) {
    if (account.saving) return account.saving;
    if (account.conflict) return false;
    if (!account.dirty) return true;
    account.saving = (async () => {
      try {
        while (Object.keys(account.pending).length) {
          const pending = account.pending;
          account.pending = {};
          const fields = account.revision === undefined ? account.data : pending;
          try {
            account.revision = await database.write(id,account.revision,fields,account.savedData);
            account.savedData = {...account.savedData,...fields};
          } catch (error) {
            account.pending = {...pending,...account.pending};
            account.conflict = error?.message === 'StudyConflict';
            return false;
          }
        }
        account.dirty = false;
        return true;
      } finally {
        account.saving = null;
        if (id === uid) onStatus(account.dirty);
      }
    })();
    return account.saving;
  }
  function flush() {
    const account = current();
    if (!account || account.unreadable) return false;
    if (database) return flushDatabase(account,uid);
    try {
      if ((storage.getItem(key(uid))??null) !== account.lastRaw) {
        account.conflict = true;account.dirty = true;return false;
      }
      const raw = JSON.stringify({version:1,data:account.data});
      storage.setItem(key(uid),raw);
      account.lastRaw = raw;
      account.dirty = false;
      return true;
    } catch { account.dirty = true; return false; }
  }
  function update(values, changedQuizId) {
    const account = current();
    if (!account || account.unreadable || account.restoring) return false;
    let changes;
    if (database && changedQuizId && values.quizLibrary) {
      const {quizLibrary,...rest} = values;
      const previous = new Map(account.data.quizLibrary?.map(row=>[row.id,row]));
      changes = {...copy(rest),quizLibrary:quizLibrary.map(row=>
        row.id===changedQuizId ? copy(row) : previous.get(row.id) || copy(row))};
    } else changes = copy(values);
    return applyChanges(account,changes);
  }
  function applyChanges(account, changes) {
    account.data = {...account.data,...changes};
    if (database) {
      account.pending = {...account.pending,...changes};
      account.dirty = true;
    }
    return flush();
  }
  function updateExamLibrary(rows, editId) {
    const account = current();
    if (!account || account.unreadable || account.restoring) return false;
    // Existing exam snapshots are immutable. Creating a set gives it a new ID.
    const previous = new Map(account.data.restoredExamLibrary?.map(row=>[row?.id,row]));
    const restoredExamLibrary = rows.map(row=>{
      const saved=row?.id && previous.get(row.id);
      if(!saved)return copy(row);
      if(!editId||editId!==saved.id)return saved;
      // Metadata edits keep the original questions, keys and stable document ID.
      return {...saved,options:{...saved.options,title:row.options.title},folderPath:copy(row.folderPath)};
    });
    return applyChanges(account,{restoredExamLibrary});
  }
  async function restoreDatabase(account,id,data) {
    account.restoring = true;
    try {
      const removed = Object.fromEntries(Object.keys(account.data).map(name => [name,undefined]));
      account.revision = await database.write(id,account.revision,{...removed,...data},account.savedData);
      account.savedData = data;
      account.data = data;
      return true;
    } catch (error) {
      account.conflict = error?.message === 'StudyConflict';
      return false;
    } finally {
      account.restoring = false;
    }
  }
  function canRecoverLegacy() {
    const account=current();
    return !!account && !account.unreadable && Object.entries(account.data).every(([name,value])=>
      ['profileDetails','restoredExamLibrary','restoredExamFolders'].includes(name) || value===null ||
      (Array.isArray(value)&&!value.length) || (object(value)&&!Object.keys(value).length));
  }
  return {
    select, prepare, update, updateExamLibrary, flush, canRecoverLegacy,
    persistent: !!database,
    restore(values) {
      const account=current();if(!account||account.unreadable||account.dirty||account.restoring||account.conflict)return false;
      const previous=account.data;
      const data={...copy(values),profileDetails:previous.profileDetails||{}};
      if(database)return restoreDatabase(account,uid,data);
      account.data=data;
      if(flush())return true;
      account.data=previous;account.dirty=false;return false;
    },
    get(name,fallback) { return copy(current() && Object.hasOwn(current().data,name) ? current().data[name] : fallback); },
    status() {
      const account = current();
      return {uid,dirty:!!account?.dirty,unreadable:!!account?.unreadable,conflict:!!account?.conflict,
        ...(database?{saving:!!(account?.saving||account?.restoring)}:{})};
    },
    export() { return JSON.stringify({version:1,uid,data:current()?.data || {},...(current()?.unreadable?{unreadableRecord:storage.getItem(key(uid))}:{})},null,2); },
    legacy() {
      const data = {};
      for (const name of STUDY_KEYS) {
        const raw = storage.getItem(`esas.${name}`);
        if (raw !== null && raw !== undefined) data[name] = JSON.parse(raw);
      }
      return data;
    },
    recoverLegacy() {
      // Recovery is offered only into an empty account, avoiding destructive merges.
      if (!canRecoverLegacy()) return false;
      const legacy = this.legacy();
      if (!validStudyData(legacy)) throw Error('Previous device history is malformed');
      if (current().data.profileDetails) legacy.profileDetails=current().data.profileDetails;
      for (const name of ['restoredExamLibrary','restoredExamFolders']) {
        if (Object.hasOwn(current().data,name)) legacy[name]=current().data[name];
      }
      return update(legacy);
    }
  };
}
