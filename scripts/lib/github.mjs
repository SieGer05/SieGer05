// Reads the numbers the cards show from the GitHub GraphQL API.
import { execFileSync } from 'node:child_process';

const API = 'https://api.github.com/graphql';

export function resolveToken() {
  const fromEnv = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (fromEnv) return fromEnv;
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
  } catch {
    throw new Error('No token: set GH_TOKEN, or log in with `gh auth login`.');
  }
}

async function gql(token, query, variables = {}) {
  const res = await fetch(API, {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-readme-squares',
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors) {
    const detail = json.errors?.map((e) => e.message).join('; ') || res.statusText;
    throw new Error(`GitHub API ${res.status}: ${detail}`);
  }
  return json.data;
}

const USER_QUERY = `
query($login: String!, $cursor: String, $privacy: RepositoryPrivacy) {
  user(login: $login) {
    name
    createdAt
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection { contributionYears }
    repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, isFork: false, privacy: $privacy) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        stargazerCount
        languages(first: 12, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
  }
}`;

const YEAR_QUERY = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`;

const LAST_YEAR_QUERY = `
query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
    }
  }
}`;

const REPO_QUERY = `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    name
    url
    description
    isPrivate
    stargazerCount
    forkCount
    primaryLanguage { name color }
  }
}`;

export async function fetchStats(config, token) {
  const login = config.login;
  const privacy = config.stats?.includePrivateRepos ? null : 'PUBLIC';

  // Profile, repositories and languages.
  let cursor = null;
  let user;
  const repos = [];
  do {
    const data = await gql(token, USER_QUERY, { login, cursor, privacy });
    if (!data.user) throw new Error(`No GitHub user called ${login}`);
    user ??= data.user;
    repos.push(...data.user.repositories.nodes);
    const page = data.user.repositories.pageInfo;
    cursor = page.hasNextPage ? page.endCursor : null;
  } while (cursor);

  const exclude = new Set(config.stats?.excludeLanguages ?? []);
  const sizes = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages.edges) {
      if (exclude.has(edge.node.name)) continue;
      const prev = sizes.get(edge.node.name) ?? { size: 0, color: edge.node.color };
      prev.size += edge.size;
      sizes.set(edge.node.name, prev);
    }
  }
  const total = [...sizes.values()].reduce((s, l) => s + l.size, 0) || 1;
  const sorted = [...sizes].map(([name, l]) => ({ name, share: l.size / total })).sort((a, b) => b.share - a.share);
  const top = config.stats?.topLanguages ?? 5;
  const languages = sorted.slice(0, top);
  const rest = sorted.slice(top).reduce((s, l) => s + l.share, 0);
  if (rest > 0.0005) languages.push({ name: 'Other', share: rest });

  // Every year of contributions, for all-time commits and streaks.
  const now = new Date();
  const days = new Map();
  let commits = 0;
  for (const year of user.contributionsCollection.contributionYears) {
    const from = new Date(Date.UTC(year, 0, 1));
    const to = year === now.getUTCFullYear() ? now : new Date(Date.UTC(year, 11, 31, 23, 59, 59));
    const data = await gql(token, YEAR_QUERY, { login, from: from.toISOString(), to: to.toISOString() });
    const cc = data.user.contributionsCollection;
    commits += cc.totalCommitContributions;
    for (const week of cc.contributionCalendar.weeks) {
      for (const d of week.contributionDays) days.set(d.date, d.contributionCount);
    }
  }

  // The last year, the way the profile calendar shows it.
  const last = (await gql(token, LAST_YEAR_QUERY, { login })).user.contributionsCollection.contributionCalendar;
  const weeks = last.weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, weekday: d.weekday })));
  for (const w of weeks) for (const d of w) days.set(d.date, d.count);

  const streaks = computeStreaks(days, now.toISOString().slice(0, 10));

  // The pinned projects from the config.
  const projects = [];
  for (const p of config.projects ?? []) {
    const [owner, name] = p.repo.includes('/') ? p.repo.split('/') : [login, p.repo];
    const data = await gql(token, REPO_QUERY, { owner, name });
    if (!data.repository) { console.warn(`skipping ${p.repo}: not found`); continue; }
    if (data.repository.isPrivate) console.warn(`warning: ${p.repo} is private, visitors will get a 404`);
    projects.push({ ...data.repository, ...p, description: p.description || data.repository.description || '' });
  }

  return {
    login,
    name: user.name,
    counts: {
      commits,
      prs: user.pullRequests.totalCount,
      issues: user.issues.totalCount,
      repos: user.repositories.totalCount,
      stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
      followers: user.followers.totalCount,
    },
    languages,
    calendar: { total: last.totalContributions, weeks },
    streaks,
    projects,
  };
}

// A streak is a run of days with at least one contribution. Today's empty day
// doesn't break the current streak until the day is over.
export function computeStreaks(days, today) {
  const dates = [...days.keys()].filter((d) => d <= today).sort();
  let longest = { length: 0, start: null, end: null };
  let run = { length: 0, start: null, end: null };
  let prev = null;
  for (const date of dates) {
    const count = days.get(date);
    const consecutive = prev && dayDiff(prev, date) === 1;
    if (count > 0) {
      run = consecutive && run.length > 0 ? { ...run, length: run.length + 1, end: date } : { length: 1, start: date, end: date };
      if (run.length > longest.length) longest = { ...run };
    } else {
      run = { length: 0, start: null, end: null };
    }
    prev = date;
  }
  let current = { length: 0, start: null, end: null };
  if (run.length > 0 && dayDiff(run.end, today) <= 1) current = run;
  return { current, longest };
}

function dayDiff(a, b) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}
