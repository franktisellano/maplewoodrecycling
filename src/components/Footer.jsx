import React from 'react';
import Painting from './Painting';
import { SCHEDULE_YEAR } from '../utils/recycling';
import { useTownZone } from '../utils/useZone';
import { TOWNS } from '../utils/towns';
import { capture } from '../utils/analytics';

function Footer() {
    const { town, zone, hasSaved, townSource } = useTownZone();
    const config = TOWNS[town] || TOWNS.maplewood;

    return (
        <footer className="site-footer">
            <Painting name="grass" className="footer-grass" />
            <div className="footer-inner">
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
                            has_saved_zone: hasSaved,
                        })}
                    >
                        {config.dpwLabel}
                    </a>.
                </p>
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
