"use client";

import { ReactNode, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Globe,
  Lock,
  MapPin,
  Palmtree,
  PartyPopper,
  PenLine,
  Pencil,
  X
} from "lucide-react";
import Image from "next/image";
import { ShareMemory } from "@/components/journal/ShareMemory";
import { isWorkJournal, leaveReasons, type DayType, type Journal } from "@/lib/journals";
import { getPoyaName } from "@/lib/poya";
import { cn, formatLongDate, monthKey, parseLocalDate, toDateInputValue } from "@/lib/utils";
import type { DiaryEntry } from "@/types/diary";

interface DiaryTimelineProps {
  journal: string;
  tabs: Journal[];
  onJournalChange: (journal: string) => void;
  canShare: boolean;
  // Only for the owner, on the personal diary.
  visibility: { personalPublic: boolean; onToggle: () => void } | null;
  onMarkDayOff: (date: string, dayType: "leave" | "holiday", reason?: string) => void;
  entries: DiaryEntry[];
  totalEntries: number;
  onOpen: (entry: DiaryEntry) => void;
  onEdit: (entry: DiaryEntry) => void;
  onWrite: (date: string) => void;
  lead: ReactNode;
  aside: ReactNode;
}

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const dayTypeLabels: Record<DayType, string> = {
  onsite: "Onsite",
  remote: "Work from home",
  leave: "Leave",
  holiday: "Office holiday"
};

export function DiaryTimeline({
  journal,
  tabs,
  onJournalChange,
  canShare,
  visibility,
  onMarkDayOff,
  entries,
  totalEntries,
  onOpen,
  onEdit,
  onWrite,
  lead,
  aside
}: DiaryTimelineProps) {
  const today = toDateInputValue();
  const [viewMonth, setViewMonth] = useState(() => monthKey(entries[0]?.date ?? today));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [choosingLeave, setChoosingLeave] = useState(false);
  const isWork = isWorkJournal(journal);
  const storyRef = useRef<HTMLElement>(null);

  const entriesByDate = useMemo(
    () => new Map(entries.map((entry) => [entry.date, entry])),
    [entries]
  );
  const { leadingBlanks, days } = useMemo(() => buildMonth(viewMonth), [viewMonth]);
  const selectedEntry = selectedDate ? entriesByDate.get(selectedDate) ?? null : null;
  const emptySelectedDate = selectedDate && !selectedEntry ? selectedDate : null;
  const monthEntries = days.flatMap((day) => entriesByDate.get(day) ?? []);
  const monthCount = monthEntries.length;
  const monthPoyas = days.flatMap((day) => {
    const name = getPoyaName(day);
    return name ? [{ day, name }] : [];
  });
  const dayTypeCounts = (Object.keys(dayTypeLabels) as DayType[]).map((type) => ({
    type,
    count: monthEntries.filter((entry) => entry.dayType === type).length
  }));

  function selectDate(date: string) {
    setChoosingLeave(false);

    if (date === selectedDate) {
      setSelectedDate(null);
      return;
    }

    setSelectedDate(date);

    if (window.matchMedia("(max-width: 820px)").matches) {
      window.setTimeout(() => {
        storyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    }
  }

  return (
    <section className="calendar-stage" aria-label="Diary calendar">
      {/* The landing text steps aside when a day opens, so the calendar slides left. */}
      <AnimatePresence initial={false} mode="popLayout">
        {selectedDate ? null : (
          <motion.div
            key="lead"
            className="calendar-lead"
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -32 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
            {lead}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        layout="position"
        className="memory-calendar"
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        {tabs.length > 1 ? (
          <div className="journal-tabs" role="tablist" aria-label="Diaries">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={tab.id === journal}
                className={cn("journal-tab", tab.id === journal && "active")}
                onClick={() => {
                  setSelectedDate(null);
                  setChoosingLeave(false);
                  onJournalChange(tab.id);
                }}
              >
                {tab.id === journal ? (
                  <motion.span
                    layoutId="journal-tab-highlight"
                    className="journal-tab-highlight"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                ) : null}
                <span className="journal-tab-label">{tab.name}</span>
              </button>
            ))}
          </div>
        ) : null}

        <div className="calendar-head">
          <button
            className="icon-button"
            type="button"
            aria-label="Previous month"
            onClick={() => setViewMonth(shiftMonth(viewMonth, -1))}
          >
            <ChevronLeft size={17} />
          </button>
          <h3 aria-live="polite">{formatMonth(viewMonth)}</h3>
          <button
            className="icon-button"
            type="button"
            aria-label="Next month"
            onClick={() => setViewMonth(shiftMonth(viewMonth, 1))}
          >
            <ChevronRight size={17} />
          </button>
        </div>

        <div className="calendar-weekdays" aria-hidden="true">
          {weekdays.map((weekday) => (
            <span key={weekday}>{weekday}</span>
          ))}
        </div>

        <div className="calendar-grid">
          {Array.from({ length: leadingBlanks }, (_, index) => (
            <span key={`blank-${index}`} />
          ))}
          {days.map((day) => {
            const entry = entriesByDate.get(day);
            const canWrite = !entry && day <= today;
            const poya = getPoyaName(day);

            return (
              <button
                key={day}
                type="button"
                className={cn(
                  "calendar-day",
                  entry && "has-memory",
                  entry?.dayType && `day-${entry.dayType}`,
                  canWrite && "can-write",
                  day === today && "today",
                  day === selectedDate && "selected",
                  poya && "poya"
                )}
                disabled={!entry && !canWrite}
                aria-pressed={entry || canWrite ? day === selectedDate : undefined}
                aria-label={[
                  formatLongDate(day),
                  poya,
                  entry?.dayType ? dayTypeLabels[entry.dayType] : null,
                  entry?.title
                ]
                  .filter(Boolean)
                  .join(", ")}
                title={[poya, entry?.title].filter(Boolean).join(" · ") || undefined}
                onClick={() => selectDate(day)}
              >
                {Number(day.slice(8))}
              </button>
            );
          })}
        </div>

        {isWork || monthPoyas.length ? (
          <ul className="calendar-legend" aria-label="Day colours this month">
            {isWork
              ? dayTypeCounts.map(({ type, count }) => (
                  <li key={type} className={`day-${type}`}>
                    <span className="calendar-legend-dot" aria-hidden="true" />
                    {dayTypeLabels[type]}
                    <strong>{count}</strong>
                  </li>
                ))
              : null}
            {monthPoyas.map(({ day, name }) => (
              <li key={day} className="poya-legend">
                <span className="calendar-legend-dot" aria-hidden="true" />
                {name.replace(" Full Moon Poya Day", " Poya")}
                <strong>{Number(day.slice(8))}</strong>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="calendar-foot">
          <span>
            {entries.length < totalEntries
              ? `Search: ${entries.length} of ${totalEntries} memories match`
              : monthCount === 0
                ? "No memories this month"
                : `${monthCount} ${monthCount === 1 ? "memory" : "memories"} this month`}
          </span>
          {monthCount === 0 && entries.length ? (
            <button type="button" onClick={() => setViewMonth(monthKey(entries[0].date))}>
              Latest memory
            </button>
          ) : null}
        </div>

        {visibility ? (
          <button
            type="button"
            className={cn("visibility-toggle", visibility.personalPublic && "public")}
            aria-pressed={visibility.personalPublic}
            onClick={visibility.onToggle}
          >
            {visibility.personalPublic ? <Globe size={15} /> : <Lock size={15} />}
            {visibility.personalPublic
              ? "Public: anyone can read this diary"
              : "Private: only you can see this diary"}
          </button>
        ) : null}
      </motion.div>

      <AnimatePresence mode="popLayout">
        {selectedEntry ? (
          <motion.article
            key={selectedEntry.id}
            ref={storyRef}
            className="calendar-story"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            <button
              className="reader-close"
              type="button"
              aria-label="Close memory"
              onClick={() => setSelectedDate(null)}
            >
              <X size={20} />
            </button>

            <time dateTime={selectedEntry.date}>{formatLongDate(selectedEntry.date)}</time>
            {getPoyaName(selectedEntry.date) ? (
              <p className="poya-note">{getPoyaName(selectedEntry.date)}</p>
            ) : null}
            <h3>{selectedEntry.title}</h3>
            {isWork ? (
              <div className="entry-meta">
                {selectedEntry.dayType ? (
                  <span className={`day-badge day-${selectedEntry.dayType}`}>
                    {dayTypeLabels[selectedEntry.dayType]}
                    {selectedEntry.leaveReason ? ` · ${selectedEntry.leaveReason}` : ""}
                  </span>
                ) : null}
                {isWork && selectedEntry.location ? (
                  <span>
                    <MapPin size={14} />
                    {selectedEntry.location}
                  </span>
                ) : null}
              </div>
            ) : null}

            {selectedEntry.images[0] ? (
              <div className="reader-cover">
                <Image
                  src={selectedEntry.images[0].dataUrl}
                  alt={selectedEntry.images[0].alt}
                  fill
                  sizes="(min-width: 820px) 560px, 100vw"
                  unoptimized
                />
              </div>
            ) : null}

            {selectedEntry.images.length > 1 ? (
              <div className="calendar-story-photos">
                {selectedEntry.images.slice(1).map((image) => (
                  <button
                    key={image.id}
                    type="button"
                    aria-label="Open full page to see this photo"
                    onClick={() => onOpen(selectedEntry)}
                  >
                    <Image src={image.dataUrl} alt={image.alt} fill sizes="90px" unoptimized />
                  </button>
                ))}
              </div>
            ) : null}

            <div className="calendar-story-text">
              {selectedEntry.content.split(/\n{2,}/).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>

            <div className="calendar-story-actions">
              <button
                className="primary-button small"
                type="button"
                onClick={() => onOpen(selectedEntry)}
              >
                <BookOpen size={16} />
                Open full page
              </button>
              {canShare ? (
                <ShareMemory entry={selectedEntry} buttonClassName="quiet-button" />
              ) : null}
              <button
                className="quiet-button"
                type="button"
                onClick={() => onEdit(selectedEntry)}
              >
                <Pencil size={16} />
                Edit
              </button>
            </div>
          </motion.article>
        ) : emptySelectedDate ? (
          <motion.article
            key={`empty-${emptySelectedDate}`}
            ref={storyRef}
            className="calendar-story calendar-story-empty"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            <button
              className="reader-close"
              type="button"
              aria-label="Close"
              onClick={() => setSelectedDate(null)}
            >
              <X size={20} />
            </button>

            <time dateTime={emptySelectedDate}>{formatLongDate(emptySelectedDate)}</time>
            {getPoyaName(emptySelectedDate) ? (
              <p className="poya-note">{getPoyaName(emptySelectedDate)}</p>
            ) : null}
            <h3>No memory for this day yet.</h3>
            <p>
              {isWork
                ? "Write about it, or mark it as leave or an office holiday."
                : "Write it now and it will appear here on the calendar."}
            </p>
            <div className="calendar-story-actions">
              <button
                className="primary-button small"
                type="button"
                onClick={() => onWrite(emptySelectedDate)}
              >
                <PenLine size={16} />
                Write this day
              </button>
              {isWork ? (
                <button
                  className="quiet-button"
                  type="button"
                  aria-expanded={choosingLeave}
                  onClick={() => setChoosingLeave((value) => !value)}
                >
                  <Palmtree size={16} />
                  Mark as leave
                </button>
              ) : null}
              {isWork ? (
                <button
                  className="quiet-button"
                  type="button"
                  onClick={() => onMarkDayOff(emptySelectedDate, "holiday")}
                >
                  <PartyPopper size={16} />
                  Office holiday
                </button>
              ) : null}
            </div>
            {choosingLeave ? (
              <div className="leave-reasons">
                <span>Why were you away?</span>
                <div className="tag-options">
                  {leaveReasons.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      className="tag-chip"
                      onClick={() => onMarkDayOff(emptySelectedDate, "leave", reason)}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </motion.article>
        ) : null}
      </AnimatePresence>

      {/* Sits to the right of the calendar until a day opens there. */}
      <AnimatePresence initial={false} mode="popLayout">
        {selectedDate || !aside ? null : (
          <motion.div
            key="aside"
            className="calendar-aside"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 32 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
            {aside}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function buildMonth(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const firstWeekday = new Date(year, monthNumber - 1, 1).getDay();
  const dayCount = new Date(year, monthNumber, 0).getDate();

  return {
    leadingBlanks: (firstWeekday + 6) % 7,
    days: Array.from(
      { length: dayCount },
      (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`
    )
  };
}

function shiftMonth(month: string, delta: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  return toDateInputValue(new Date(year, monthNumber - 1 + delta, 1)).slice(0, 7);
}

function formatMonth(month: string) {
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(
    parseLocalDate(`${month}-01`)
  );
}
