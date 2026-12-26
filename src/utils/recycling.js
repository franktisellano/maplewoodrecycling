export const SCHEDULE_YEAR = 2027;

const YEAR_SCHEDULES = {
    2026: { firstWeekType: "Commingled" }, // Jan 5, 2026 = Commingled; ends Dec 28–30 Fibers
    2027: { firstWeekType: "Commingled" }, // Jan 4, 2027 = Commingled; ends Dec 27–29 Fibers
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
    "Monday": "Zone 1 & 2",
    "Tuesday": "Zone 3 & 4",
    "Wednesday": "Zone 5 & 6"
};

export const TYPE_DETAILS = {
    "Fibers": "Paper & cardboard",
    "Commingled": "Glass, metal & plastic"
};

// --- HELPERS ---

export function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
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

export function getHolidayDelayForPickup(scheduledPickupDate, pickupDayIndex) {
    for (let offset = pickupDayIndex - 1; offset >= 0; offset--) {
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
 * @param {string} zoneDayName - "Monday", "Tuesday", or "Wednesday"
 * @returns {object|null} Banner info or null if no banner needed
 */
export function getPickupBannerInfo(zoneDayName) {
    const dayMap = { "Monday": 1, "Tuesday": 2, "Wednesday": 3 };
    const pickupDayIndex = dayMap[zoneDayName];
    if (!pickupDayIndex) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const zoneName = ZONE_DISPLAY_NAMES[zoneDayName];

    // Find the next normal pickup day for this zone (this week or next)
    let normalPickupDate = new Date(today);
    while (normalPickupDate.getDay() !== pickupDayIndex) {
        normalPickupDate = addDays(normalPickupDate, 1);
    }

    // If today is past the pickup day this week, check this week's pickup day too
    // by also checking the most recent pickup day (could be today or earlier this week)
    let recentPickupDate = new Date(today);
    while (recentPickupDate.getDay() !== pickupDayIndex) {
        recentPickupDate = addDays(recentPickupDate, -1);
    }

    // Check both the recent and upcoming pickup dates for delays
    for (const checkDate of [recentPickupDate, normalPickupDate]) {
        const holidayDelay = getHolidayDelayForPickup(checkDate, pickupDayIndex);
        const unexpectedDelay = getUnexpectedDelay(checkDate);

        if (holidayDelay || unexpectedDelay) {
            const reason = unexpectedDelay || holidayDelay;
            const rescheduledDate = addDays(checkDate, 1);

            // Show banner for 4 days leading up to and including the rescheduled pickup day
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
 * @param {string} zoneDayName - "Monday", "Tuesday", or "Wednesday"
 * @param {number} [year=SCHEDULE_YEAR] - Schedule year
 * @returns {Array} Array of week objects
 */
export function generateScheduleData(zoneDayName, year = SCHEDULE_YEAR) {
    const dayMap = { "Monday": 1, "Tuesday": 2, "Wednesday": 3 };
    const pickupDayIndex = dayMap[zoneDayName];

    if (!pickupDayIndex || !YEAR_SCHEDULES[year]) return [];

    const weeks = [];

    // Determine Start Date (First Monday of Year)
    let firstMonday = new Date(year, 0, 1);
    while (firstMonday.getDay() !== 1) {
        firstMonday = addDays(firstMonday, 1);
    }

    let currentWeekType = YEAR_SCHEDULES[year].firstWeekType;
    let iteratorDate = new Date(firstMonday);

    while (iteratorDate.getFullYear() === year) {
        let scheduledPickupDate = addDays(iteratorDate, pickupDayIndex - 1);
        let holidayDelay = getHolidayDelayForPickup(scheduledPickupDate, pickupDayIndex);
        let unexpectedDelay = getUnexpectedDelay(scheduledPickupDate);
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
            type: currentWeekType,
            isDelayed: isDelayed,
            holidayName: holidayDelay,
            delayReason: delayReason
        });

        // Iterate
        iteratorDate = addDays(iteratorDate, 7);
        currentWeekType = (currentWeekType === "Commingled") ? "Fibers" : "Commingled";
    }

    return weeks;
}

/**
 * Generates the combined schedule across all configured years in chronological order.
 * @param {string} zoneDayName - "Monday", "Tuesday", or "Wednesday"
 * @returns {Array} Array of week objects
 */
export function generateCombinedScheduleData(zoneDayName) {
    return Object.keys(YEAR_SCHEDULES)
        .map(Number)
        .sort((a, b) => a - b)
        .flatMap(year => generateScheduleData(zoneDayName, year));
}
