import React, { createContext, useContext, useState } from 'react';
import { setCookie, getCookie } from './cookies';
import { capture, syncLocation } from './analytics';
import { TOWNS, getTownForZone, resolveSavedTownZone } from './towns';

const TOWN_COOKIE = 'recycling_town';
const ZONE_COOKIE = 'recycling_zone';

const TownZoneContext = createContext(null);

function readInitialState() {
    const saved = resolveSavedTownZone(getCookie(TOWN_COOKIE), getCookie(ZONE_COOKIE));
    if (saved.town !== 'none') {
        return {
            town: saved.town,
            zone: saved.zone ?? TOWNS[saved.town].defaultZone,
            hasSaved: saved.hasSavedZone,
            townSource: saved.townSource,
        };
    }
    return { town: 'maplewood', zone: 'Monday', hasSaved: false, townSource: 'default' };
}

export function TownZoneProvider({ children }) {
    const [state, setState] = useState(readInitialState);

    const setTown = (nextTown) => {
        if (!TOWNS[nextTown]) return;
        if (state.townSource === 'saved' && state.hasSaved && state.town === nextTown) return;
        const previousTown = state.townSource === 'saved' ? state.town : 'none';
        const rememberedZone = getCookie(`${ZONE_COOKIE}_${nextTown}`);
        const nextZone = rememberedZone && TOWNS[nextTown].zones.includes(rememberedZone)
            ? rememberedZone
            : (TOWNS[nextTown].zones.includes(state.zone) ? state.zone : TOWNS[nextTown].defaultZone);
        setCookie(TOWN_COOKIE, nextTown, 365);
        setCookie(ZONE_COOKIE, nextZone, 365);
        setCookie(`${ZONE_COOKIE}_${nextTown}`, nextZone, 365);
        setState({ town: nextTown, zone: nextZone, hasSaved: true, townSource: 'saved' });
        syncLocation({ town: nextTown, zone: nextZone, townSource: 'saved', hasSavedZone: true });
        capture('town set', {
            town: nextTown,
            zone: nextZone,
            previous_town: previousTown,
            town_source: 'saved',
            has_saved_zone: true,
        });
    };

    const setZone = (nextZone) => {
        const nextTown = getTownForZone(nextZone);
        const previousTown = state.townSource === 'saved' ? state.town : 'none';
        const previousZone = state.hasSaved ? state.zone : 'none';
        setCookie(TOWN_COOKIE, nextTown, 365);
        setCookie(ZONE_COOKIE, nextZone, 365);
        setCookie(`${ZONE_COOKIE}_${nextTown}`, nextZone, 365);
        setState({ town: nextTown, zone: nextZone, hasSaved: true, townSource: 'saved' });
        syncLocation({ town: nextTown, zone: nextZone, townSource: 'saved', hasSavedZone: true });
        capture('zone set', {
            town: nextTown,
            zone: nextZone,
            previous_town: previousTown,
            previous_zone: previousZone,
            town_source: 'saved',
            has_saved_zone: true,
        });
    };

    const setTownAndZone = (nextTown, nextZone) => {
        const resolvedTown = TOWNS[nextTown] ? nextTown : getTownForZone(nextZone);
        setCookie(TOWN_COOKIE, resolvedTown, 365);
        setCookie(ZONE_COOKIE, nextZone, 365);
        setCookie(`${ZONE_COOKIE}_${resolvedTown}`, nextZone, 365);
        setState({ town: resolvedTown, zone: nextZone, hasSaved: true, townSource: 'saved' });
        syncLocation({ town: resolvedTown, zone: nextZone, townSource: 'saved', hasSavedZone: true });
    };

    return React.createElement(
        TownZoneContext.Provider,
        {
            value: {
                town: state.town,
                zone: state.zone,
                hasSaved: state.hasSaved,
                hasSavedLocation: state.hasSaved,
                townSource: state.townSource,
                setTown,
                setZone,
                setTownAndZone,
            },
        },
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
