import React from 'react';
import Painting from './Painting';
import { SCHEDULE_YEAR } from '../utils/recycling';
import { useTownZone } from '../utils/useZone';
import { TOWNS } from '../utils/towns';
import { capture } from '../utils/analytics';

function Footer() {
    const { town, zone, hasSavedLocation, townSource } = useTownZone();
    const config = TOWNS[town] || TOWNS.maplewood;

    return (
        <footer className="site-footer">
            <Painting name="grass" className="footer-grass" />
            <div className="footer-inner">
                {hasSavedLocation ? (
                    <p>
                        Based on the official {SCHEDULE_YEAR} {config.name}{' '}
                        <a
                            href={config.dpwUrl}
                            target="_blank"
                            rel="noopener"
                            onClick={() => capture('dpw link clicked', {
                                town: config.id,
                                zone,
                                town_source: townSource,
                                has_saved_zone: true,
                            })}
                        >
                            {config.dpwLabel}
                        </a>.
                    </p>
                ) : (
                    <p>
                        Based on official {SCHEDULE_YEAR}{' '}
                        <a
                            href={TOWNS.maplewood.dpwUrl}
                            target="_blank"
                            rel="noopener"
                            onClick={() => capture('dpw link clicked', {
                                town: 'maplewood',
                                zone: 'none',
                                town_source: 'default',
                                has_saved_zone: false,
                            })}
                        >
                            Maplewood
                        </a>
                        {' & '}
                        <a
                            href={TOWNS['south-orange'].dpwUrl}
                            target="_blank"
                            rel="noopener"
                            onClick={() => capture('dpw link clicked', {
                                town: 'south-orange',
                                zone: 'none',
                                town_source: 'default',
                                has_saved_zone: false,
                            })}
                        >
                            South Orange
                        </a>
                        {' DPW schedules.'}
                    </p>
                )}
                <p className="made">
                    Made by <a href="https://somalabs.dev/">SOMA Labs</a>.
                </p>
                <nav className="footer-links" aria-label="Footer">
                    <a href="https://somalabs.dev/privacy">Privacy</a>
                    <a href="https://somalabs.dev/support">Support</a>
                    <a href="mailto:support@somalabs.dev">support@somalabs.dev</a>
                </nav>
            </div>
        </footer>
    );
}

export default Footer;
