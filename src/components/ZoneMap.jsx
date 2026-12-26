import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Polygon, Tooltip, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
    MONDAY_COORDS,
    TUESDAY_COORDS,
    WEDNESDAY_COORDS,
    THURSDAY_COORDS,
    FRIDAY_COORDS,
    SOMA_MAP_CENTER,
} from '../utils/zoneCoordinates';

// Fix for default marker icons in React-Leaflet/Vite
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

function MapController({ markerPosition }) {
    const map = useMap();
    useEffect(() => {
        if (markerPosition) {
            map.flyTo(markerPosition, 15);
        }
    }, [markerPosition, map]);
    return null;
}

const POLYGONS = [
    { zone: 'Wednesday', town: 'maplewood', label: 'Maplewood · Zone 5 & 6 (Wednesday)', color: '#c99b62', coords: WEDNESDAY_COORDS },
    { zone: 'Tuesday', town: 'maplewood', label: 'Maplewood · Zone 3 & 4 (Tuesday)', color: '#6f93ad', coords: TUESDAY_COORDS },
    { zone: 'Monday', town: 'maplewood', label: 'Maplewood · Zone 1 & 2 (Monday)', color: '#7f9f78', coords: MONDAY_COORDS },
    { zone: 'Thursday', town: 'south-orange', label: 'South Orange · West Side (Thursday)', color: '#7fa39c', coords: THURSDAY_COORDS },
    { zone: 'Friday', town: 'south-orange', label: 'South Orange · East Side (Friday)', color: '#9a8eb0', coords: FRIDAY_COORDS },
];

function ZoneMap({ onZoneSelect, currentZone, markerPosition }) {
    const zoneStyle = (color, isSelected) => ({
        fillColor: color,
        weight: isSelected ? 3 : 1,
        opacity: 1,
        color: isSelected ? '#2f3a33' : '#f8f3e8',
        dashArray: isSelected ? '' : '3',
        fillOpacity: isSelected ? 0.72 : 0.42
    });

    return (
        <div className="zone-map">
            <MapContainer center={SOMA_MAP_CENTER} zoom={12} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {POLYGONS.map(({ zone, town, label, color, coords }) => (
                    <Polygon
                        key={zone}
                        positions={coords}
                        pathOptions={zoneStyle(color, currentZone === zone)}
                        eventHandlers={{
                            click: () => onZoneSelect && onZoneSelect(zone, town),
                            mouseover: (e) => { e.target.setStyle({ fillOpacity: 0.72 }); },
                            mouseout: (e) => { e.target.setStyle({ fillOpacity: currentZone === zone ? 0.72 : 0.42 }); }
                        }}
                    >
                        <Tooltip sticky>{label}</Tooltip>
                    </Polygon>
                ))}

                {markerPosition && <Marker position={markerPosition} />}

                <MapController markerPosition={markerPosition} />
            </MapContainer>
        </div>
    );
}

export default ZoneMap;
