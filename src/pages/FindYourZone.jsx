import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ZoneMap from '../components/ZoneMap';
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

const ZONE_KEY = [
    { zone: 'Monday', town: 'maplewood', color: '#7f9f78', label: 'MW Mon (1&2)' },
    { zone: 'Tuesday', town: 'maplewood', color: '#6f93ad', label: 'MW Tue (3&4)' },
    { zone: 'Wednesday', town: 'maplewood', color: '#c99b62', label: 'MW Wed (5&6)' },
    { zone: 'Thursday', town: 'south-orange', color: '#7fa39c', label: 'SO Thu (West)' },
    { zone: 'Friday', town: 'south-orange', color: '#9a8eb0', label: 'SO Fri (East)' },
];

function FindYourZone() {
    const { setTownAndZone } = useTownZone();
    const [searchParams] = useSearchParams();
    const returnTo = searchParams.get('returnTo');
    const [address, setAddress] = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [searching, setSearching] = useState(false);
    const [result, setResult] = useState(null); // { town, zone }
    const [markerPosition, setMarkerPosition] = useState(null);
    const [error, setError] = useState(null);

    const debouncedAddress = useDebounce(address, 300);
    const wrapperRef = useRef(null);

    useEffect(() => {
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
        setResult(null);
        setMarkerPosition([lat, lon]);

        const found = determineLocation(lat, lon);
        if (found) {
            setResult(found);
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
                "Address found, but it looks like it's outside our known Maplewood & South Orange recycling zones. Tap your area on the map or pick a zone from the key below."
            );
        }
        setSearching(false);
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!address.trim()) return;

        setSearching(true);
        setShowSuggestions(false);
        setError(null);
        setResult(null);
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

    const handleDirectZoneSelect = (zone, town, how) => {
        setError(null);
        setResult({ town, zone });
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

                {error && (
                    <div className="notice warn" role="alert">
                        <p>{error}</p>
                    </div>
                )}

                <ZoneMap
                    currentZone={result?.zone ?? null}
                    onZoneSelect={(zone, town) => handleDirectZoneSelect(zone, town, 'map')}
                    markerPosition={markerPosition}
                />

                <div className="zone-key" role="group" aria-label="Recycling zone color key">
                    {ZONE_KEY.map(({ zone, town, color, label }) => {
                        const isActive = result?.zone === zone;
                        return (
                            <button
                                key={zone}
                                type="button"
                                className={`zone-key-item${isActive ? ' active' : ''}`}
                                aria-pressed={isActive}
                                onClick={() => handleDirectZoneSelect(zone, town, 'legend')}
                            >
                                <span className="zone-swatch" style={{ backgroundColor: color }} aria-hidden="true" />
                                <span>{label}</span>
                            </button>
                        );
                    })}
                </div>

                <p className="aside">
                    Map boundaries are approximate. If you&rsquo;re near a border, double-check with the
                    official Maplewood or South Orange map.
                </p>
            </div>
        </>
    );
}

export default FindYourZone;
