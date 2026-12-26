export function formatICSDate(date) {
    if (!date) return '';
    return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

/**
 * Generates an ICS file content string from a list of events.
 * @param {Array} events - Array of event objects { start, end, summary, description, location }
 * @param {Object} [options] - Optional calendar name and UID domain
 * @returns {string} ICS file content
 */
export function generateICS(events, { calName = 'SOMA Recycling', domain = 'somarecycling.com' } = {}) {
    const header = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        `PRODID:-//${calName}//NONSGML v1.0//EN`,
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        `X-WR-CALNAME:${calName}`,
        'X-WR-TIMEZONE:America/New_York', // Simplified, usually handled by client
    ].join('\r\n');

    const footer = '\r\nEND:VCALENDAR';

    const eventStrings = events.map(event => {
        return [
            'BEGIN:VEVENT',
            `UID:${Date.now()}_${Math.random().toString(36).substr(2, 9)}@${domain}`,
            `DTSTAMP:${formatICSDate(new Date())}`,
            `DTSTART:${formatICSDate(event.start)}`,
            `DTEND:${formatICSDate(event.end)}`,
            `SUMMARY:${event.summary}`,
            `DESCRIPTION:${event.description || ''}`,
            'BEGIN:VALARM',
            'TRIGGER:PT0M',
            'ACTION:DISPLAY',
            `DESCRIPTION:${event.summary}`,
            'END:VALARM',
            'END:VEVENT'
        ].join('\r\n');
    });

    return header + '\r\n' + eventStrings.join('\r\n') + footer;
}
