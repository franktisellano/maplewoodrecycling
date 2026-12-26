import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
    SCHEDULE_YEAR,
    generateScheduleData,
    addDays,
    formatTimeForCSV,
    formatDateCSV,
    formatDateDisplay,
} from '../utils/recycling';
import { generateICS } from '../utils/ics';
import { useTownZone } from '../utils/useZone';
import { TOWNS, TOWN_ORDER, getSiteBrand } from '../utils/towns';
import { capture } from '../utils/analytics';
import PageHead from '../components/PageHead';

function Reminders() {
    const { town, zone, hasSavedLocation, townSource, setZone } = useTownZone();
    const locationKey = `${town}:${zone}`;
    // Active town tab override (can be switched without writing a cookie; auto-syncs on PlaceSwitcher change).
    const [townOverride, setTownOverride] = useState(null);
    const selectedTown = townOverride?.key === locationKey ? townOverride.town : town;
    const [reminderTiming, setReminderTiming] = useState('night');
    const [time, setTime] = useState('20:00');
    const [showNextSteps, setShowNextSteps] = useState(false); // 'google', 'apple', or false
    const [showPreviewModal, setShowPreviewModal] = useState(false);
    const previewTriggerRef = useRef(null);
    const modalRef = useRef(null);
    const modalCloseBtnRef = useRef(null);

    const townConfig = TOWNS[selectedTown] || TOWNS.maplewood;
    const isZoneSelected = hasSavedLocation && townConfig.zones.includes(zone);
    const isValidTime = /^\d{2}:\d{2}$/.test(time);
    const canExport = isZoneSelected && isValidTime;
    const activeZone = isZoneSelected ? zone : null;
    const zoneMeta = activeZone ? townConfig.zoneMeta[activeZone] : null;

    const getZoneLabels = () =>
        zoneMeta
            ? { night: zoneMeta.night, morning: zoneMeta.morning }
            : { night: 'Evening before pickup', morning: 'Morning of pickup' };

    const handleTimingChange = (newTiming) => {
        setReminderTiming(newTiming);
        setTime(newTiming === 'night' ? '20:00' : '07:00');
    };

    const calculateScheduleWithReminders = () => {
        if (!activeZone) return [];
        const basicWeeks = generateScheduleData(activeZone);

        return basicWeeks.map((week) => {
            const reminderDate = reminderTiming === 'night'
                ? addDays(week.pickupDate, -1)
                : week.pickupDate;

            let holidayWarning = null;
            if (week.isDelayed && reminderTiming === 'night') {
                const originalScheduledDate = addDays(week.pickupDate, -1);
                holidayWarning = {
                    date: addDays(originalScheduledDate, -1),
                    subject: `Reminder: Recycling Delay (${week.delayReason})`,
                };
            }

            return {
                ...week,
                reminderDate,
                reminderTimeStr: time,
                holidayWarning,
            };
        });
    };

    const downloadGoogleCSV = () => {
        if (!canExport || !activeZone || !zoneMeta) return;
        const weeks = calculateScheduleWithReminders();
        let csvContent = 'Subject,Start Date,Start Time,End Time,Private\n';

        weeks.forEach((week) => {
            const csvStartTime = formatTimeForCSV(week.reminderTimeStr);
            const [h, m] = week.reminderTimeStr.split(':').map(Number);
            const endH = (h + 1) % 24;
            const csvEndTime = formatTimeForCSV(`${endH}:${String(m).padStart(2, '0')}`);

            if (week.holidayWarning) {
                csvContent += `${week.holidayWarning.subject},${formatDateCSV(week.holidayWarning.date)},${csvStartTime},${csvEndTime},False\n`;
            }

            const subject = `Recycling (${week.type})`;
            csvContent += `${subject},${formatDateCSV(week.reminderDate)},${csvStartTime},${csvEndTime},False\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        const fileTown = selectedTown === 'south-orange' ? 'south_orange' : 'maplewood';
        link.setAttribute('download', `${fileTown}_recycling_${zoneMeta.fileSlug}_${SCHEDULE_YEAR}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setShowNextSteps('google');
        capture('calendar added', {
            kind: 'google',
            reminder: reminderTiming,
            town: selectedTown,
            zone: activeZone,
            year: SCHEDULE_YEAR,
            town_source: townSource,
            has_saved_zone: true,
        });
    };

    const downloadAppleICS = () => {
        if (!canExport || !activeZone || !zoneMeta) return;
        const weeks = calculateScheduleWithReminders();
        const events = [];

        weeks.forEach((week) => {
            const [h, m] = week.reminderTimeStr.split(':').map(Number);

            const start = new Date(week.reminderDate);
            start.setHours(h, m, 0);

            const end = new Date(start);
            end.setHours(h + 1);

            if (week.holidayWarning) {
                const warnStart = new Date(week.holidayWarning.date);
                warnStart.setHours(h, m, 0);
                const warnEnd = new Date(warnStart);
                warnEnd.setHours(h + 1);

                events.push({
                    start: warnStart,
                    end: warnEnd,
                    summary: week.holidayWarning.subject,
                });
            }

            events.push({
                start,
                end,
                summary: `Recycling (${week.type})`,
                description: `Pickup for ${week.type}.`,
            });
        });

        const icsContent = generateICS(events, {
            calName: `${townConfig.name} Recycling`,
            domain: getSiteBrand().domain,
        });
        const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        const fileTown = selectedTown === 'south-orange' ? 'south_orange' : 'maplewood';
        link.setAttribute('download', `${fileTown}_recycling_${zoneMeta.fileSlug}_${SCHEDULE_YEAR}.ics`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setShowNextSteps('apple');
        capture('calendar added', {
            kind: 'apple',
            reminder: reminderTiming,
            town: selectedTown,
            zone: activeZone,
            year: SCHEDULE_YEAR,
            town_source: townSource,
            has_saved_zone: true,
        });
    };

    const toggleModal = () => {
        if (!canExport && !showPreviewModal) return;
        const nextOpen = !showPreviewModal;
        setShowPreviewModal(nextOpen);
        if (!nextOpen) {
            previewTriggerRef.current?.focus();
        }
        if (nextOpen) {
            capture('reminders previewed', {
                town: selectedTown,
                zone: activeZone,
                reminder: reminderTiming,
                year: SCHEDULE_YEAR,
                town_source: townSource,
                has_saved_zone: true,
            });
        }
    };

    // Close preview modal on Escape, trap Tab focus, restore focus on close, and lock scroll.
    useEffect(() => {
        if (!showPreviewModal) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                setShowPreviewModal(false);
                previewTriggerRef.current?.focus();
                return;
            }
            if (e.key === 'Tab' && modalRef.current) {
                const focusables = modalRef.current.querySelectorAll(
                    'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
                );
                if (!focusables.length) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKeyDown);
        modalCloseBtnRef.current?.focus();
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [showPreviewModal]);

    const renderModal = () => {
        if (!showPreviewModal) return null;
        const weeks = calculateScheduleWithReminders();

        return (
            <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && toggleModal()}>
                <div ref={modalRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="preview-title">
                    <div className="modal-header">
                        <h2 className="modal-title" id="preview-title">Your {SCHEDULE_YEAR} reminders</h2>
                        <button ref={modalCloseBtnRef} type="button" className="close-btn" onClick={toggleModal} aria-label="Close">
                            &times;
                        </button>
                    </div>
                    <div className="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Pickup</th>
                                    <th>Type</th>
                                    <th>Reminder</th>
                                </tr>
                            </thead>
                            <tbody>
                                {weeks.map((week, idx) => {
                                    const dStr = week.reminderDate.toLocaleDateString('en-US', {
                                        month: 'short',
                                        day: 'numeric',
                                    });
                                    const tStr = formatTimeForCSV(week.reminderTimeStr);

                                    return (
                                        <tr key={idx}>
                                            <td>
                                                {formatDateDisplay(week.pickupDate)}
                                                {week.isDelayed && (
                                                    <span className="delay-tag">Delayed · {week.delayReason}</span>
                                                )}
                                            </td>
                                            <td className={`type-${week.type.toLowerCase()}`}>{week.type}</td>
                                            <td className="reminder-text">
                                                {dStr} at <span className="reminder-time">{tStr}</span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        );
    };

    const previewCount = activeZone ? generateScheduleData(activeZone).length : 52;
    const isTwoZones = townConfig.zones.length === 2;

    return (
        <>
            <PageHead title="Calendar reminders">
                <p className="sub-lede">
                    Download the full {SCHEDULE_YEAR} recycling schedule into Google or Apple Calendar.
                </p>
            </PageHead>

            <div className="page rem-page">
                {!showNextSteps ? (
                    <div id="scheduler-form">
                        <fieldset className="rem-block zone-picker">
                            <legend className="visually-hidden">Choose your town and pickup zone</legend>
                            <div className="rem-block-head">
                                <div className="inline-town-tabs" role="group" aria-label="Choose town">
                                    {TOWN_ORDER.map((id, idx) => (
                                        <React.Fragment key={id}>
                                            {idx > 0 && (
                                                <span className="inline-town-sep" aria-hidden="true">/</span>
                                            )}
                                            <button
                                                type="button"
                                                className={`inline-town-tab${selectedTown === id ? ' active' : ''}`}
                                                aria-pressed={selectedTown === id}
                                                onClick={() => setTownOverride({ key: locationKey, town: id })}
                                            >
                                                {TOWNS[id].name}
                                            </button>
                                        </React.Fragment>
                                    ))}
                                </div>
                                <Link className="rem-find-link" to="/find-zone?returnTo=/reminders">
                                    <span className="long-label">Look up address</span>
                                    <span className="short-label">Find zone</span>{' '}
                                    <span aria-hidden="true">→</span>
                                </Link>
                            </div>

                            {!isZoneSelected && (
                                <p className="rem-pick-prompt">
                                    Pick your {townConfig.name} pickup zone to enable downloads:
                                </p>
                            )}

                            <div className={`choices${isTwoZones ? ' two' : ''}`}>
                                {townConfig.zones.map((day) => (
                                    <label key={day} className="choice">
                                        <input
                                            type="radio"
                                            name="zone"
                                            value={day}
                                            checked={activeZone === day}
                                            onChange={() => setZone(day)}
                                        />
                                        <span className="choice-body">
                                            <span className="choice-title">{townConfig.zoneMeta[day].name}</span>
                                            <span className="choice-sub">{townConfig.zoneMeta[day].sub}</span>
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>

                        <fieldset className="rem-block rem-timing-block">
                            <legend className="rem-block-label">When should we remind you?</legend>
                            <div className="timing-grid">
                                <label className="choice">
                                    <input
                                        type="radio"
                                        name="reminder-timing"
                                        value="night"
                                        checked={reminderTiming === 'night'}
                                        onChange={() => handleTimingChange('night')}
                                    />
                                    <span className="choice-body">
                                        <span className="choice-title">Night before</span>
                                        <span className="choice-sub">{getZoneLabels().night}</span>
                                    </span>
                                </label>
                                <label className="choice">
                                    <input
                                        type="radio"
                                        name="reminder-timing"
                                        value="morning"
                                        checked={reminderTiming === 'morning'}
                                        onChange={() => handleTimingChange('morning')}
                                    />
                                    <span className="choice-body">
                                        <span className="choice-title">Morning of</span>
                                        <span className="choice-sub">{getZoneLabels().morning}</span>
                                    </span>
                                </label>
                                <div className="time-field-box">
                                    <label className="time-field-label" htmlFor="reminder-time">
                                        Reminder time
                                    </label>
                                    <input
                                        type="time"
                                        id="reminder-time"
                                        value={time}
                                        onChange={(e) => setTime(e.target.value)}
                                    />
                                </div>
                            </div>
                        </fieldset>

                        <div className="download-buttons">
                            <button
                                type="button"
                                className="btn-primary"
                                onClick={downloadGoogleCSV}
                                disabled={!canExport}
                            >
                                <span className="btn-sub">Download for</span> Google Calendar
                            </button>
                            <button
                                type="button"
                                className="btn-primary"
                                onClick={downloadAppleICS}
                                disabled={!canExport}
                            >
                                <span className="btn-sub">Download for</span> Apple Calendar
                            </button>
                        </div>

                        <p className="rem-cal-note">
                            Google Calendar CSV imports on a desktop browser; Apple Calendar (.ics) works
                            directly on iPhone or Mac.
                        </p>

                        <button
                            ref={previewTriggerRef}
                            type="button"
                            className="link-button rem-preview-btn"
                            onClick={toggleModal}
                            disabled={!canExport}
                        >
                            Preview all {previewCount} reminders first
                        </button>
                    </div>
                ) : (
                    <div id="next-steps">
                        <div className="notice success" role="status">
                            <p className="notice-title">Your download has started.</p>
                            <p>Now bring it into your calendar.</p>
                        </div>

                        {showNextSteps === 'google' ? (
                            <>
                                <h2 className="section-title">Import into Google Calendar</h2>
                                <ol className="steps-list">
                                    <li>Open <strong>Google Calendar</strong> on a desktop computer.</li>
                                    <li>Click the <strong>gear icon</strong> at the top right, then select <strong>Settings</strong>.</li>
                                    <li>In the left sidebar, click <strong>Import &amp; export</strong>.</li>
                                    <li>Click &ldquo;Select file from your computer&rdquo; and choose the <strong>.csv file</strong> you just downloaded.</li>
                                    <li><strong>Important:</strong> select the calendar you want to add these events to (e.g., your main calendar).</li>
                                    <li>Click <strong>Import</strong>.</li>
                                </ol>
                            </>
                        ) : (
                            <>
                                <h2 className="section-title">Import into Apple Calendar</h2>
                                <ol className="steps-list">
                                    <li>Find the downloaded <strong>.ics file</strong>.</li>
                                    <li><strong>Double-click</strong> or tap the file to open it.</li>
                                    <li>When prompted, confirm that you want to add the events to your calendar.</li>
                                    <li>Choose which calendar to add them to (e.g., &ldquo;Home&rdquo; or &ldquo;Work&rdquo;) if asked.</li>
                                </ol>
                            </>
                        )}

                        <button type="button" className="btn-secondary" onClick={() => setShowNextSteps(false)}>
                            Start over
                        </button>
                    </div>
                )}
            </div>

            {renderModal()}
        </>
    );
}

export default Reminders;
