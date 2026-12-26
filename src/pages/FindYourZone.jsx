import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ZoneMap from '../components/ZoneMap';
import { ZONE_POLYGONS } from '../utils/zonePolygons';
import { determineLocation } from '../utils/zoneCoordinates';
import { useTownZone } from '../utils/useZone';
import { capture } from '../utils/analytics';
import { TOWNS } from '../utils/towns';
import PageHead from '../components/PageHead';

// Simple debounce hook
function useDebounce(value, delay) {
    const [debouncedValue, setDebouncedValue] = useState(value);
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);
        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);
    return debouncedValue;
}

const SOMA_VIEWBOX = '-74.33,40.78,-74.20,40.68';

const ZONE_KEY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const ZONE_KEY = ZONE_KEY_ORDER.map((day) => {
    const poly = ZONE_POLYGONS.find((p) => p.zone === day);
    const townCfg = TOWNS[poly.town];
    const meta = townCfg.zoneMeta[day];
    return {
        zone: day,
        town: poly.town,
        color: poly.color,
        label: `${meta.shortDay} · ${meta.name}`,
        fullLabel: `${townCfg.name} · ${meta.name} (${meta.sub})`,
    };
});

function FindYourZone() {
    const { town: savedTown, zone: savedZone, hasSavedLocation, setTownAndZone } = useTownZone();
    const [searchParams] = useSearchParams();
    const returnTo = searchParams.get('returnTo');
    const [address, setAddress] = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [searching, setSearching] = useState(false);
    const locationKey = `${savedTown}:${savedZone}`;
    const [resultState, setResultState] = useState(null); // { town, zone }
    const [previewState, setPreviewState] = useState(null); // { key, item }
    const [markerPosition, setMarkerPosition] = useState(null);
    const [error, setError] = useState(null);

    // Derived so external PlaceSwitcher changes automatically clear stale result/preview
    const result = resultState && resultState.town === savedTown && resultState.zone === savedZone
        ? resultState
        : null;
    const previewKey = previewState && previewState.key === locationKey ? previewState.item : null;

    const debouncedAddress = useDebounce(address, 300);
    const wrapperRef = useRef(null);
    const skipNextSuggestRef = useRef(false);

    useEffect(() => {
        if (skipNextSuggestRef.current) {
            skipNextSuggestRef.current = false;
            return;
        }
        const fetchSuggestions = async () => {
            if (!debouncedAddress || debouncedAddress.length < 3) {
                setSuggestions([]);
                return;
            }

            try {
                const query = `${debouncedAddress}, NJ`;
                const response = await fetch(
                    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&addressdetails=1&limit=5&countrycodes=us&viewbox=${SOMA_VIEWBOX}&bounded=1`
                );
                const data = await response.json();

                if (data) {
                    setSuggestions(data);
                    setShowSuggestions(true);
                }
            } catch (err) {
                console.error('Autocomplete fetch error:', err);
            }
        };

        if (!searching) {
            fetchSuggestions();
        }
        // Only a new address should look up suggestions; a search finishing shouldn't reopen them.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debouncedAddress]);

    useEffect(() => {
        function handleClickOutside(event) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
                setShowSuggestions(false);
            }
        }
        document.addEventListener('pointerdown', handleClickOutside);
        return () => {
            document.removeEventListener('pointerdown', handleClickOutside);
        };
    }, [wrapperRef]);

    const formatAddress = (item) => {
        const addr = item.address;
        if (addr && (addr.house_number || addr.road)) {
            const parts = [];
            if (addr.house_number) parts.push(addr.house_number);
            if (addr.road) parts.push(addr.road);
            const town = addr.town || addr.village || addr.city;
            const street = parts.join(' ');
            return town ? `${street}, ${town}` : street;
        }
        return item.display_name.split(',')[0];
    };

    const selectSuggestion = (item) => {
        skipNextSuggestRef.current = true;
        setAddress(formatAddress(item));
        setShowSuggestions(false);
        setSuggestions([]);

        const lat = parseFloat(item.lat);
        const lon = parseFloat(item.lon);

        processSearchResult(lat, lon);
    };

    const processSearchResult = (lat, lon) => {
        setSearching(true);
        setError(null);
        setResultState(null);
        setPreviewState(null);
        setMarkerPosition([lat, lon]);

        const found = determineLocation(lat, lon);
        if (found) {
            setResultState(found);
            setTownAndZone(found.town, found.zone);
            capture('zone found', {
                how: 'address',
                town: found.town,
                zone: found.zone,
                town_source: 'saved',
                has_saved_zone: true,
            });
        } else {
            capture('zone not found', { reason: 'outside zones' });
            setError(
                "Address found, but it looks like it's outside our known Maplewood & South Orange recycling zones. Tap your area on the map or preview a zone below."
            );
        }
        setSearching(false);
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!address.trim()) return;

        skipNextSuggestRef.current = true;
        setSearching(true);
        setShowSuggestions(false);
        setError(null);
        setResultState(null);
        setPreviewState(null);
        setMarkerPosition(null);

        try {
            const query = `${address}, NJ`;
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1&countrycodes=us&viewbox=${SOMA_VIEWBOX}&bounded=1`
            );
            const data = await response.json();

            if (data && data.length > 0) {
                const lat = parseFloat(data[0].lat);
                const lon = parseFloat(data[0].lon);
                processSearchResult(lat, lon);
            } else {
                setError('Address not found in Maplewood or South Orange. Please try again.');
                capture('zone not found', { reason: 'no address' });
                setSearching(false);
            }
        } catch {
            setError('Something went wrong. Please try again.');
            setSearching(false);
        }
    };

    const handleSaveZone = (zone, town, how) => {
        setError(null);
        setPreviewState(null);
        setResultState({ town, zone });
        setTownAndZone(town, zone);
        capture('zone found', {
            how,
            town,
            zone,
            town_source: 'saved',
            has_saved_zone: true,
        });
    };

    const resultTown = result ? TOWNS[result.town] : null;
    const resultZoneName = resultTown ? resultTown.zoneMeta[result.zone].name : null;
    const isFromReminders = returnTo === '/reminders';
    const activeMapZone = result?.zone ?? (hasSavedLocation ? savedZone : null);

    return (
        <>
            <PageHead title="Find your zone" className="fz-head">
                <p className="sub-lede">
                    Enter your Maplewood or South Orange address, or tap your area on the map.
                </p>
            </PageHead>

            <div className="page fz-page">
                <form className="address-search" onSubmit={handleSearch} ref={wrapperRef}>
                    <div className="address-field">
                        <label className="visually-hidden" htmlFor="address">Street address</label>
                        <input
                            id="address"
                            type="text"
                            value={address}
                            onChange={(e) => {
                                setAddress(e.target.value);
                                if (!showSuggestions && e.target.value.length > 2) setShowSuggestions(true);
                            }}
                            onFocus={() => {
                                if (suggestions.length > 0) setShowSuggestions(true);
                            }}
                            placeholder="Enter street address"
                            autoComplete="street-address"
                            enterKeyHint="search"
                        />
                        {showSuggestions && suggestions.length > 0 && (
                            <ul className="suggestions">
                                {suggestions.map((item, idx) => (
                                    <li key={idx}>
                                        <button type="button" onClick={() => selectSuggestion(item)}>
                                            {formatAddress(item)}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <button type="submit" className="btn-primary" disabled={searching}>
                        {searching ? 'Searching…' : 'Search'}
                    </button>
                </form>

                {error && (
                    <div className="notice warn" role="alert">
                        <p>{error}</p>
                    </div>
                )}

                <ZoneMap
                    currentZone={activeMapZone}
                    previewZone={previewKey?.zone ?? null}
                    onZoneSelect={(zone, town) => handleSaveZone(zone, town, 'map')}
                    markerPosition={markerPosition}
                />

                <div className="zone-key" role="group" aria-label="Zone map key — tap to preview a zone">
                    {ZONE_KEY.map((item) => {
                        const isHighlighted = (previewKey?.zone ?? activeMapZone) === item.zone;
                        return (
                            <button
                                key={item.zone}
                                type="button"
                                className={`zone-key-item${isHighlighted ? ' active' : ''}`}
                                aria-pressed={isHighlighted}
                                onClick={() => setPreviewState({ key: locationKey, item })}
                            >
                                <span className="zone-swatch" style={{ backgroundColor: item.color }} aria-hidden="true" />
                                <span>{item.label}</span>
                            </button>
                        );
                    })}
                </div>

                {previewKey && (
                    <div className="fz-preview-bar" role="status">
                        <span>{previewKey.fullLabel}</span>
                        <button
                            type="button"
                            className="btn-primary fz-save-btn"
                            onClick={() => handleSaveZone(previewKey.zone, previewKey.town, 'legend')}
                        >
                            Save as my zone
                        </button>
                    </div>
                )}

                {result && resultTown && (
                    <div className="notice success fz-result" role="status">
                        <p className="notice-title">
                            You&rsquo;re in {resultTown.name} ({resultZoneName}), with pickup on {result.zone}s.
                        </p>
                        <p>We&rsquo;ve saved this as your zone.</p>
                        <div className="fz-result-links">
                            {isFromReminders ? (
                                <>
                                    <Link className="more" to="/reminders">
                                        <span className="label">Back to reminders</span>{' '}
                                        <span className="arrow" aria-hidden="true">→</span>
                                    </Link>
                                    <Link className="more fz-secondary-link" to="/">
                                        <span className="label">See your schedule</span>{' '}
                                        <span className="arrow" aria-hidden="true">→</span>
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link className="more" to="/">
                                        <span className="label">See your schedule</span>{' '}
                                        <span className="arrow" aria-hidden="true">→</span>
                                    </Link>
                                    <Link className="more fz-secondary-link" to="/reminders">
                                        <span className="label">Set up reminders</span>{' '}
                                        <span className="arrow" aria-hidden="true">→</span>
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                )}

                <p className="aside">
                    Map boundaries are approximate. If you&rsquo;re near a border, double-check with the
                    official Maplewood or South Orange map.
                </p>
            </div>
        </>
    );
}

export default FindYourZone;
