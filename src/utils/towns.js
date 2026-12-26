export const TOWN_ORDER = ['maplewood', 'south-orange'];

export const TOWNS = {
    maplewood: {
        id: 'maplewood',
        name: 'Maplewood',
        fullName: 'Maplewood, NJ',
        pickupDaysSummary: 'Mon, Tue & Wed pickups',
        zones: ['Monday', 'Tuesday', 'Wednesday'],
        defaultZone: 'Monday',
        zoneMeta: {
            Monday: { name: 'Zone 1 & 2', sub: 'Mondays', shortDay: 'Mon', detail: 'Mondays', night: 'Sunday Night', morning: 'Monday Morning', fileSlug: 'Monday' },
            Tuesday: { name: 'Zone 3 & 4', sub: 'Tuesdays', shortDay: 'Tue', detail: 'Tuesdays', night: 'Monday Night', morning: 'Tuesday Morning', fileSlug: 'Tuesday' },
            Wednesday: { name: 'Zone 5 & 6', sub: 'Wednesdays', shortDay: 'Wed', detail: 'Wednesdays', night: 'Tuesday Night', morning: 'Wednesday Morning', fileSlug: 'Wednesday' },
        },
        guidelines: {
            fibers: [
                'Corrugated cardboard (flattened, no packing materials)',
                'Boxboard (flattened cereal boxes, etc.)',
                'Paper bags',
                'Junk mail (including window envelopes)',
                'Office paper',
                'Newspapers & magazines',
                'Corrugated brown pizza boxes only (no grease, food & liner removed)',
                'Gable-top cartons (orange juice, milk cartons, etc.)',
                'TetraPaks (aseptic broth boxes, shelf-stable milk, juice boxes)',
            ],
            commingled: [
                '#1–7 plastic bottles & containers, with caps',
                'Glass bottles (any color) & jars, with lids',
                'Aluminum cans, pie tins & catering trays',
                'Steel/tin food cans',
            ],
            keepOut: [
                'Anything with food or grease on it',
                'Pizza boxes (other than clean corrugated brown)',
                'Waxed cardboard (produce boxes)',
                'Paper/cardboard egg cartons',
                'Cardboard tubes and packaging padding',
                'Plastics without recycling numbers',
                'Plastic bags & plastic film',
                'Polystyrene foam (Styrofoam)',
                'Batteries, especially lithium',
                'Aerosol cans (under pressure)',
                'Aluminum foil',
                'Electronics',
                'Hoses, ropes & wires',
                'Wood',
                'Stickers',
                'Corks',
                'Clothing',
                'Motor oil containers',
                'Light bulbs',
                'Mirrors & window glass',
                'Ceramic plates, cups & mugs',
                'Food waste',
                'Medical waste',
                'Hazardous waste',
            ],
            footnote: null,
        },
        dpwLabel: 'DPW schedule',
        dpwUrl: 'https://www.maplewoodnj.gov/government/department-of-public-works/recycling-and-waste-disposal',
    },
    'south-orange': {
        id: 'south-orange',
        name: 'South Orange',
        fullName: 'South Orange, NJ',
        pickupDaysSummary: 'Thu & Fri pickups',
        zones: ['Thursday', 'Friday'],
        defaultZone: 'Thursday',
        zoneMeta: {
            Thursday: { name: 'West Side', sub: 'Thursdays', shortDay: 'Thu', detail: 'Thursdays · west of Scotland Rd & Valley St', night: 'Wednesday Night', morning: 'Thursday Morning', fileSlug: 'West' },
            Friday: { name: 'East Side', sub: 'Fridays', shortDay: 'Fri', detail: 'Fridays · Scotland Rd, Valley St & east', night: 'Thursday Night', morning: 'Friday Morning', fileSlug: 'East' },
        },
        guidelines: {
            fibers: [
                'Corrugated cardboard (flattened, no packing materials)',
                'Boxboard (flattened cereal boxes, etc.)',
                'Paper bags',
                'Unsolicited mail (including window envelopes)',
                'Office paper',
                'Newspapers & magazines',
                'Corrugated brown pizza boxes only (no grease, food & liner removed)',
            ],
            commingled: [
                '#1–7 plastic containers & bottles, with caps',
                'Glass bottles & jars, with lids',
                'Aluminum cans, pie tins & catering trays',
                'Steel/tin food cans',
                'Gable-top cartons (juice & milk cartons)',
                'Aseptic packaging (juice boxes, broth boxes, shelf-stable milk)',
            ],
            keepOut: [
                'Anything with food or grease on it',
                'Pizza boxes (other than clean corrugated brown)',
                'Waxed cardboard',
                'Egg cartons',
                'Cardboard tubes and packaging padding',
                'Toilet paper & paper towel rolls',
                'Plastics without recycling numbers',
                'Plastic bags & plastic film*',
                'Polystyrene foam',
                'Batteries, especially lithium*',
                'Aerosol cans (under pressure)',
                'Aluminum foil',
                'Electronics',
                'Hoses, ropes & wires',
                'Wood',
                'Stickers',
                'Corks',
                'Clothing',
                'Motor oil containers',
                'Electrical & mechanical toys',
                'Light bulbs',
                'Mirrors & window glass',
                'Ceramic plates, cups & mugs',
                'Food waste',
                'Medical waste',
                'Hazardous & poisonous waste',
            ],
            footnote: '*Drop boxes for plastic bags/film and lithium batteries are located in select Village buildings. See southorange.org for details.',
        },
        dpwLabel: 'DPW schedule',
        dpwUrl: 'https://www.southorange.org/489/Curbside-Recycling',
    },
};

export function getTownForZone(zone) {
    if (zone === 'Thursday' || zone === 'Friday') return 'south-orange';
    return 'maplewood';
}

export function isValidZone(zone) {
    return TOWN_ORDER.some((id) => TOWNS[id].zones.includes(zone));
}

export function resolveSavedTownZone(savedTown, savedZone) {
    if (savedTown && TOWNS[savedTown]) {
        const zone = savedZone && TOWNS[savedTown].zones.includes(savedZone)
            ? savedZone
            : null;
        return {
            town: savedTown,
            zone,
            hasSavedZone: Boolean(zone),
            townSource: 'saved',
        };
    }
    if (savedZone && isValidZone(savedZone)) {
        return {
            town: getTownForZone(savedZone),
            zone: savedZone,
            hasSavedZone: true,
            townSource: 'saved',
        };
    }
    return {
        town: 'none',
        zone: 'none',
        hasSavedZone: false,
        townSource: 'default',
    };
}

export function getSiteBrand() {
    return {
        name: 'SOMA Recycling',
        domain: 'somarecycling.com',
        isSoma: true,
    };
}
