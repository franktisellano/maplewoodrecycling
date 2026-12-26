import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { TOWNS, TOWN_ORDER } from '../utils/towns';
import { useTownZone } from '../utils/useZone';
import Painting from './Painting';

/**
 * Calm 2-step guided onboarding shown on / when a visitor has no saved town/zone cookies yet.
 * Step 1 (Town) is local-only and never writes cookies prematurely; Step 2 (Zone) saves and
 * transitions directly into the Direction B schedule.
 */
function FirstRunSetup() {
    const { setZone } = useTownZone();
    const [pendingTown, setPendingTown] = useState(null);
    const headingRef = useRef(null);
    const didStepChangeRef = useRef(false);

    useEffect(() => {
        if (!didStepChangeRef.current) {
            didStepChangeRef.current = true;
            return;
        }
        headingRef.current?.focus();
    }, [pendingTown]);

    const activeTownConfig = pendingTown ? TOWNS[pendingTown] : null;

    return (
        <div className="page-head first-run-head">
            <Painting name="sky" className="hero-sky" />

            <div className="first-run-wrap">
                <section className="setup-card" aria-labelledby="setup-heading">
                    {!activeTownConfig ? (
                        <>
                            <p className="setup-step">SOMA Recycling · Step 1 of 2</p>
                            <h1 id="setup-heading" ref={headingRef} tabIndex={-1}>
                                Which town do you live in?
                            </h1>
                            <p className="setup-sub">
                                Choose your town and pickup zone once — we&rsquo;ll remember it for next time.
                            </p>

                            <div className="setup-towns">
                                {TOWN_ORDER.map((townId) => {
                                    const cfg = TOWNS[townId];
                                    return (
                                        <button
                                            key={townId}
                                            type="button"
                                            className="setup-choice setup-town-choice"
                                            onClick={() => setPendingTown(townId)}
                                        >
                                            <span className="setup-choice-title">{cfg.name}</span>
                                            <span className="setup-choice-sub">{cfg.pickupDaysSummary}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <p className="setup-lookup">
                                <span>Not sure of your zone?</span>{' '}
                                <Link to="/find-zone">
                                    Look up your address <span aria-hidden="true">→</span>
                                </Link>
                            </p>
                        </>
                    ) : (
                        <>
                            <div className="setup-step-row">
                                <button
                                    type="button"
                                    className="setup-back"
                                    onClick={() => setPendingTown(null)}
                                >
                                    <span aria-hidden="true">←</span> Change town
                                </button>
                                <span className="setup-step">Step 2 of 2</span>
                            </div>

                            <h1 id="setup-heading" ref={headingRef} tabIndex={-1}>
                                Which {activeTownConfig.name} zone are you in?
                            </h1>
                            <p className="setup-sub">
                                Pick your recycling day to see your schedule.
                            </p>

                            <div className="setup-zones">
                                {activeTownConfig.zones.map((day) => {
                                    const meta = activeTownConfig.zoneMeta[day];
                                    return (
                                        <button
                                            key={day}
                                            type="button"
                                            className="setup-choice setup-zone-choice"
                                            onClick={() => setZone(day)}
                                        >
                                            <span className="setup-choice-title">{meta.name}</span>
                                            <span className="setup-choice-sub">{meta.detail}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <p className="setup-lookup">
                                <span>Not sure?</span>{' '}
                                <Link to="/find-zone">
                                    Look up your address <span aria-hidden="true">→</span>
                                </Link>
                            </p>
                        </>
                    )}
                </section>
            </div>

            <Painting name="street" className="street first-run-street" />
        </div>
    );
}

export default FirstRunSetup;
