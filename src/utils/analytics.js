import posthog from 'posthog-js';
import { getCookie } from './cookies';
import { TOWNS, resolveSavedTownZone } from './towns';

/**
 * Usage counts with PostHog's standard web SDK, into the SOMA Labs project that every product reports to.
 * Page views, sessions and bot filtering come from the SDK. We add which product this is, which channel
 * and domain (so test visits never count as real ones and dual domains stay distinct), and the visitor's
 * saved pickup zone/town alongside whether they chose one. No location: GeoIP is off.
 * Nothing is sent when the browser asks not to be tracked (Do Not Track or Global Privacy Control).
 */

// The project's public capture key: it can only send events, not read them.
const projectKey = 'phc_BUUkwj9RybgAcwDuNtNnjqVH8kLAbMAgj3VShEFmkmkb';

const PROD_HOSTS = new Set([
    'maplewoodrecycling.com',
    'www.maplewoodrecycling.com',
    'somarecycling.com',
    'www.somarecycling.com',
]);

/** Which visits count: the real sites, Netlify's deploy previews, or a machine running `npm run dev`. */
export function getChannel(hostname = location.hostname) {
    const host = (hostname || '').toLowerCase();
    if (PROD_HOSTS.has(host)) return 'prod';
    if (host.endsWith('.netlify.app')) return 'preview';
    return 'dev';
}

/** Normalized domain without a leading `www.`, so apex and www visits group cleanly. */
export function getSiteDomain(hostname = location.hostname) {
    const host = (hostname || '').toLowerCase().replace(/^www\./, '');
    return host || 'unknown';
}

let lastSyncedLocation = null;

function normalizeLocation(override) {
    const validTown = override.town && TOWNS[override.town] ? override.town : 'none';
    const validZone = validTown !== 'none' && override.zone && TOWNS[validTown].zones.includes(override.zone)
        ? override.zone
        : 'none';
    const townSource = validTown !== 'none' && override.townSource === 'saved' ? 'saved' : 'default';
    return {
        town: validTown,
        zone: validZone,
        town_source: townSource,
        has_saved_zone: Boolean(validZone !== 'none' && override.hasSavedZone),
    };
}

function getLocationProperties() {
    const saved = resolveSavedTownZone(getCookie('recycling_town'), getCookie('recycling_zone'));
    if (saved.town !== 'none') {
        return {
            town: saved.town,
            zone: saved.zone ?? 'none',
            town_source: saved.townSource,
            has_saved_zone: saved.hasSavedZone,
        };
    }

    if (lastSyncedLocation) {
        return lastSyncedLocation;
    }

    return {
        town: 'none',
        zone: 'none',
        town_source: 'default',
        has_saved_zone: false,
    };
}

function buildSuperProperties(locationProps = getLocationProperties()) {
    const hostname = (location.hostname || '').toLowerCase() || 'unknown';
    return {
        product: 'recycling',
        channel: getChannel(hostname),
        site_domain: getSiteDomain(hostname),
        hostname,
        ...locationProps,
        $geoip_disable: true,
    };
}

posthog.init(projectKey, {
    api_host: 'https://us.i.posthog.com',
    defaults: '2026-05-30',
    respect_dnt: true,
    loaded: (ph) => ph.register(buildSuperProperties()),
});

/** Keep PostHog super properties immediately aligned with town/zone changes before pageviews or events fire. */
export function syncLocation(locationOverride) {
    if (locationOverride) {
        lastSyncedLocation = normalizeLocation(locationOverride);
        posthog.register(buildSuperProperties(lastSyncedLocation));
        return;
    }
    posthog.register(buildSuperProperties());
}

/** One of our own events, like "zone found", alongside PostHog's automatic page views. */
export function capture(event, properties = {}) {
    posthog.register(buildSuperProperties());
    posthog.capture(event, properties);
}
