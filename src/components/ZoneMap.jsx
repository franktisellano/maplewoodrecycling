import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polygon, CircleMarker, Tooltip, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SOMA_MAP_CENTER } from '../utils/zoneCoordinates';
import { ZONE_POLYGONS } from '../utils/zonePolygons';

// Fix for default marker icons in React-Leaflet/Vite
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

const ALL_ZONE_BOUNDS = L.latLngBounds(ZONE_POLYGONS.flatMap((p) => p.coords));

function MapController({ markerPosition, previewZone }) {
    const map = useMap();

    // Fit map cleanly to the 5 SOMA zones on initial load so zones fill the viewport.
    useEffect(() => {
        map.fitBounds(ALL_ZONE_BOUNDS, { padding: [22, 22], maxZoom: 13 });
    }, [map]);

    useEffect(() => {
        if (markerPosition) {
            map.flyTo(markerPosition, 15);
        }
    }, [markerPosition, map]);

    useEffect(() => {
        if (!previewZone) return;
        const match = ZONE_POLYGONS.find((p) => p.zone === previewZone);
        if (match) {
            map.fitBounds(L.latLngBounds(match.coords), { padding: [36, 36], maxZoom: 14 });
        }
    }, [previewZone, map]);

    return null;
}

function ZoneMap({ onZoneSelect, currentZone, previewZone, markerPosition }) {
    const [tileFailed, setTileFailed] = useState(false);

    const zoneStyle = (color, isSelected) => ({
        fillColor: color,
        weight: isSelected ? 3 : 1.5,
        opacity: 1,
        color: isSelected ? '#2f3a33' : '#f8f3e8',
        dashArray: isSelected ? '' : '3',
        fillOpacity: isSelected ? 0.68 : 0.44,
    });

    return (
        <div className="zone-map-wrap">
            <div className="zone-map">
                <MapContainer
                    center={SOMA_MAP_CENTER}
                    zoom={13}
                    scrollWheelZoom={false}
                    style={{ height: '100%', width: '100%' }}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        eventHandlers={{
                            tileload: () => setTileFailed(false),
                            tileerror: () => setTileFailed(true),
                        }}
                    />

                    {ZONE_POLYGONS.map(({ zone, town, color, coords }) => {
                        const isSelected = (previewZone || currentZone) === zone;
                        return (
                            <Polygon
                                key={zone}
                                positions={coords}
                                pathOptions={zoneStyle(color, isSelected)}
                                eventHandlers={{
                                    click: () => onZoneSelect && onZoneSelect(zone, town),
                                    mouseover: (e) => { e.target.setStyle({ fillOpacity: 0.68 }); },
                                    mouseout: (e) => { e.target.setStyle({ fillOpacity: isSelected ? 0.68 : 0.44 }); },
                                }}
                            />
                        );
                    })}

                    {ZONE_POLYGONS.flatMap(({ zone, labelPoints }) =>
                        labelPoints.map(({ pos, text }) => (
                            <CircleMarker
                                key={`${zone}-${text}`}
                                center={pos}
                                radius={0}
                                opacity={0}
                                fillOpacity={0}
                                interactive={false}
                            >
                                <Tooltip permanent direction="center" className="zone-map-label">
                                    {text}
                                </Tooltip>
                            </CircleMarker>
                        ))
                    )}

                    {markerPosition && <Marker position={markerPosition} />}

                    <MapController markerPosition={markerPosition} previewZone={previewZone} />
                </MapContainer>
            </div>
            {tileFailed && (
                <p className="map-tile-fallback" role="status">
                    Street map tiles didn&rsquo;t load &mdash; you can still search your address above or select a zone below.
                </p>
            )}
        </div>
    );
}

export default ZoneMap;
