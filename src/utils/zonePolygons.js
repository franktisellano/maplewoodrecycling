import {
    MONDAY_COORDS,
    TUESDAY_COORDS,
    WEDNESDAY_COORDS,
    THURSDAY_COORDS,
    FRIDAY_COORDS,
} from './zoneCoordinates';

export const ZONE_POLYGONS = [
    { zone: 'Wednesday', town: 'maplewood', shortLabel: 'Wed · 5&6', label: 'Maplewood · Zone 5 & 6 (Wednesdays)', color: '#c99150', coords: WEDNESDAY_COORDS },
    { zone: 'Tuesday', town: 'maplewood', shortLabel: 'Tue · 3&4', label: 'Maplewood · Zone 3 & 4 (Tuesdays)', color: '#5b84a8', coords: TUESDAY_COORDS },
    { zone: 'Monday', town: 'maplewood', shortLabel: 'Mon · 1&2', label: 'Maplewood · Zone 1 & 2 (Mondays)', color: '#6b9463', coords: MONDAY_COORDS },
    { zone: 'Thursday', town: 'south-orange', shortLabel: 'Thu · West', label: 'South Orange · West Side (Thursdays)', color: '#3b8686', coords: THURSDAY_COORDS },
    { zone: 'Friday', town: 'south-orange', shortLabel: 'Fri · East', label: 'South Orange · East Side (Fridays)', color: '#8a78a8', coords: FRIDAY_COORDS },
];
