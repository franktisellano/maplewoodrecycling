import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    SCHEDULE_YEAR,
    generateCombinedScheduleData,
    formatDateDisplay,
    getPickupBannerInfo,
    addDays,
    TYPE_DETAILS,
} from '../utils/recycling';
import Painting from '../components/Painting';
import PlaceSwitcher from '../components/PlaceSwitcher';
import FirstRunSetup from '../components/FirstRunSetup';
import { useTownZone } from '../utils/useZone';
import { capture } from '../utils/analytics';

const UPCOMING_COUNT = 4;

function TypeLabel({ type, wash = false }) {
    return (
        <span className={`type${wash ? ' type-wash' : ''} type-${type.toLowerCase()}`}>
            <span className="type-name">{type}</span>
            <span className="type-detail">{TYPE_DETAILS[type]}</span>
        </span>
    );
}

function Schedule() {
    const { town, zone, hasSavedLocation, townSource } = useTownZone();
    const [showAll, setShowAll] = useState(false);

    if (!hasSavedLocation) {
        return <FirstRunSetup />;
    }

    const schedule = generateCombinedScheduleData(zone);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Index of the first pickup today or later
    const upcomingIndex = schedule.findIndex((week) => {
        const d = new Date(week.pickupDate);
        d.setHours(0, 0, 0, 0);
        return d >= today;
    });
    const next = upcomingIndex === -1 ? null : schedule[upcomingIndex];
    const nextYear = next?.pickupDate.getFullYear();
    const later = upcomingIndex === -1 ? [] : schedule.slice(upcomingIndex + 1);
    const displayedWeeks = showAll ? later : later.slice(0, UPCOMING_COUNT);

    const formatLongDate = (date) =>
        date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

    // When to put the bin out, in words
    const putOutText = (pickupDate) => {
        const days = Math.round((new Date(pickupDate).setHours(0, 0, 0, 0) - today) / 86400000);
        if (days === 0) return 'Pickup is today — put it out now.';
        if (days === 1) return 'Put it out tonight.';
        const evening = addDays(pickupDate, -1).toLocaleDateString('en-US', { weekday: 'long' });
        return `Put it out ${evening} evening.`;
    };

    const bannerInfo = getPickupBannerInfo(zone);
    const guideHash = next?.type === 'Fibers' ? '#fibers' : '#commingled';

    const handleToggleAll = () => {
        const nextShowAll = !showAll;
        setShowAll(nextShowAll);
        if (nextShowAll) {
            capture('schedule expanded', {
                town,
                zone,
                year: SCHEDULE_YEAR,
                town_source: townSource,
                has_saved_zone: true,
            });
        }
    };

    return (
        <div className="page-head schedule-head">
            <Painting name="sky" className="hero-sky" />

            <h1 className="visually-hidden">Your schedule</h1>

            <PlaceSwitcher variant="bar" />

            <div className="schedule-flow">
                <div className="schedule-pickup-area">
                    {next ? (
                        <section className="next-pickup" aria-labelledby="next-pickup-label">
                            <div className="next-text">
                                <p className="eyebrow" id="next-pickup-label">Next pickup</p>
                                <p className="next-date">{formatLongDate(next.pickupDate)}</p>
                                <p className="next-type">
                                    <TypeLabel type={next.type} wash />
                                </p>
                                {(next.isDelayed || bannerInfo) && (
                                    <div className="next-delay" role="status">
                                        <span className="delay-tag">
                                            Delayed a day · {next.delayReason || bannerInfo?.reason}
                                        </span>
                                        {bannerInfo && (
                                            <span className="next-delay-detail">
                                                Moved from {formatLongDate(bannerInfo.originalDate)}.
                                            </span>
                                        )}
                                    </div>
                                )}
                                <p className="next-when">{putOutText(next.pickupDate)}</p>
                                <Link className="next-guide" to={`/guidelines${guideHash}`}>
                                    <span className="label">
                                        What goes in {next.type === 'Fibers' ? 'fiber' : 'commingled'} week
                                    </span>{' '}
                                    <span className="arrow" aria-hidden="true">→</span>
                                </Link>
                            </div>
                            <Painting
                                name={next.type === 'Fibers' ? 'fibers' : 'commingled'}
                                className="next-art"
                            />
                        </section>
                    ) : (
                        <section className="next-pickup">
                            <p>
                                That&rsquo;s every pickup on the {SCHEDULE_YEAR} schedule. The{' '}
                                {SCHEDULE_YEAR + 1} schedule will be here once the township publishes it.
                            </p>
                        </section>
                    )}
                </div>

                <Painting name="street" className="street schedule-street-area" />

                {later.length > 0 && (
                    <section className="schedule-upcoming-area" aria-labelledby="later-title">
                        <div className="upcoming-head">
                            <h2 className="section-title" id="later-title">After that</h2>
                            {later.length > UPCOMING_COUNT && (
                                <button
                                    type="button"
                                    className="upcoming-toggle"
                                    onClick={handleToggleAll}
                                >
                                    {showAll
                                        ? 'Show less'
                                        : nextYear && nextYear < SCHEDULE_YEAR
                                            ? `All of ${SCHEDULE_YEAR} →`
                                            : 'Rest of year →'}
                                </button>
                            )}
                        </div>
                        <ol className="weeks">
                            {displayedWeeks.map((week) => (
                                <li key={week.pickupDate.getTime()}>
                                    <span className="week-date">
                                        {formatDateDisplay(week.pickupDate)}
                                        {week.isDelayed && (
                                            <span className="delay-tag">Delayed · {week.delayReason}</span>
                                        )}
                                    </span>
                                    <TypeLabel type={week.type} />
                                </li>
                            ))}
                        </ol>
                        <div className="schedule-cal-nudge">
                            <span>{SCHEDULE_YEAR} calendar reminders</span>
                            <Link to="/reminders">
                                <span className="label">Add to calendar</span>{' '}
                                <span className="arrow" aria-hidden="true">→</span>
                            </Link>
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
}

export default Schedule;
