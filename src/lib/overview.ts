import { campaignFor, dateKey, eventNames, voucherStatus, type State } from './model';
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dayMs = 86400000;
const rate = (numerator: number, denominator: number) =>
  denominator ? Math.round((numerator / denominator) * 1000) / 10 : 0;

// Synthetic history is seeded relative to the day the workspace was created. Roll it forward so
// it always ends yesterday; otherwise the trend shows empty days that read like an outage.
function rollingHistory(history: State['history']) {
  const latest = history.reduce((max, h) => (h.date > max ? h.date : max), '');
  if (!latest) return history;
  const shift = Math.round((Date.parse(dateKey(Date.now() - dayMs)) - Date.parse(latest)) / dayMs);
  if (shift <= 0) return history;
  return history.map((h) => ({ ...h, date: dateKey(Date.parse(h.date) + shift * dayMs) }));
}

export function overview(state: State, store: string, days: number, liveOnly: boolean) {
  const today = dateKey(Date.now());
  const since = dateKey(Date.now() - (days - 1) * dayMs);
  const match = (storeId: string) => !store || storeId === store;
  const activeCampaign = state.stores.map((s) => ({
    store: s.id,
    campaign: campaignFor(state.campaigns, s.id)?.id,
  }));
  const events = state.events.filter((e) => match(e.store) && dateKey(Date.parse(e.at)) >= since);
  const sessions = state.sessions.filter(
    (s) => s.connected && match(s.store) && dateKey(Date.parse(s.connected)) >= since,
  );
  const rolled = liveOnly ? [] : rollingHistory(state.history);
  const sample = liveOnly
    ? []
    : rolled.filter((h) => match(h.store) && h.date >= since && h.date <= today);
  const previous = liveOnly
    ? []
    : rolled.filter(
        (h) =>
          match(h.store) && h.date < since && h.date >= dateKey(Date.now() - (2 * days - 1) * dayMs),
      );
  const count = (type: keyof typeof eventNames) => events.filter((e) => e.type === type).length;
  const seedSum = (
    key:
      | 'users'
      | 'newUsers'
      | 'impressions'
      | 'engagement'
      | 'claimed'
      | 'redeemed'
      | 'completed'
      | 'qr'
      | 'voucher'
      | 'direct',
  ) => sample.reduce((n, row) => n + row[key], 0);
  const first = new Map<string, string>();
  for (const session of state.sessions
    .filter((s) => s.connected && s.visitor)
    .sort((a, b) => a.connected!.localeCompare(b.connected!)))
    if (!first.has(session.visitor!)) first.set(session.visitor!, session.id);
  const sampleUsers = seedSum('users');
  const visitors = new Set(sessions.map((s) => s.visitor)).size;
  const newSessions = sessions.filter((s) => first.get(s.visitor!) === s.id).length;
  const redeemed = seedSum('redeemed') + count('voucher_redeemed');
  const claimed = seedSum('claimed') + count('voucher_claimed');
  const impressions = seedSum('impressions') + count('campaign_impression');
  const engagement = seedSum('engagement') + count('game_completed');
  const completed = seedSum('completed') + count('video_completed');
  const durationSessions = sessions.filter((s) => s.ended);
  const seconds = Math.round(
    (sample.reduce((sum, h) => sum + h.average * h.users, 0) +
      durationSessions.reduce(
        (sum, s) => sum + (Date.parse(s.ended!) - Date.parse(s.connected!)) / 1000,
        0,
      )) /
      (sampleUsers + durationSessions.length || 1),
  );
  const active = sessions.filter(
    (s) => !s.ended && Date.now() - Date.parse(s.connected!) < 30 * 60000,
  ).length;
  const users = sampleUsers + visitors;
  const newUsers = seedSum('newUsers') + newSessions;
  const trend = Array.from({ length: liveOnly ? days : days - 1 }, (_, index) => {
    const date = dateKey(Date.now() - (days - 1 - index) * dayMs);
    const hs = sample.filter((h) => h.date === date);
    const ss = sessions.filter((s) => dateKey(Date.parse(s.connected!)) === date);
    return {
      date,
      label: new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
        new Date(date),
      ),
      users: hs.reduce((n, h) => n + h.users, 0) + new Set(ss.map((s) => s.visitor)).size,
      newUsers:
        hs.reduce((n, h) => n + h.newUsers, 0) + ss.filter((s) => first.get(s.visitor!) === s.id).length,
      impressions:
        hs.reduce((n, h) => n + h.impressions, 0) +
        events.filter((e) => e.type === 'campaign_impression' && dateKey(Date.parse(e.at)) === date)
          .length,
      // Same weekday position one period earlier, drawn as a dashed comparison line.
      previousUsers: previous.length
        ? previous
            .filter((h) => h.date === dateKey(Date.parse(date) - days * dayMs))
            .reduce((n, h) => n + h.users, 0)
        : undefined,
    };
  });
  const weekday = weekdays.map((day, index) => {
    const rows = trend.filter((row) => (new Date(row.date).getUTCDay() + 6) % 7 === index);
    return {
      day,
      value: rows.length ? Math.round(rows.reduce((n, row) => n + row.users, 0) / rows.length) : 0,
    };
  });
  const previousSum = (key: 'users' | 'impressions' | 'claimed' | 'redeemed') =>
    previous.reduce((n, h) => n + h[key], 0);
  const campaigns = state.campaigns
    .filter((c) => !c.removed)
    .map((c) => {
      const history = sample.filter((h) => h.campaign === c.id);
      const cs = events.filter((e) => e.campaign === c.id);
      const campaignImpressions =
        history.reduce((n, h) => n + h.impressions, 0) +
        cs.filter((e) => e.type === 'campaign_impression').length;
      const engagements =
        history.reduce((n, h) => n + h.engagement, 0) +
        cs.filter((e) => e.type === 'game_completed').length;
      const count = (type: 'voucher_claimed' | 'voucher_redeemed') =>
        cs.filter((e) => e.type === type).length;
      const claimedHere = history.reduce((n, h) => n + h.claimed, 0) + count('voucher_claimed');
      const redeemedHere = history.reduce((n, h) => n + h.redeemed, 0) + count('voucher_redeemed');
      return {
        id: c.id,
        name: c.name,
        sponsor: c.sponsor,
        sponsorName: state.sponsors.find((s) => s.id === c.sponsor)?.name ?? '',
        game: c.game,
        status: c.status,
        impressions: campaignImpressions,
        engagement: engagements,
        rate: rate(engagements, campaignImpressions),
        claimed: claimedHere,
        redeemed: redeemedHere,
      };
    })
    .sort((a, b) => b.impressions - a.impressions);
  const stores = state.stores
    .filter((s) => match(s.id))
    .map((s) => {
      const rows = sample.filter((h) => h.store === s.id);
      const sum = (key: 'users' | 'impressions' | 'claimed' | 'redeemed') =>
        rows.reduce((n, h) => n + h[key], 0);
      const live = (type: keyof typeof eventNames) =>
        events.filter((e) => e.type === type && e.store === s.id).length;
      const claimedHere = sum('claimed') + live('voucher_claimed');
      const redeemedHere = sum('redeemed') + live('voucher_redeemed');
      return {
        id: s.id,
        name: s.name,
        code: s.code,
        status: s.status,
        campaign: activeCampaign.find((c) => c.store === s.id)?.campaign,
        users: sum('users') + sessions.filter((c) => c.store === s.id).length,
        previousUsers: previous.filter((h) => h.store === s.id).reduce((n, h) => n + h.users, 0),
        impressions: sum('impressions') + live('campaign_impression'),
        claimed: claimedHere,
        redeemed: redeemedHere,
        redemptionRate: rate(redeemedHere, claimedHere),
      };
    })
    .sort((a, b) => b.users - a.users);
  const sponsors = state.sponsors.map((s) => {
    const own = campaigns.filter((c) => c.sponsor === s.id);
    const sponsorImpressions = own.reduce((n, c) => n + c.impressions, 0);
    const sponsorEngagement = own.reduce((n, c) => n + c.engagement, 0);
    return {
      id: s.id,
      name: s.name,
      color: s.color,
      plan: s.plan,
      campaigns: own.length,
      impressions: sponsorImpressions,
      engagement: sponsorEngagement,
      rate: rate(sponsorEngagement, sponsorImpressions),
      claimed: own.reduce((n, c) => n + c.claimed, 0),
      active: state.campaigns.filter(
        (c) =>
          !c.removed &&
          c.sponsor === s.id &&
          c.status === 'Active' &&
          c.start <= today &&
          c.end >= today,
      ).length,
    };
  });
  const access = state.settings.access;
  const responded = state.sessions.filter(
    (s) => match(s.store) && dateKey(Date.parse(s.opened)) >= since,
  );
  return {
    users,
    newUsers,
    returning: Math.max(0, users - newUsers),
    impressions,
    completed,
    engagement,
    claimed,
    redeemed,
    seconds,
    active,
    redemptionRate: rate(redeemed, claimed),
    previousUsers: previousSum('users'),
    previous: {
      users: previousSum('users'),
      impressions: previousSum('impressions'),
      claimed: previousSum('claimed'),
      redeemed: previousSum('redeemed'),
    },
    today: sessions.filter((s) => dateKey(Date.parse(s.connected!)) === today).length,
    trend,
    weekday,
    campaigns,
    stores,
    sponsors,
    access: [
      {
        name: 'Login page',
        value: seedSum('direct') + sessions.filter((s) => s.via === 'Login page').length,
      },
      { name: 'QR code', value: seedSum('qr') + sessions.filter((s) => s.via === 'QR code').length },
      {
        name: 'Voucher',
        value: seedSum('voucher') + sessions.filter((s) => s.via === 'Voucher').length,
      },
      { name: 'Other', value: sessions.filter((s) => s.via === 'Other').length },
    ],
    funnel: [
      { name: 'WiFi connected', value: sampleUsers + sessions.length },
      { name: 'Campaign viewed', value: impressions },
      { name: 'Game completed', value: engagement },
      { name: 'Voucher claimed', value: claimed },
      { name: 'Voucher redeemed', value: redeemed },
    ],
    feed: events
      .slice(-25)
      .reverse()
      .map((e) => ({
        id: e.id,
        type: e.type,
        at: e.at,
        label: eventNames[e.type],
        store: state.stores.find((s) => s.id === e.store)?.name ?? 'Demo store',
        campaign: state.campaigns.find((c) => c.id === e.campaign)?.name ?? '',
      })),
    responses: {
      surveyOn: access?.methods.includes('survey') ?? false,
      profileOn: access?.methods.includes('profile') ?? false,
      ...responses(responded, access?.survey ?? []),
    },
    historical: !liveOnly,
    from: since,
    to: today,
    version: state.events.length,
    updated: new Date().toISOString(),
  };
}
export type Overview = ReturnType<typeof overview>;
export function workspace(state: State) {
  return {
    stores: state.stores,
    sponsors: state.sponsors,
    campaigns: state.campaigns.filter((c) => !c.removed),
    assets: state.assets,
    vouchers: state.vouchers.map((voucher) => {
      const { session: unused, ...result } = voucher;
      return { ...result, status: voucherStatus(voucher) };
    }),
    settings: state.settings,
    audit: state.audit.slice(-40).reverse(),
  };
}
type Count = { label: string; value: number };
const tally = (values: (string | undefined)[]): Count[] => {
  const counts = new Map<string, number>();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};
// Aggregates survey answers and coarse profile segments; no individual answers leave the server.
function responses(sessions: State['sessions'], questions: { prompt: string; options: string[] }[]) {
  const answered = sessions.filter((s) => s.survey?.length);
  const profiled = sessions.filter((s) => s.profile);
  return {
    answered: answered.length,
    questions: questions.map((question) => {
      const answers = answered.flatMap(
        (s) =>
          s.survey?.filter((item) => item.question === question.prompt).map((item) => item.answer) ?? [],
      );
      return {
        question: question.prompt,
        total: answers.length,
        options: question.options.map((option) => ({
          label: option,
          value: answers.filter((answer) => answer === option).length,
        })),
      };
    }),
    profile: {
      total: profiled.length,
      gender: tally(profiled.map((s) => s.profile?.gender)),
      age: tally(profiled.map((s) => s.profile?.age)),
      city: tally(
        profiled.map((s) =>
          s.profile?.city
            ?.trim()
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase()),
        ),
      ).slice(0, 5),
    },
  };
}
export type Workspace = ReturnType<typeof workspace>;
