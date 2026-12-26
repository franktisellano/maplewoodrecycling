import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { SCHEDULE_YEAR } from '../utils/recycling';
import { capture } from '../utils/analytics';

const STORAGE_KEY = `recycling_banner_dismissed_${SCHEDULE_YEAR}`;

function ReminderBanner() {
    const { pathname } = useLocation();
    const [dismissed, setDismissed] = useState(() => {
        try {
            return window.localStorage.getItem(STORAGE_KEY) === '1';
        } catch {
            return false;
        }
    });

    if (dismissed || pathname === '/reminders' || new Date().getFullYear() > SCHEDULE_YEAR) {
        return null;
    }

    const handleDismiss = () => {
        setDismissed(true);
        try {
            window.localStorage.setItem(STORAGE_KEY, '1');
        } catch {
            // Storage unavailable; banner stays hidden for this visit.
        }
        capture('banner dismissed', { year: SCHEDULE_YEAR });
    };

    return (
        <aside className="site-banner" aria-label={`${SCHEDULE_YEAR} calendar reminders`}>
            <div className="site-banner-inner">
                <p className="site-banner-text">
                    {SCHEDULE_YEAR} schedule is out{' '}
                    <span className="site-banner-sep" aria-hidden="true">&middot;</span>{' '}
                    <Link
                        className="site-banner-link"
                        to="/reminders"
                        onClick={() => capture('banner clicked', { target: 'reminders', year: SCHEDULE_YEAR })}
                    >
                        Add to calendar <span className="arrow" aria-hidden="true">→</span>
                    </Link>
                </p>
                <button
                    type="button"
                    className="site-banner-close"
                    onClick={handleDismiss}
                    aria-label="Dismiss banner"
                >
                    &times;
                </button>
            </div>
        </aside>
    );
}

export default ReminderBanner;
