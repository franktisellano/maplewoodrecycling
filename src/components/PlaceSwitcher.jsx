import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { TOWNS, TOWN_ORDER } from '../utils/towns';
import { useTownZone } from '../utils/useZone';

/**
 * Persistent Direction B location switcher:
 * - variant="pill": centered frosted pill in the desktop header
 * - variant="bar": slim translucent context line below the mobile nav
 * Both open the same accessible 5-zone switcher dialog / mobile bottom sheet.
 */
function PlaceSwitcher({ variant = 'pill' }) {
    const { town, zone, hasSavedLocation, setZone } = useTownZone();
    const { pathname } = useLocation();
    const [openedPath, setOpenedPath] = useState(null);
    const open = openedPath === pathname;
    const triggerRef = useRef(null);
    const dialogRef = useRef(null);
    const closeBtnRef = useRef(null);

    const townConfig = TOWNS[town] || TOWNS.maplewood;
    const zoneMeta = townConfig.zoneMeta[zone] || townConfig.zoneMeta[townConfig.defaultZone];

    // Escape to close, Tab focus trap, lock background scroll, and restore focus to trigger
    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                setOpenedPath(null);
                triggerRef.current?.focus();
                return;
            }
            if (e.key === 'Tab' && dialogRef.current) {
                const focusables = dialogRef.current.querySelectorAll(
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
        closeBtnRef.current?.focus();
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    // On first run on Home (/), the FirstRunSetup card handles onboarding without competing chrome.
    if (!hasSavedLocation && pathname === '/') {
        return null;
    }

    // Mobile bar is only shown when saved (on /; hidden on /find-zone & first-run).
    if (variant === 'bar' && (!hasSavedLocation || pathname === '/find-zone')) {
        return null;
    }

    const handleClose = () => {
        setOpenedPath(null);
        triggerRef.current?.focus();
    };

    const handleSelectZone = (day) => {
        setZone(day);
        setOpenedPath(null);
        triggerRef.current?.focus();
    };

    const findZoneHref = pathname === '/reminders' ? '/find-zone?returnTo=/reminders' : '/find-zone';

    return (
        <>
            {variant === 'pill' ? (
                <button
                    ref={triggerRef}
                    type="button"
                    className={`header-loc-pill${hasSavedLocation ? '' : ' is-unset'}`}
                    onClick={() => setOpenedPath(pathname)}
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    aria-label={
                        hasSavedLocation
                            ? `Change town and pickup zone, currently ${townConfig.name} ${zoneMeta.name}`
                            : 'Set your town and pickup zone'
                    }
                >
                    <span className="loc-dot" aria-hidden="true" />
                    <span className="loc-pill-text">
                        {hasSavedLocation ? `${townConfig.name} · ${zoneMeta.name}` : 'Set your zone'}
                    </span>
                    <span className="loc-chev" aria-hidden="true">▾</span>
                </button>
            ) : (
                <div className="mobile-loc-bar">
                    <span className="mobile-loc-summary">
                        <strong>{townConfig.name}</strong> · {zoneMeta.name} ({zoneMeta.shortDay})
                    </span>
                    <button
                        ref={triggerRef}
                        type="button"
                        className="mobile-loc-change"
                        onClick={() => setOpenedPath(pathname)}
                        aria-haspopup="dialog"
                        aria-expanded={open}
                        aria-label={`Change town and pickup zone, currently ${townConfig.name} ${zoneMeta.name}`}
                    >
                        Change <span aria-hidden="true">▾</span>
                    </button>
                </div>
            )}

            {open && createPortal(
                <div
                    className="switcher-overlay"
                    onClick={(e) => e.target === e.currentTarget && handleClose()}
                >
                    <div
                        ref={dialogRef}
                        className="switcher-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="place-switcher-title"
                    >
                        <div className="switcher-header">
                            <h2 className="switcher-title" id="place-switcher-title">Your town &amp; zone</h2>
                            <button
                                ref={closeBtnRef}
                                type="button"
                                className="close-btn"
                                onClick={handleClose}
                                aria-label="Close"
                            >
                                &times;
                            </button>
                        </div>

                        <div className="switcher-groups">
                            {TOWN_ORDER.map((townId) => {
                                const cfg = TOWNS[townId];
                                return (
                                    <div key={townId} className="switcher-group">
                                        <p className="switcher-group-label">{cfg.name}</p>
                                        <div className="switcher-options">
                                            {cfg.zones.map((day) => {
                                                const meta = cfg.zoneMeta[day];
                                                const isActive = hasSavedLocation && zone === day;
                                                return (
                                                    <button
                                                        key={day}
                                                        type="button"
                                                        className={`switcher-option${isActive ? ' active' : ''}`}
                                                        aria-pressed={isActive}
                                                        onClick={() => handleSelectZone(day)}
                                                    >
                                                        <span className="switcher-option-main">
                                                            <span className="switcher-option-title">{meta.name}</span>
                                                            <span className="switcher-option-sub">{meta.detail}</span>
                                                        </span>
                                                        {isActive && (
                                                            <span className="switcher-check" aria-hidden="true">✓</span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="switcher-footer">
                            <span>Not sure of your zone?</span>
                            <Link to={findZoneHref} onClick={() => setOpenedPath(null)}>
                                Look up your address <span aria-hidden="true">→</span>
                            </Link>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}

export default PlaceSwitcher;
