import React from 'react';
import { TOWNS, TOWN_ORDER } from '../utils/towns';

function TownPicker({ town, onChange, className = '' }) {
    return (
        <div className={`town-picker ${className}`.trim()} role="group" aria-label="Choose town">
            {TOWN_ORDER.map(id => (
                <button
                    key={id}
                    type="button"
                    className={`town-option${town === id ? ' active' : ''}`}
                    aria-pressed={town === id}
                    onClick={() => onChange(id)}
                >
                    {TOWNS[id].name}
                </button>
            ))}
        </div>
    );
}

export default TownPicker;
