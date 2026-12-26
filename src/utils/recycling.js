export const SCHEDULE_YEAR = 2027;

const YEARS = [2026, 2027];

const DAY_MAP = {
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
};

const TARGET_HOLIDAYS = [
    "New Year's Day",
    "Memorial Day",
    "Independence Day",
    "Labor Day",
    "Thanksgiving",
    "Christmas Day"
];

const UNEXPECTED_DELAYS = [
    { date: "1/26/2026", reason: "Snowstorm" },
    { date: "1/27/2026", reason: "Snowstorm" },
    { date: "1/28/2026", reason: "Snowstorm" },
    { date: "2/23/2026", reason: "Snowstorm" },
    { date: "2/24/2026", reason: "Snowstorm" },
    { date: "2/25/2026", reason: "Snowstorm" },
];

export const ZONE_DISPLAY_NAMES = {
    Monday: "Zone 1 & 2",
    Tuesday: "Zone 3 & 4",
    Wednesday: "Zone 5 & 6",
    Thursday: "West Side",
    Friday: "East Side",
};

export const TYPE_DETAILS = {
    Fibers: "Paper & cardboard",
    Commingled: "Glass, metal & plastic",
};

// --- HELPERS ---

export function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}

// Jan 5, 2026 (Monday) starts as Commingled across both Maplewood and South Orange (F. Basso Jr. route).
function getWeekTypeForMonday(mondayDate) {
    const ms = Date.UTC(mondayDate.getFullYear(), mondayDate.getMonth(), mondayDate.getDate()) - Date.UTC(2026, 0, 5);
    const weeks = Math.round(ms / (7 * 86400000));
    return ((weeks % 2) + 2) % 2 === 0 ? "Commingled" : "Fibers";
}

export function getHolidayName(date) {
    const month = date.getMonth();
    const day = date.getDate();
    const dow = date.getDay();

    if (month === 0 && day === 1) return "New Year's Day";
    if (month === 6 && day === 4) return "Independence Day";
    if (month === 11 && day === 25) return "Christmas Day";
    if (month === 4 && dow === 1 && day > 24) return "Memorial Day";
    if (month === 8 && dow === 1 && day <= 7) return "Labor Day";
    if (month === 10 && dow === 4 && day >= 22 && day <= 28) return "Thanksgiving";
    return null;
}

/**
 * Checks whether a target holiday shifts a pickup day back by one day.
 * Holidays cascade strictly within the same town's pickup block:
 *   Maplewood: Mon–Wed (block starts Mon = 1)
 *   South Orange: Thu–Fri (block starts Thu = 4)
 */
export function getHolidayDelayForPickup(scheduledPickupDate, pickupDayIndex) {
    const blockStartDay = pickupDayIndex <= 3 ? 1 : 4;
    for (let offset = pickupDayIndex - blockStartDay; offset >= 0; offset--) {
        const candidate = addDays(scheduledPickupDate, -offset);
        const holidayName = getHolidayName(candidate);
        if (holidayName && TARGET_HOLIDAYS.includes(holidayName)) {
            return holidayName;
        }
    }
    return null;
}

export function getUnexpectedDelay(date) {
    const dateStr = `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
    const match = UNEXPECTED_DELAYS.find(d => d.date === dateStr);
    return match ? match.reason : null;
}

export function formatDateDisplay(date) {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

// Accepts "HH:MM" 24h format
export function formatTimeForCSV(timeStr) {
    const [hourStr, minStr] = timeStr.split(':');
    let hour = parseInt(hourStr);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12;
    hour = hour ? hour : 12;
    return `${hour}:${minStr} ${ampm}`;
}

export function formatDateCSV(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Gets banner info if there's an upcoming delayed pickup within 4 days.
 * Shows for 4 days leading up to and including the rescheduled pickup day.
 * @param {string} zoneDayName - "Monday".."Friday"
 * @returns {object|null} Banner info or null if no banner needed
 */
export function getPickupBannerInfo(zoneDayName) {
    const pickupDayIndex = DAY_MAP[zoneDayName];
    if (!pickupDayIndex) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const zoneName = ZONE_DISPLAY_NAMES[zoneDayName];

    let normalPickupDate = new Date(today);
    while (normalPickupDate.getDay() !== pickupDayIndex) {
        normalPickupDate = addDays(normalPickupDate, 1);
    }

    let recentPickupDate = new Date(today);
    while (recentPickupDate.getDay() !== pickupDayIndex) {
        recentPickupDate = addDays(recentPickupDate, -1);
    }

    for (const checkDate of [recentPickupDate, normalPickupDate]) {
        const holidayDelay = getHolidayDelayForPickup(checkDate, pickupDayIndex);
        const unexpectedDelay = getUnexpectedDelay(checkDate);

        if (holidayDelay || unexpectedDelay) {
            const reason = unexpectedDelay || holidayDelay;
            const rescheduledDate = addDays(checkDate, 1);

            const daysUntilPickup = Math.round((rescheduledDate - today) / (1000 * 60 * 60 * 24));

            if (daysUntilPickup >= 0 && daysUntilPickup <= 3) {
                return {
                    zoneName,
                    originalDate: checkDate,
                    newDate: rescheduledDate,
                    reason
                };
            }
        }
    }

    return null;
}

// --- CORE LOGIC ---

/**
 * Generates the full schedule list for a given zone day and year.
 * Includes every pickup whose scheduled (pre-delay) date falls inside `year`.
 * @param {string} zoneDayName - "Monday".."Friday"
 * @param {number} [year=SCHEDULE_YEAR] - Schedule year
 * @returns {Array} Array of week objects
 */
export function generateScheduleData(zoneDayName, year = SCHEDULE_YEAR) {
    const pickupDayIndex = DAY_MAP[zoneDayName];
    if (!pickupDayIndex || !YEARS.includes(year)) return [];

    const weeks = [];
    const jan1 = new Date(year, 0, 1);
    const dec31 = new Date(year, 11, 31);

    // Start at the Monday on or before Jan 1 so Thu/Fri pickups in the partial opening week are included.
    const dow = jan1.getDay();
    const diffToMonday = dow === 0 ? -6 : 1 - dow;
    let iteratorDate = addDays(jan1, diffToMonday);

    while (iteratorDate <= dec31) {
        const scheduledPickupDate = addDays(iteratorDate, pickupDayIndex - 1);
        if (scheduledPickupDate.getFullYear() === year) {
            const holidayDelay = getHolidayDelayForPickup(scheduledPickupDate, pickupDayIndex);
            const unexpectedDelay = getUnexpectedDelay(scheduledPickupDate);
            let finalPickupDate = scheduledPickupDate;
            let isDelayed = false;
            let delayReason = null;

            if (holidayDelay) {
                isDelayed = true;
                delayReason = holidayDelay;
                finalPickupDate = addDays(scheduledPickupDate, 1);
            } else if (unexpectedDelay) {
                isDelayed = true;
                delayReason = unexpectedDelay;
                finalPickupDate = addDays(scheduledPickupDate, 1);
            }

            weeks.push({
                pickupDate: finalPickupDate,
                type: getWeekTypeForMonday(iteratorDate),
                isDelayed,
                holidayName: holidayDelay,
                delayReason,
            });
        }

        iteratorDate = addDays(iteratorDate, 7);
    }

    return weeks;
}

/**
 * Generates the combined schedule across all configured years in chronological order.
 * @param {string} zoneDayName - "Monday".."Friday"
 * @returns {Array} Array of week objects
 */
export function generateCombinedScheduleData(zoneDayName) {
    return YEARS.flatMap(year => generateScheduleData(zoneDayName, year));
}
