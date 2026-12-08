import type { ISODate } from '../week';

export type ReactionKind = 'heart' | 'laugh' | 'wow' | 'thumbs';
export const REACTIONS: { kind: ReactionKind; emoji: string; label: string }[] = [
  { kind: 'heart', emoji: '❤️', label: 'Love' },
  { kind: 'laugh', emoji: '😂', label: 'Funny' },
  { kind: 'wow', emoji: '😮', label: 'Wow' },
  { kind: 'thumbs', emoji: '👍', label: 'Nice' },
];

export type Profile = {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
};

export type MediaItem = {
  id: string;
  kind: 'image' | 'video';
  url: string;
  thumbUrl: string | null;
  /** Stable key for image caching (signed URLs rotate). */
  cacheKey: string;
  width: number;
  height: number;
  durationMs: number | null;
};

export type Reaction = { userId: string; kind: ReactionKind };

export type Comment = {
  id: string;
  snippetId: string;
  author: Profile;
  body: string;
  createdAt: string;
};

/** Every moment is explicitly kept for yourself or shared with friends. There is no default. */
export type Visibility = 'private' | 'friends';

/** The kinds Snippets suggests. Each has its own question and Lookback thread. */
export type BuiltinKind =
  | 'small_joy' | 'first_time' | 'proud_of' | 'hard_but_worth_it' | 'people'
  | 'adventure' | 'made_something' | 'grateful' | 'funny' | 'quiet';
/**
 * Optional: what kind of moment this was. Lets Lookback gather threads ("Your firsts this year").
 * Either a built-in key ("small_joy") or one you made up, stored as you wrote it ("Climbing").
 */
export type MomentKind = BuiltinKind | (string & {});
export const MAX_KIND_LENGTH = 30;
export const MOMENT_KINDS: { kind: BuiltinKind; label: string; emoji: string; prompt: string; thread: string }[] = [
  { kind: 'small_joy', label: 'Small joy', emoji: '🌼', prompt: 'What made this small thing feel good?', thread: 'Small joys' },
  { kind: 'first_time', label: 'First time', emoji: '✨', prompt: 'What was new for you here?', thread: 'Your firsts' },
  { kind: 'people', label: 'People', emoji: '🫶', prompt: 'What do you appreciate about them?', thread: 'Your people' },
  { kind: 'proud_of', label: 'Proud of', emoji: '🏆', prompt: 'What did it take to get here?', thread: 'Things you were proud of' },
  { kind: 'adventure', label: 'Adventure', emoji: '🧭', prompt: 'Where did it take you?', thread: 'Adventures' },
  { kind: 'funny', label: 'Made me laugh', emoji: '😂', prompt: 'What made it so funny?', thread: 'Things that made you laugh' },
  { kind: 'grateful', label: 'Grateful for', emoji: '🙏', prompt: 'What are you thankful for here?', thread: 'Things you were grateful for' },
  { kind: 'made_something', label: 'Made something', emoji: '🎨', prompt: 'What went into making it?', thread: 'Things you made' },
  { kind: 'quiet', label: 'Quiet moment', emoji: '🍃', prompt: 'What did the quiet give you?', thread: 'Quiet moments' },
  { kind: 'hard_but_worth_it', label: 'Hard but worth it', emoji: '⛰️', prompt: 'What made it worth it?', thread: 'Hard but worth it' },
];
/** A moment can be several kinds at once ("Adventure" and "People"), up to this many. */
export const MAX_KINDS = 3;
/** Your own kinds share one emoji. */
export const CUSTOM_KIND_EMOJI = '🏷️';
const builtin = (k: unknown) => MOMENT_KINDS.find((m) => m.kind === k);
export const isBuiltinKind = (k: unknown): k is BuiltinKind => !!builtin(k);
/** Any non-empty kind up to 30 characters, built-in or your own. */
export const isMomentKind = (k: unknown): k is MomentKind =>
  typeof k === 'string' && k.trim().length > 0 && k.trim().length <= MAX_KIND_LENGTH;
export const kindLabel = (k: MomentKind | null | undefined) => (k ? builtin(k)?.label ?? k : null);
export const kindEmoji = (k: MomentKind) => builtin(k)?.emoji ?? CUSTOM_KIND_EMOJI;
/** "🌼 Small joy · 🫶 People", for a line under a moment. */
export const kindsLine = (kinds: MomentKind[]) => kinds.map((k) => `${kindEmoji(k)} ${kindLabel(k)}`).join(' · ');
/** The thread's name in Lookback: "Your firsts", or your own kind as you wrote it. */
export const kindThread = (k: MomentKind) => builtin(k)?.thread ?? k;
/** The question a kind asks; your own kinds keep the general questions. */
export const kindPrompt = (k: MomentKind | null) => (k ? builtin(k)?.prompt ?? null : null);

/** Trimmed, no blanks, no repeats, in the order chosen. (The 3-kind limit is checked on save.) */
export const cleanKinds = (kinds: string[]): MomentKind[] =>
  [...new Set(kinds.map((k) => k.trim()).filter((k) => k.length > 0))];

/**
 * Turn typed text into a kind: a built-in when it matches one's label ("small joy" → small_joy),
 * an existing kind of yours when it matches ignoring case, otherwise the text itself, tidied.
 */
export function normalizeKind(text: string, yours: MomentKind[] = []): MomentKind | null {
  const t = text.trim().replace(/\s+/g, ' ').slice(0, MAX_KIND_LENGTH);
  if (!t) return null;
  const low = t.toLowerCase();
  const b = MOMENT_KINDS.find((m) => m.label.toLowerCase() === low || m.kind === low.replace(/ /g, '_'));
  if (b) return b.kind;
  // A new kind starts with a capital, like the built-in labels ("night swims" → "Night swims").
  return yours.find((k) => !isBuiltinKind(k) && k.toLowerCase() === low) ?? t[0].toUpperCase() + t.slice(1);
}

/** A dated note added to a past moment later ("A year later, I still think about this"). Only ever the owner's. */
export type LookbackNote = {
  id: string;
  snippetId: string;
  body: string;
  writtenOn: ISODate;
  createdAt: string;
};

export type Snippet = {
  id: string;
  userId: string;
  weekStart: ISODate;
  happenedOn: ISODate;
  title: string;
  reflection: string;
  visibility: Visibility;
  /** What kind of moment this was: none, one, or a few (built-in or your own), in the order you chose. */
  kinds: MomentKind[];
  /** Friends who were there. Seen wherever the moment is seen. */
  tagged: Profile[];
  /** Your own looking-back notes, oldest first. Always empty on other people's moments. */
  notes: LookbackNote[];
  media: MediaItem[];
  reactions: Reaction[];
  comments: Comment[];
  createdAt: string;
};

export type WeekStatus = 'draft' | 'published' | 'backfilled';

/** How the week was, from 1 (hard) to 5 (great). Private, like the reflection. */
export type WeekRating = 1 | 2 | 3 | 4 | 5;
export const WEEK_RATINGS: { value: WeekRating; label: string; prompt: string; plural: string }[] = [
  { value: 5, label: 'Great', prompt: 'What made it great?', plural: 'Great weeks' },
  { value: 4, label: 'Good', prompt: 'What made it good?', plural: 'Good weeks' },
  { value: 3, label: 'Okay', prompt: 'What will you remember about it?', plural: 'Okay weeks' },
  { value: 2, label: 'Low', prompt: 'What made it a low week?', plural: 'Low weeks' },
  { value: 1, label: 'Hard', prompt: 'What made it hard?', plural: 'Hard weeks' },
];
export const isWeekRating = (r: unknown): r is WeekRating => WEEK_RATINGS.some((x) => x.value === r);
export const ratingMeta = (r: WeekRating | null | undefined) => WEEK_RATINGS.find((x) => x.value === r);

/** Your look back on a whole week: how it was (private) and what made it that way (seen by friends who kept the week). */
export type WeekReflection = { line: string; rating: WeekRating | null };

export type Week = {
  weekStart: ISODate;
  status: WeekStatus;
  publishedAt: string | null;
  /** Your line about the week ("what made it good?"). Friends who kept the same week see it next to your shared moments. */
  line: string | null;
  /** How the week was. Private, like the line. */
  rating: WeekRating | null;
  snippets: Snippet[];
};

/** "YYYY-MM" → the id of the moment that stood out that month. */
export type MonthPicks = Record<string, string>;

export type FriendWeek = {
  friend: Profile;
  posted: boolean;
  snippetCount: number;
  nudged: boolean;
  unlocked: boolean;
  snippets: Snippet[];
  /** What they wrote about the week when they kept it, once you can see that week. Never their rating. */
  line: string | null;
};

export type FriendRequest = { id: string; profile: Profile; direction: 'incoming' | 'outgoing' };

export type Settings = {
  timezone: string;
  inviteCode: string;
  notifySunday: boolean;
  notifyNudges: boolean;
  notifyFriendPosted: boolean;
  notifyReplies: boolean;
};

/** Media chosen on-device, not yet uploaded. */
export type LocalMedia = {
  local: true;
  uri: string;
  kind: 'image' | 'video';
  width: number;
  height: number;
  durationMs: number | null;
  mimeType: string;
};

export type DraftMedia = LocalMedia | (MediaItem & { local?: false });

export type SnippetInput = {
  id?: string;
  weekStart: ISODate;
  happenedOn: ISODate;
  title: string;
  reflection: string;
  visibility: Visibility;
  kinds?: MomentKind[];
  /** Friends to tag. Omitted leaves tags as they are. */
  taggedIds?: string[];
  media: DraftMedia[];
};

export type Session = { userId: string; email: string | null } | null;

/** How you signed in, for Account settings. */
export type Account = { email: string | null; provider: 'email' | 'apple' | 'google' };

export interface Api {
  readonly mode: 'supabase' | 'demo';

  // Auth
  getSession(): Promise<Session>;
  onAuthChange(cb: (s: Session) => void): () => void;
  signInWithEmail(email: string, password: string): Promise<void>;
  signUpWithEmail(email: string, password: string): Promise<{ needsConfirmation: boolean }>;
  signInWithApple(): Promise<void>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<void>;
  account(): Promise<Account>;
  /** Email accounts only. Supabase sends a confirmation link to the new address first. */
  updateEmail(email: string): Promise<{ needsConfirmation: boolean }>;
  updatePassword(password: string): Promise<void>;

  // Profile & settings
  me(): Promise<Profile>;
  updateProfile(p: { username?: string; displayName?: string; avatarUri?: string | null }): Promise<Profile>;
  isUsernameAvailable(username: string): Promise<boolean>;
  getSettings(): Promise<Settings>;
  updateSettings(s: Partial<Omit<Settings, 'inviteCode' | 'timezone'>>): Promise<void>;
  syncTimezone(tz: string): Promise<void>;
  registerPushToken(token: string, platform: string): Promise<void>;

  // My weeks
  myWeek(weekStart: ISODate): Promise<Week>;
  myArchive(): Promise<Week[]>;
  saveSnippet(input: SnippetInput, onProgress?: (fraction: number) => void): Promise<Snippet>;
  deleteSnippet(id: string): Promise<void>;
  /** Keep your week on Sunday, optionally rating it and saying what made it that way. */
  publishWeek(weekStart: ISODate, reflection?: WeekReflection): Promise<void>;
  /** Set a week's private rating and reflection; an empty line with no rating clears both. */
  setWeekReflection(weekStart: ISODate, reflection: WeekReflection): Promise<void>;
  backfillWeek(weekStart: ISODate): Promise<void>;
  /** `shared`: friends can see it (marked for friends, and the week has been kept). */
  getSnippet(id: string): Promise<Snippet & { author: Profile; shared: boolean }>;

  // Looking back (owner-only)
  addLookbackNote(snippetId: string, body: string): Promise<LookbackNote>;
  deleteLookbackNote(id: string): Promise<void>;
  monthPicks(): Promise<MonthPicks>;
  /** month is "YYYY-MM"; null clears the pick. */
  pickMonth(month: string, snippetId: string | null): Promise<void>;

  // Friends' weeks
  friendsWeek(weekStart: ISODate): Promise<FriendWeek[]>;
  friendHistory(friendId: string): Promise<Week[]>;
  react(snippetId: string, kind: ReactionKind | null): Promise<void>;
  comment(snippetId: string, body: string): Promise<Comment>;
  deleteComment(id: string): Promise<void>;
  nudge(friendId: string): Promise<void>;

  // Friendships
  friends(): Promise<Profile[]>;
  friendRequests(): Promise<FriendRequest[]>;
  searchUsers(query: string): Promise<(Profile & { relation: 'none' | 'friend' | 'pending' })[]>;
  sendFriendRequest(userId: string): Promise<'pending' | 'accepted'>;
  respondToRequest(requestId: string, accept: boolean): Promise<void>;
  removeFriend(userId: string): Promise<void>;
  acceptInvite(code: string): Promise<Profile>;
  regenerateInviteCode(): Promise<string>;

  // First-party analytics: event names and small counts only, never content.
  track(name: AnalyticsEvent, props?: Record<string, number | string | boolean>): Promise<void>;

  // Safety
  report(target: ReportTarget, reason: string): Promise<void>;
  blockUser(userId: string): Promise<void>;
  blockedUsers(): Promise<Profile[]>;
  unblockUser(userId: string): Promise<void>;
}

export type AnalyticsEvent =
  | 'app_open' | 'friends_viewed' | 'invite_sent' | 'invite_accepted' | 'profile_shared'
  | 'recap_shared' | 'archive_exported' | 'moment_saved' | 'week_shared' | 'week_kept';

export type ReportTarget = { userId: string; snippetId?: string; commentId?: string };
