import React from 'react';
import { Link } from 'react-router-dom';
import PageHead from '../components/PageHead';
import Painting from '../components/Painting';
import TownPicker from '../components/TownPicker';
import { useTownZone } from '../utils/useZone';
import { TOWNS } from '../utils/towns';

function Guidelines() {
    const { town, setTown } = useTownZone();
    const { guidelines } = TOWNS[town] || TOWNS.maplewood;

    return (
        <>
            <PageHead eyebrow="What goes in the bin" title="Recycling guidelines">
                <p className="lede">
                    Pickups alternate: paper and cardboard one week, glass, metal and plastic the next.
                    The <Link to="/">schedule</Link> shows which week is which.
                </p>
                <TownPicker town={town} onChange={setTown} className="town-picker-spaced" />
            </PageHead>

            <div className="page wide">
                <div className="streams">
                    <section className="stream" aria-labelledby="fibers-title">
                        <div className="stream-head">
                            <div>
                                <h2 id="fibers-title">Fiber week</h2>
                                <p className="where type-fibers">Paper & cardboard</p>
                            </div>
                            <Painting name="fibers" className="stream-art" />
                        </div>
                        <ul className="yes-list">
                            {guidelines.fibers.map(item => <li key={item}>{item}</li>)}
                        </ul>
                    </section>

                    <section className="stream" aria-labelledby="commingled-title">
                        <div className="stream-head">
                            <div>
                                <h2 id="commingled-title">Commingled week</h2>
                                <p className="where type-commingled">Glass, metal & plastic</p>
                            </div>
                            <Painting name="commingled" className="stream-art" />
                        </div>
                        <ul className="yes-list">
                            {guidelines.commingled.map(item => <li key={item}>{item}</li>)}
                        </ul>
                    </section>
                </div>

                <Painting name="brush" className="brush-rule" />

                <section className="keep-out" aria-labelledby="keep-out-title">
                    <div className="keep-out-head">
                        <Painting name="trash" className="keep-out-art" />
                        <div>
                            <h2 className="section-title" id="keep-out-title">Keep these out</h2>
                            <p className="section-intro">
                                <strong>If in doubt, throw it out.</strong> Anything not on the lists above goes in the trash.
                                These items contaminate the recycling.
                            </p>
                        </div>
                    </div>
                    <ul className="no-list">
                        {guidelines.keepOut.map(item => <li key={item}>{item}</li>)}
                    </ul>
                    {guidelines.footnote && (
                        <p className="aside">{guidelines.footnote}</p>
                    )}
                </section>
            </div>
        </>
    );
}

export default Guidelines;
