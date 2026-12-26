export default async (request, context) => {
    const host = (request.headers.get('host') || new URL(request.url).hostname).toLowerCase();
    if (!host.includes('somarecycling')) {
        return;
    }

    const response = await context.next();
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) {
        return response;
    }

    let html = await response.text();
    const swaps = [
        [
            '<title>Maplewood Recycling</title>',
            '<title>SOMA Recycling</title>',
        ],
        [
            'content="Maplewood, NJ 2027 curbside recycling schedule, dual-stream guidelines, zone lookup map, and Google or Apple Calendar reminders."',
            'content="Maplewood &amp; South Orange, NJ 2027 curbside recycling schedule, dual-stream guidelines, zone lookup map, and Google or Apple Calendar reminders."',
        ],
        [
            'property="og:url" content="https://maplewoodrecycling.com/"',
            'property="og:url" content="https://somarecycling.com/"',
        ],
        [
            'property="og:site_name" content="Maplewood Recycling"',
            'property="og:site_name" content="SOMA Recycling"',
        ],
        [
            'property="og:title" content="Maplewood Recycling — 2027 Schedule &amp; Reminders"',
            'property="og:title" content="SOMA Recycling — 2027 Schedule &amp; Reminders"',
        ],
        [
            'property="og:description" content="Check your zone\'s 2027 Fibers vs. Commingled schedule, guidelines, and add the whole year to Google or Apple Calendar."',
            'property="og:description" content="2027 recycling schedules, guidelines, and calendar reminders for Maplewood &amp; South Orange, NJ."',
        ],
        [
            'property="og:image" content="https://maplewoodrecycling.com/og-image.png"',
            'property="og:image" content="https://somarecycling.com/og-image-soma.png"',
        ],
        [
            'name="twitter:title" content="Maplewood Recycling — 2027 Schedule &amp; Reminders"',
            'name="twitter:title" content="SOMA Recycling — 2027 Schedule &amp; Reminders"',
        ],
        [
            'name="twitter:description" content="Check your zone\'s 2027 Fibers vs. Commingled schedule, guidelines, and add the whole year to Google or Apple Calendar."',
            'name="twitter:description" content="2027 recycling schedules, guidelines, and calendar reminders for Maplewood &amp; South Orange, NJ."',
        ],
        [
            'name="twitter:image" content="https://maplewoodrecycling.com/og-image.png"',
            'name="twitter:image" content="https://somarecycling.com/og-image-soma.png"',
        ],
    ];

    for (const [from, to] of swaps) {
        html = html.replace(from, to);
    }

    const headers = new Headers(response.headers);
    headers.delete('content-length');
    return new Response(html, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
};

export const config = {
    path: ['/', '/guidelines', '/reminders', '/find-zone'],
    onError: 'bypass',
};
