import { useCallback, useEffect, useState } from 'react';
import { Calendar, Pencil, RefreshCw, User, WifiOff } from 'lucide-react';
import { getCurrentUid } from '../services/firebase';
import {
  fetchDailyLeaderboard,
  getTopScores,
  syncPendingDailyResults,
} from '../services/scores';
import { getUtcDateString } from '../utils/daily';
import {
  MAX_NAME_LEN,
  getStoredPlayerName,
  saveStoredPlayerName,
  validatePlayerName,
} from '../utils/playerName';
import Modal from './Modal';

function formatShortDate(isoOrDate) {
  if (!isoOrDate) return '—';
  return String(isoOrDate).slice(0, 10);
}

export default function HighScoresModal({
  isOpen,
  offline = false,
  onClose,
  onNameUpdated,
}) {
  const [activeTab, setActiveTab] = useState('daily'); // 'daily' | 'solo'
  const [dailySubTab, setDailySubTab] = useState('today'); // 'today' | 'history'
  const [scores, setScores] = useState({ daily: [], solo: [] });

  const [globalEntries, setGlobalEntries] = useState([]);
  const [loadingGlobal, setLoadingGlobal] = useState(false);
  const [globalOffline, setGlobalOffline] = useState(offline);

  const [playerName, setPlayerName] = useState(() => getStoredPlayerName());
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState(null);

  const loadGlobalLeaderboard = useCallback(async () => {
    setLoadingGlobal(true);
    const res = await fetchDailyLeaderboard(getUtcDateString());
    setGlobalEntries(res.entries);
    setGlobalOffline(res.offline);
    setLoadingGlobal(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setScores(getTopScores());
    setPlayerName(getStoredPlayerName());
    setEditingName(false);
    setNameError(null);
    void loadGlobalLeaderboard();
  }, [isOpen, loadGlobalLeaderboard]);

  const handleSaveName = async (e) => {
    e.preventDefault();
    const res = validatePlayerName(nameInput);
    if (!res.valid) {
      setNameError(res.error);
      return;
    }
    saveStoredPlayerName(res.clean);
    setPlayerName(res.clean);
    setEditingName(false);
    setNameError(null);
    onNameUpdated?.(res.clean);
    await syncPendingDailyResults();
    void loadGlobalLeaderboard();
  };

  const currentUid = getCurrentUid();
  const isOfflineMode = offline || globalOffline;

  const headerBadge = isOfflineMode ? (
    <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-2 py-0.5 text-[length:var(--text-xs)] font-medium text-[var(--muted)]">
      <WifiOff className="h-3 w-3" strokeWidth={1.5} />
      <span>Offline</span>
    </span>
  ) : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="high-scores-title"
      title="High Scores"
      headerBadge={headerBadge}
      closeLabel="Close High Scores"
      maxWidthClass="max-w-md"
    >
      {/* Editable player name */}
      <div className="rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5">
        {editingName ? (
          <form onSubmit={handleSaveName} className="flex flex-col gap-2">
            <div className="flex gap-2">
              <input
                type="text"
                data-autofocus="true"
                maxLength={MAX_NAME_LEN + 8}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setNameError(null);
                }}
                placeholder="Your nickname"
                className="min-h-[44px] flex-1 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[length:var(--text-xs)] text-[var(--ink)]"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-[4px] border border-[var(--ink)] bg-[var(--accent)] px-4 py-1.5 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                Save
              </button>
            </div>
            {nameError && (
              <p role="alert" className="text-[length:var(--text-xs)] text-[var(--danger)]">
                {nameError}
              </p>
            )}
          </form>
        ) : (
          <div className="flex items-center justify-between gap-2 text-[length:var(--text-xs)]">
            <span className="text-[var(--muted)]">
              Player:{' '}
              <strong className="font-semibold text-[var(--ink)]">
                {playerName || 'Not set'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setNameInput(playerName);
                setEditingName(true);
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-[length:var(--text-xs)] text-[var(--ink)] transition-colors duration-150 hover:border-[var(--ink)] cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{playerName ? 'Edit' : 'Set name'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Main tabs: Daily and Solo */}
      <div
        role="tablist"
        aria-label="Score categories"
        className="mt-3 grid grid-cols-2 gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'daily'}
          onClick={() => setActiveTab('daily')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[4px] border py-2 text-[length:var(--text-xs)] font-bold transition-colors duration-150 cursor-pointer ${
            activeTab === 'daily'
              ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]'
              : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Daily</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'solo'}
          onClick={() => setActiveTab('solo')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-[4px] border py-2 text-[length:var(--text-xs)] font-bold transition-colors duration-150 cursor-pointer ${
            activeTab === 'solo'
              ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]'
              : 'border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <User className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Solo</span>
        </button>
      </div>

      {/* Daily sub-tabs */}
      {activeTab === 'daily' && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setDailySubTab('today')}
              className={`min-h-[44px] rounded-[4px] border px-3 py-1 text-[length:var(--text-xs)] font-bold transition-colors duration-150 cursor-pointer ${
                dailySubTab === 'today'
                  ? 'border-[var(--ink)] bg-[var(--bg)] text-[var(--ink)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setDailySubTab('history')}
              className={`min-h-[44px] rounded-[4px] border px-3 py-1 text-[length:var(--text-xs)] font-bold transition-colors duration-150 cursor-pointer ${
                dailySubTab === 'history'
                  ? 'border-[var(--ink)] bg-[var(--bg)] text-[var(--ink)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              My history
            </button>
          </div>

          {dailySubTab === 'today' && (
            <button
              type="button"
              disabled={loadingGlobal}
              onClick={loadGlobalLeaderboard}
              aria-label="Refresh Today leaderboard"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-1 text-[length:var(--text-xs)] text-[var(--ink)] transition-colors duration-150 hover:border-[var(--ink)] disabled:opacity-45 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingGlobal ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
              <span>Refresh</span>
            </button>
          )}
        </div>
      )}

      {/* Score rows */}
      <div className="mt-3 flex-1 overflow-y-auto">
        {activeTab === 'daily' && dailySubTab === 'today' ? (
          loadingGlobal ? (
            <div className="rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-4 py-8 text-center text-[length:var(--text-xs)] text-[var(--muted)]">
              Loading Today&apos;s leaderboard...
            </div>
          ) : isOfflineMode ? (
            <div className="rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-4 py-8 text-center text-[length:var(--text-xs)] text-[var(--muted)]">
              Offline — switch to My history to view saved local runs.
            </div>
          ) : globalEntries.length === 0 ? (
            <div className="rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-4 py-8 text-center text-[length:var(--text-xs)] text-[var(--muted)]">
              No global Daily scores submitted for today yet.
            </div>
          ) : (
            <ul className="space-y-2">
              {globalEntries.map((entry, idx) => {
                const isOwn = currentUid && entry.uid === currentUid;
                return (
                  <li
                    key={entry.uid}
                    className={`flex items-center justify-between rounded-[4px] border px-3 py-2.5 text-[length:var(--text-xs)] ${
                      isOwn
                        ? 'border-[var(--ink)] bg-[var(--bg)]'
                        : 'border-[var(--line)] bg-[var(--surface)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 font-bold text-[var(--muted)] tabular-nums">
                        #{idx + 1}
                      </span>
                      <span className="font-bold text-[var(--ink)]">
                        {entry.name}
                        {isOwn && (
                          <span className="ml-1.5 font-normal text-[var(--muted)]">
                            (you)
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 tabular-nums">
                      <span className="font-bold text-[var(--ink)]">
                        {entry.totalScore.toFixed(1)}
                        <span className="font-normal text-[var(--muted)]"> / 50</span>
                      </span>
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] border border-[var(--line)] bg-[var(--bg)] font-bold text-[var(--ink)]">
                        {entry.grade}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        ) : (activeTab === 'daily' ? scores.daily : scores.solo).length === 0 ? (
          <div className="rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-4 py-8 text-center text-[length:var(--text-xs)] text-[var(--muted)]">
            {activeTab === 'daily'
              ? 'No completed Daily runs recorded yet.'
              : 'No finished Solo runs recorded yet.'}
          </div>
        ) : (
          <ul className="space-y-2">
            {(activeTab === 'daily' ? scores.daily : scores.solo).map((entry, idx) => (
              <li
                key={entry.id ?? entry.date}
                className="flex items-center justify-between rounded-[4px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[length:var(--text-xs)]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-5 font-bold text-[var(--muted)] tabular-nums">
                    #{idx + 1}
                  </span>
                  <div className="flex flex-col">
                    {activeTab === 'daily' ? (
                      <>
                        <span className="font-bold text-[var(--ink)]">
                          Daily #{entry.dailyNumber}
                        </span>
                        <span className="text-[var(--muted)] tabular-nums">
                          {entry.date}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-bold text-[var(--ink)] capitalize">
                          {entry.difficulty}
                        </span>
                        <span className="text-[var(--muted)] tabular-nums">
                          {formatShortDate(entry.date)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 tabular-nums">
                  <span className="font-bold text-[var(--ink)]">
                    {entry.totalScore.toFixed(1)}
                    <span className="font-normal text-[var(--muted)]"> / 50</span>
                  </span>
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] border border-[var(--line)] bg-[var(--surface)] font-bold text-[var(--ink)]">
                    {entry.grade}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-4 border-t border-[var(--line)] pt-3 text-[length:var(--text-xs)] text-[var(--muted)]">
        {activeTab === 'daily' && dailySubTab === 'today'
          ? isOfflineMode
            ? 'Offline — showing device history in My history.'
            : 'Global Daily top 50 scores for current scoring version.'
          : 'Saved locally on this device.'}
      </p>
    </Modal>
  );
}
