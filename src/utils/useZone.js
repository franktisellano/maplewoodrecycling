import React, { createContext, useContext, useState } from 'react';
import { setCookie, getCookie } from './cookies';
import { capture } from './analytics';
import { TOWNS, getTownForZone } from './towns';

const TOWN_COOKIE = 'recycling_town';
const ZONE_COOKIE = 'recycling_zone';

const TownZoneContext = createContext(null);

function readInitialState() {
    const savedZone = getCookie(ZONE_COOKIE);
    const savedTown = getCookie(TOWN_COOKIE);
    if (savedTown && TOWNS[savedTown]) {
        const validZone = savedZone && TOWNS[savedTown].zones.includes(savedZone)
            ? savedZone
            : TOWNS[savedTown].defaultZone;
        return { town: savedTown, zone: validZone };
    }
    if (savedZone) {
        const derivedTown = getTownForZone(savedZone);
        return { town: derivedTown, zone: savedZone };
    }
    return { town: 'maplewood', zone: 'Monday' };
}

export function TownZoneProvider({ children }) {
    const [state, setState] = useState(readInitialState);

    const setTown = (nextTown) => {
        if (!TOWNS[nextTown]) return;
        const rememberedZone = getCookie(`${ZONE_COOKIE}_${nextTown}`);
        const nextZone = rememberedZone && TOWNS[nextTown].zones.includes(rememberedZone)
            ? rememberedZone
            : (TOWNS[nextTown].zones.includes(state.zone) ? state.zone : TOWNS[nextTown].defaultZone);
        setCookie(TOWN_COOKIE, nextTown, 365);
        setCookie(ZONE_COOKIE, nextZone, 365);
        setCookie(`${ZONE_COOKIE}_${nextTown}`, nextZone, 365);
        setState({ town: nextTown, zone: nextZone });
        capture('town set', { town: nextTown });
    };

    const setZone = (nextZone) => {
        const nextTown = getTownForZone(nextZone);
        setCookie(TOWN_COOKIE, nextTown, 365);
        setCookie(ZONE_COOKIE, nextZone, 365);
        setCookie(`${ZONE_COOKIE}_${nextTown}`, nextZone, 365);
        setState({ town: nextTown, zone: nextZone });
        capture('zone set', { town: nextTown, zone: nextZone });
    };

    const setTownAndZone = (nextTown, nextZone) => {
        const resolvedTown = TOWNS[nextTown] ? nextTown : getTownForZone(nextZone);
        setCookie(TOWN_COOKIE, resolvedTown, 365);
        setCookie(ZONE_COOKIE, nextZone, 365);
        setCookie(`${ZONE_COOKIE}_${resolvedTown}`, nextZone, 365);
        setState({ town: resolvedTown, zone: nextZone });
    };

    return React.createElement(
        TownZoneContext.Provider,
        { value: { town: state.town, zone: state.zone, setTown, setZone, setTownAndZone } },
        children
    );
}

/**
 * Shared town & zone state, remembered in cookies so every page and the footer stay in sync.
 */
export function useTownZone() {
    const ctx = useContext(TownZoneContext);
    if (!ctx) {
        throw new Error('useTownZone must be used within a TownZoneProvider');
    }
    return ctx;
}

/**
 * Backwards-compatible hook returning [zone, setZone].
 */
export function useZone() {
    const { zone, setZone } = useTownZone();
    return [zone, setZone];
}
