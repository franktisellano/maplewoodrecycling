import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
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

function FindYourZone() {
    const { setTownAndZone } = useTownZone();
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
                console.error("Autocomplete fetch error:", err);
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
        document.addEventListener("pointerdown", handleClickOutside);
        return () => {
            document.removeEventListener("pointerdown", handleClickOutside);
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
            setError("Address found, but it looks like it's outside our known Maplewood & South Orange recycling zones. Please select your zone manually or check the map.");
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
                setError("Address not found in Maplewood or South Orange. Please try again.");
                capture('zone not found', { reason: 'no address' });
                setSearching(false);
            }
        } catch {
            setError("Something went wrong. Please try again.");
            setSearching(false);
        }
    };

    const resultTown = result ? TOWNS[result.town] : null;
    const resultZoneName = resultTown ? resultTown.zoneMeta[result.zone].name : null;

    return (
        <>
            <PageHead eyebrow="Zone lookup" title="Find your zone">
                <p className="lede">Enter your Maplewood or South Orange address to see your recycling day, or tap your area on the map.</p>
            </PageHead>

            <div className="page">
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
                    <div className="notice success" role="status">
                        <p className="notice-title">
                            You're in {resultTown.name} ({resultZoneName}), with pickup on {result.zone}s.
                        </p>
                        <p>We've saved this as your zone.</p>
                        <Link className="more" to="/"><span className="label">See your schedule</span> <span className="arrow">→</span></Link>
                    </div>
                )}

                {error && (
                    <div className="notice warn" role="alert">
                        <p>{error}</p>
                    </div>
                )}

                <ZoneMap
                    currentZone={result?.zone ?? null}
                    onZoneSelect={(zone, town) => {
                        setResult({ town, zone });
                        setTownAndZone(town, zone);
                        capture('zone found', {
                            how: 'map',
                            town,
                            zone,
                            town_source: 'saved',
                            has_saved_zone: true,
                        });
                    }}
                    markerPosition={markerPosition}
                />

                <p className="aside">
                    Map boundaries are approximate. If you're near a border, double-check with the official Maplewood or South Orange map.
                </p>
            </div>
        </>
    );
}

export default FindYourZone;
