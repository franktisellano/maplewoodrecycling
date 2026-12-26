import {
    MONDAY_COORDS,
    TUESDAY_COORDS,
    WEDNESDAY_COORDS,
    THURSDAY_COORDS,
    FRIDAY_COORDS,
} from './zoneCoordinates';

export const ZONE_POLYGONS = [
    {
        zone: 'Wednesday',
        town: 'maplewood',
        shortLabel: 'Wed · 5&6',
        labelPoints: [{ pos: [40.7350, -74.2805], text: 'Wed · 5&6' }],
        label: 'Maplewood · Zone 5 & 6 (Wednesdays)',
        color: '#c99150',
        coords: WEDNESDAY_COORDS,
    },
    {
        zone: 'Tuesday',
        town: 'maplewood',
        shortLabel: 'Tue · 3&4',
        labelPoints: [
            { pos: [40.7330, -74.2545], text: 'Tue · 3' },
            { pos: [40.7275, -74.2718], text: 'Tue · 4' },
        ],
        label: 'Maplewood · Zone 3 & 4 (Tuesdays)',
        color: '#5b84a8',
        coords: TUESDAY_COORDS,
    },
    {
        zone: 'Monday',
        town: 'maplewood',
        shortLabel: 'Mon · 1&2',
        labelPoints: [{ pos: [40.7218, -74.2610], text: 'Mon · 1&2' }],
        label: 'Maplewood · Zone 1 & 2 (Mondays)',
        color: '#6b9463',
        coords: MONDAY_COORDS,
    },
    {
        zone: 'Thursday',
        town: 'south-orange',
        shortLabel: 'Thu · West',
        labelPoints: [{ pos: [40.7502, -74.2668], text: 'Thu · West' }],
        label: 'South Orange · West Side (Thursdays)',
        color: '#3b8686',
        coords: THURSDAY_COORDS,
    },
    {
        zone: 'Friday',
        town: 'south-orange',
        shortLabel: 'Fri · East',
        labelPoints: [{ pos: [40.7455, -74.2490], text: 'Fri · East' }],
        label: 'South Orange · East Side (Fridays)',
        color: '#8a78a8',
        coords: FRIDAY_COORDS,
    },
];
