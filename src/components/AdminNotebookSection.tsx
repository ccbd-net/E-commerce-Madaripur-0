import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  Search,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { t } from '../lib/i18n';
import { AdminNote, Language } from '../lib/types';

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface Props {
  lang: Language;
}

export const AdminNotebookSection: React.FC<Props> = ({ lang }) => {
  const [loadingLock, setLoadingLock] = useState(true);
  const [storedHash, setStoredHash] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  // Unlock / setup state
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [lockError, setLockError] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  // Notes state
  const [notes, setNotes] = useState<AdminNote[]>([]);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [content, setContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteMsg, setNoteMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Change password panel
  const [showChangePin, setShowChangePin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');

  useEffect(() => {
    let active = true;
    const loadSecret = async () => {
      try {
        const snap = await getDoc(doc(db, 'admin_secrets', 'notebook'));
        if (!active) return;
        const hash = snap.exists() ? (snap.data()?.pinHash as string | undefined) : undefined;
        setStoredHash(hash && hash.length > 0 ? hash : null);
      } catch (err) {
        if (!active) return;
        setLockError(
          err instanceof Error
            ? err.message
            : t(lang, 'নোটবুক লোড করা যায়নি।', 'Could not load notebook.')
        );
      } finally {
        if (active) setLoadingLock(false);
      }
    };
    loadSecret();
    return () => {
      active = false;
    };
  }, [lang]);

  useEffect(() => {
    if (!unlocked) {
      setNotes([]);
      return;
    }
    const q = query(collection(db, 'admin_notes'), orderBy('updatedAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setNotes(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AdminNote, 'id'>),
          }))
        );
      },
      (err) => {
        console.warn('admin_notes listener error:', err);
      }
    );
    return () => unsub();
  }, [unlocked]);

  const handleSetupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError('');
    if (pinInput.trim().length < 4) {
      setLockError(
        t(lang, 'কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড/পিন দিন।', 'Enter at least a 4-character password/PIN.')
      );
      return;
    }
    if (pinInput !== confirmPinInput) {
      setLockError(
        t(lang, 'দুটি পাসওয়ার্ড এক হয়নি।', 'Passwords do not match.')
      );
      return;
    }
    setSavingPin(true);
    try {
      const hash = await sha256Hex(pinInput.trim());
      await setDoc(doc(db, 'admin_secrets', 'notebook'), {
        pinHash: hash,
        updatedAt: serverTimestamp(),
      });
      setStoredHash(hash);
      setUnlocked(true);
      setPinInput('');
      setConfirmPinInput('');
    } catch (err) {
      setLockError(
        err instanceof Error
          ? err.message
          : t(lang, 'পাসওয়ার্ড সংরক্ষণ করা যায়নি।', 'Could not save password.')
      );
    } finally {
      setSavingPin(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError('');
    if (!storedHash) return;
    const hash = await sha256Hex(pinInput.trim());
    if (hash !== storedHash) {
      setLockError(
        t(lang, 'ভুল পাসওয়ার্ড/পিন। আবার চেষ্টা করুন।', 'Incorrect password/PIN. Please try again.')
      );
      return;
    }
    setUnlocked(true);
    setPinInput('');
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError('');
    if (newPin.trim().length < 4) {
      setLockError(
        t(lang, 'কমপক্ষে ৪ অক্ষরের নতুন পাসওয়ার্ড দিন।', 'New password must be at least 4 characters.')
      );
      return;
    }
    if (newPin !== newPinConfirm) {
      setLockError(t(lang, 'পাসওয়ার্ড দুটি মেলেনি।', 'Passwords do not match.'));
      return;
    }
    setSavingPin(true);
    try {
      const hash = await sha256Hex(newPin.trim());
      await setDoc(doc(db, 'admin_secrets', 'notebook'), {
        pinHash: hash,
        updatedAt: serverTimestamp(),
      });
      setStoredHash(hash);
      setShowChangePin(false);
      setNewPin('');
      setNewPinConfirm('');
      setNoteMsg(t(lang, 'পাসওয়ার্ড আপডেট হয়েছে।', 'Password updated.'));
    } catch (err) {
      setLockError(
        err instanceof Error ? err.message : t(lang, 'আপডেট ব্যর্থ।', 'Update failed.')
      );
    } finally {
      setSavingPin(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('');
    setContent('');
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSavingNote(true);
    setNoteMsg('');
    try {
      if (editingId) {
        await updateDoc(doc(db, 'admin_notes', editingId), {
          title: title.trim(),
          category: category.trim(),
          content: content.trim(),
          updatedAt: serverTimestamp(),
        });
        setNoteMsg(t(lang, 'নোট আপডেট হয়েছে।', 'Note updated.'));
      } else {
        await addDoc(collection(db, 'admin_notes'), {
          title: title.trim(),
          category: category.trim(),
          content: content.trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setNoteMsg(t(lang, 'নতুন নোট সংরক্ষিত হয়েছে।', 'New note saved.'));
      }
      resetForm();
    } catch (err) {
      setNoteMsg(
        err instanceof Error
          ? err.message
          : t(lang, 'নোট সেভ করা যায়নি।', 'Could not save note.')
      );
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'admin_notes', id));
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
    } catch (err) {
      setNoteMsg(
        err instanceof Error ? err.message : t(lang, 'মুছে ফেলা যায়নি।', 'Could not delete.')
      );
    }
  };

  const formatNoteDate = (val: unknown) => {
    if (!val) return '';
    try {
      const ts = val as { toDate?: () => Date };
      const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(val as string);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '';
    }
  };

  const filteredNotes = notes.filter((n) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${n.title} ${n.category || ''} ${n.content}`.toLowerCase().includes(q);
  });

  if (loadingLock) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        {t(lang, 'নোটবুক লোড হচ্ছে...', 'Loading notebook...')}
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-3">
          <span className="h-11 w-11 rounded-xl bg-[#0F172A] text-white flex items-center justify-center shrink-0">
            <Lock className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-base font-bold text-[#0F172A]">
              {storedHash
                ? t(lang, 'ডিজিটাল নোটবুক আনলক করুন', 'Unlock Digital Notebook')
                : t(lang, 'নোটবুকের পাসওয়ার্ড সেট করুন', 'Set Notebook Password')}
            </h3>
            <p className="text-xs text-slate-500">
              {storedHash
                ? t(
                    lang,
                    'আপনার গোপন হিসাব ও ডায়েরি দেখতে পাসওয়ার্ড দিন।',
                    'Enter your password to view your private notes and diary.'
                  )
                : t(
                    lang,
                    'প্রথমবার ব্যবহারের জন্য একটি পাসওয়ার্ড/পিন তৈরি করুন। এটি শুধুমাত্র অ্যাডমিন দেখতে পারবে।',
                    'Create a password/PIN for first-time setup. Strictly Admin-only.'
                  )}
            </p>
          </div>
        </div>

        <form onSubmit={storedHash ? handleUnlock : handleSetupPin} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {t(lang, 'পাসওয়ার্ড / পিন', 'Password / PIN')}
            </label>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••••"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              autoFocus
            />
          </div>

          {!storedHash && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t(lang, 'পাসওয়ার্ড নিশ্চিত করুন', 'Confirm Password')}
              </label>
              <input
                type="password"
                value={confirmPinInput}
                onChange={(e) => setConfirmPinInput(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          {lockError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {lockError}
            </div>
          )}

          <button
            type="submit"
            disabled={savingPin}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F85606] hover:bg-[#e04b04] text-white py-2.5 text-sm font-bold disabled:opacity-60"
          >
            <Unlock className="h-4 w-4" />
            {storedHash
              ? t(lang, 'আনলক করুন', 'Unlock')
              : savingPin
              ? t(lang, 'সেভ হচ্ছে...', 'Saving...')
              : t(lang, 'পাসওয়ার্ড সেট করে প্রবেশ করুন', 'Set Password & Open')}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-9 w-9 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">
              {t(lang, 'অ্যাডমিন ডিজিটাল নোটবুক / ডায়েরি', 'Admin Digital Notebook / Diary')}
            </h3>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {t(lang, `মোট নোট: ${notes.length}`, `Total notes: ${notes.length}`)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowChangePin((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {t(lang, 'পাসওয়ার্ড বদলান', 'Change Password')}
          </button>
          <button
            type="button"
            onClick={() => {
              setUnlocked(false);
              setPinInput('');
              resetForm();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] text-white px-3 py-1.5 text-xs font-bold"
          >
            <Lock className="h-3.5 w-3.5" />
            {t(lang, 'লক করুন', 'Lock')}
          </button>
        </div>
      </div>

      {/* Change Password Form */}
      {showChangePin && (
        <form
          onSubmit={handleChangePin}
          className="bg-amber-50 rounded-xl border border-amber-200 p-4 space-y-2.5"
        >
          <p className="text-xs font-bold text-amber-900">
            {t(lang, 'নতুন নোটবুক পাসওয়ার্ড সেট করুন', 'Set a new notebook password')}
          </p>
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder={t(lang, 'নতুন পাসওয়ার্ড', 'New password')}
              className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="password"
              value={newPinConfirm}
              onChange={(e) => setNewPinConfirm(e.target.value)}
              placeholder={t(lang, 'নিশ্চিত করুন', 'Confirm password')}
              className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          {lockError && <p className="text-xs text-red-700">{lockError}</p>}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={savingPin}
              className="rounded-lg bg-amber-600 text-white px-3.5 py-1.5 text-xs font-bold"
            >
              {t(lang, 'আপডেট করুন', 'Update')}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowChangePin(false);
                setLockError('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
            >
              {t(lang, 'বাতিল', 'Cancel')}
            </button>
          </div>
        </form>
      )}

      {/* Note Editor */}
      <form
        onSubmit={handleSaveNote}
        className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-[#0F172A]">
            {editingId
              ? t(lang, 'নোট এডিট করছেন', 'Editing Note')
              : t(lang, 'নতুন নোট / ডায়েরি লিখুন', 'Write New Note / Diary')}
          </p>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              {t(lang, 'বাতিল', 'Cancel')}
            </button>
          )}
        </div>
        <div className="grid sm:grid-cols-3 gap-2.5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t(lang, 'শিরোনাম *', 'Title *')}
            required
            className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder={t(lang, 'ক্যাটাগরি (ঐচ্ছিক)', 'Tag (optional)')}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
          required
          placeholder={t(lang, 'আপনার হিসাব, পরিকল্পনা বা ডায়েরি লিখুন...', 'Write your accounts, plans, or diary entry...')}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs leading-relaxed"
        />
        {noteMsg && (
          <p className="text-xs font-semibold text-emerald-700">{noteMsg}</p>
        )}
        <button
          type="submit"
          disabled={savingNote}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F85606] hover:bg-[#e04b04] text-white px-4 py-2 text-xs font-bold disabled:opacity-60"
        >
          <Plus className="h-3.5 w-3.5" />
          {savingNote
            ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...')
            : editingId
            ? t(lang, 'নোট আপডেট করুন', 'Update Note')
            : t(lang, 'নোট সংরক্ষণ করুন', 'Save Note')}
        </button>
      </form>

      {/* Search */}
      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t(lang, 'নোট খুঁজুন...', 'Search notes...')}
          className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs"
        />
      </div>

      {/* Notes List */}
      {filteredNotes.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
          {t(lang, 'এখনো কোনো নোট নেই।', 'No notes found yet.')}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {filteredNotes.map((n) => (
            <div
              key={n.id}
              className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col gap-2 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-[#0F172A] truncate">
                    {n.title}
                  </h4>
                  <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                    {n.category && (
                      <span className="rounded bg-indigo-50 text-indigo-700 px-1.5 py-0.5 font-semibold">
                        {n.category}
                      </span>
                    )}
                    <span>{formatNoteDate(n.updatedAt || n.createdAt)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(n.id);
                      setTitle(n.title);
                      setCategory(n.category || '');
                      setContent(n.content);
                      setNoteMsg('');
                    }}
                    className="h-7 w-7 rounded-lg hover:bg-slate-100 text-slate-600 flex items-center justify-center"
                    aria-label="Edit note"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(n.id)}
                    className="h-7 w-7 rounded-lg hover:bg-red-50 text-red-600 flex items-center justify-center"
                    aria-label="Delete note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed line-clamp-6">
                {n.content}
              </p>

              {confirmDeleteId === n.id && (
                <div className="mt-1 rounded-lg bg-red-50 border border-red-200 p-2 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-red-700">
                    {t(lang, 'মুছে ফেলবেন?', 'Delete this note?')}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(n.id)}
                      className="rounded bg-red-600 text-white px-2.5 py-1 font-bold"
                    >
                      {t(lang, 'হ্যাঁ', 'Yes')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 font-bold text-slate-700"
                    >
                      {t(lang, 'না', 'No')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
