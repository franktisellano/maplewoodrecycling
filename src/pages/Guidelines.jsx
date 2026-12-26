import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import PageHead from '../components/PageHead';
import Painting from '../components/Painting';
import { useTownZone } from '../utils/useZone';
import { TOWNS, TOWN_ORDER } from '../utils/towns';

function Guidelines() {
    const { town, zone, hasSavedLocation } = useTownZone();
    const { hash } = useLocation();
    const locationKey = `${town}:${zone}`;
    // Local preview override keyed to current location so external PlaceSwitcher changes auto-sync.
    const [townOverride, setTownOverride] = useState(null);
    const viewTown = townOverride?.key === locationKey ? townOverride.town : town;

    // Support direct #fibers / #commingled / #keep-out jump links from Home.
    useEffect(() => {
        if (!hash) return;
        const target = document.getElementById(hash.slice(1));
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [hash]);

    const { guidelines } = TOWNS[viewTown] || TOWNS.maplewood;
    const isPreviewingOtherTown = hasSavedLocation && viewTown !== town;

    const townToggle = (
        <div className="inline-town-tabs" role="group" aria-label="Preview town guidelines">
            {TOWN_ORDER.map((id, idx) => (
                <React.Fragment key={id}>
                    {idx > 0 && <span className="inline-town-sep" aria-hidden="true">/</span>}
                    <button
                        type="button"
                        className={`inline-town-tab${viewTown === id ? ' active' : ''}`}
                        aria-pressed={viewTown === id}
                        onClick={() => setTownOverride({ key: locationKey, town: id })}
                    >
                        {TOWNS[id].name}
                    </button>
                </React.Fragment>
            ))}
        </div>
    );

    return (
        <>
            <PageHead title="Recycling guidelines" action={townToggle} wide>
                <p className="sub-lede">
                    Pickups alternate weekly between fiber and commingled. The{' '}
                    <Link to="/">schedule</Link> shows which week is next.
                </p>
                {isPreviewingOtherTown && (
                    <p className="preview-note">
                        Previewing {TOWNS[viewTown].name} guidelines (your saved schedule stays in{' '}
                        {TOWNS[town].name}).
                    </p>
                )}
                {!hasSavedLocation && (
                    <p className="preview-note">
                        Showing {TOWNS[viewTown].name} rules &mdash; cartons go in{' '}
                        {viewTown === 'maplewood' ? 'Fiber week here (Commingled in South Orange)' : 'Commingled week here (Fiber in Maplewood)'}.
                    </p>
                )}
                <nav className="jump-bar" aria-label="Jump to section">
                    <a href="#fibers" className={hash === '#commingled' || hash === '#keep-out' ? '' : 'active'}>
                        Fiber week
                    </a>
                    <a href="#commingled" className={hash === '#commingled' ? 'active' : ''}>
                        Commingled week
                    </a>
                    <a href="#keep-out" className={hash === '#keep-out' ? 'active' : ''}>
                        Keep out
                    </a>
                </nav>
            </PageHead>

            <div className="page wide guide-page">
                <div className="streams">
                    <section id="fibers" className="stream" aria-labelledby="fibers-title">
                        <div className="stream-head">
                            <div>
                                <h2 id="fibers-title">Fiber week</h2>
                                <p className="where type-fibers">Paper &amp; cardboard</p>
                            </div>
                            <Painting name="fibers" className="stream-art" />
                        </div>
                        <ul className="yes-list">
                            {guidelines.fibers.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </section>

                    <section id="commingled" className="stream" aria-labelledby="commingled-title">
                        <div className="stream-head">
                            <div>
                                <h2 id="commingled-title">Commingled week</h2>
                                <p className="where type-commingled">Glass, metal &amp; plastic</p>
                            </div>
                            <Painting name="commingled" className="stream-art" />
                        </div>
                        <ul className="yes-list">
                            {guidelines.commingled.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    </section>
                </div>

                <section id="keep-out" className="keep-out" aria-labelledby="keep-out-title">
                    <div className="keep-out-head">
                        <Painting name="trash" className="keep-out-art" />
                        <div>
                            <h2 className="section-title" id="keep-out-title">Keep these out</h2>
                            <p className="section-intro">
                                <strong>If in doubt, throw it out.</strong> Anything not on the lists
                                above goes in the trash. These items contaminate the recycling.
                            </p>
                        </div>
                    </div>
                    <ul className="no-list">
                        {guidelines.keepOut.map((item) => (
                            <li key={item}>{item}</li>
                        ))}
                    </ul>
                    {guidelines.footnote && <p className="aside">{guidelines.footnote}</p>}
                </section>
            </div>
        </>
    );
}

export default Guidelines;
