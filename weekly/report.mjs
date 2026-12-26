// Pure, deterministic calculation. Only structured call outcomes are consumed.
// One item represents a complete weekly batch, including any late revisions.
export function weeklyReport({locationId, zone, monday, events}) {
  if (!locationId || !zone || !Array.isArray(events) || !/^\d{4}-\d{2}-\d{2}$/.test(monday)) {
    throw new TypeError('Expected location, time zone, Monday date and events');
  }
  const start = new Date(monday + 'T00:00:00Z');
  if (start.getUTCDay() !== 1 || start.toISOString().slice(0,10) !== monday) {
    throw new TypeError('Week start must be a Monday');
  }
  const end = new Date(start.getTime() + 7 * 86400000).toISOString().slice(0,10);
  const localDay = new Intl.DateTimeFormat('en-CA', {
    timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'
  });
  const calendarDay = iso => {
    if (typeof iso !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(iso)) return null;
    const date = new Date(iso);
    if (!Number.isFinite(date.getTime())) return null;
    const parts = Object.fromEntries(localDay.formatToParts(date).map(x => [x.type,x.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  };
  const reasons = ['no_slot','price','outside_area','customer_declined','unknown'];
  const losses = Object.fromEntries(reasons.map(key => [key,0]));
  const calls = new Map();
  let excluded = 0, invalid = 0, repeats = 0;
  for (const event of events) {
    if (!event || !event.locationId) { invalid++; continue; }
    if (event.locationId !== locationId) { excluded++; continue; }
    const day = calendarDay(event.startedAt);
    if (!day || typeof event.callId !== 'string' || !event.callId.trim() ||
        !Number.isSafeInteger(event.revision) || event.revision < 1) {
      invalid++;
      continue;
    }
    if (day < monday || day >= end) { excluded++; continue; }
    const existing = calls.get(event.callId);
    if (existing) repeats++;
    if (existing && existing.revision > event.revision) continue;
    const record = {
      revision:event.revision, intent:event.intent, outcome:event.outcome,
      reason:reasons.includes(event.reason) ? event.reason : 'unknown'
    };
    if (existing && existing.revision === event.revision) {
      if (JSON.stringify(existing) !== JSON.stringify(record)) calls.set(event.callId,{revision:event.revision});
    } else {
      calls.set(event.callId,record);
    }
  }
  let qualified = 0, booked = 0, notBooked = 0, pending = 0, other = 0, uncertain = 0;
  for (const call of calls.values()) {
    if (['vendor','existing_job','wrong_number'].includes(call.intent)) { other++; continue; }
    if (call.intent !== 'new_job') { uncertain++; continue; }
    qualified++;
    if (call.outcome === 'confirmed') booked++;
    else if (call.outcome === 'declined') { notBooked++; losses[call.reason]++; }
    else pending++;
  }
  const rate = qualified ? Math.round(100 * booked / qualified) : null;
  const labels = {
    no_slot:'no slot', price:'price', outside_area:'outside service area',
    customer_declined:'customer declined', unknown:'reason missing'
  };
  const why = reasons.filter(r => losses[r]).map(r => losses[r] + ' ' + labels[r]).join(', ');
  const summary = [
    calls.size + ' calls · ' + qualified + ' new job enquiries · ' + booked + ' confirmed bookings',
    notBooked + ' unbooked' + (why ? ' (' + why + ')' : '') + ' · ' + pending + ' waiting on confirmation',
    other + ' other calls · ' + uncertain + ' unclear classifications · ' + invalid + ' invalid rows'
  ].join('\n');
  return { monday, exclusiveEnd:end, zone, received:events.length, excluded, invalid, repeats,
    unique:calls.size, qualified, booked, notBooked, pending, other, uncertain, rate, losses, summary };
}

export function demoBatch(mode='revised') {
  const locationId = 'shop-a';
  const base = [
    ['A','new_job','confirmed'], ['B','new_job','confirmed'], ['C','new_job','confirmed'],
    ['D','new_job','declined','no_slot'], ['E','new_job','declined','price'],
    ['F','new_job','pending'], ['G','existing_job'], ['H','vendor']
  ];
  const events = base.map(([callId,intent,outcome,reason],index) => ({
    callId, locationId, startedAt:'2026-12-' + String(index+14) + 'T14:00:00Z', revision:1, intent, outcome, reason
  }));
  events[7].startedAt = '2026-12-21T04:59:59Z'; // Sunday evening in Atlanta.
  events.push({...events[0],callId:'X',locationId:'shop-b'}, {...events[0],callId:'Y',startedAt:'2026-12-21T05:00:00Z'});
  if (mode !== 'initial') events.push({...events[0]},{...events[4]});
  if (mode === 'revised') events.push({...events[5],revision:2,outcome:'confirmed'},{...events[5]});
  return { locationId, zone:'America/New_York', monday:'2026-12-14', events };
}
