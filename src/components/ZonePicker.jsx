import React from 'react';
import { Link } from 'react-router-dom';
import { TOWNS } from '../utils/towns';

// The town's zones as one row of choices, with a way out for people who don't know theirs.
function ZonePicker({ town = 'maplewood', zone, onChange, legend = 'Your zone', hideLegend = false }) {
    const config = TOWNS[town] || TOWNS.maplewood;
    const isTwo = config.zones.length === 2;

    return (
        <fieldset className="zone-picker">
            {hideLegend ? (
                <legend className="visually-hidden">{legend}</legend>
            ) : (
                <legend>
                    <span className="zone-legend">
                        <span>{legend}</span>
                        <span className="hint">Not sure? <Link to="/find-zone">Look up your address</Link>.</span>
                    </span>
                </legend>
            )}
            <div className={`choices${isTwo ? ' two' : ''}`}>
                {config.zones.map(day => (
                    <label key={day} className="choice">
                        <input
                            type="radio"
                            name="zone"
                            value={day}
                            checked={zone === day}
                            onChange={() => onChange(day)}
                        />
                        <span className="choice-body">
                            <span className="choice-title">{config.zoneMeta[day].name}</span>
                            <span className="choice-sub">{config.zoneMeta[day].sub}</span>
                        </span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

export default ZonePicker;
