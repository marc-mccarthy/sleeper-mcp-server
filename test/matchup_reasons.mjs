import { NO_MATCHUP_NOTES, noMatchupReason, playoffRound } from "../src/matchup-reason.js";
let f = 0, n = 0; const t = (name, got, want) => { n++; if (got !== want) { f++; console.log("FAIL", name, JSON.stringify({ got, want })); } };

const winners = [
	{ r: 1, m: 1, t1: 1, t2: 9, w: 1, l: 9 },
	{ r: 1, m: 2, t1: 3, t2: 2, w: null, l: null },
	{ r: 2, m: 3, t1: 8, t2: null },
	{ r: 2, m: 4, t1: 5, t2: null },
	{ r: 3, m: 6, t1: null, t2: null },
];
const base = { status: "in_season", week: 16, startWeek: 1, playoffStart: 15, lastWeek: 17, roundType: 0, rosterId: 2, anyMatchup: true, winners };
const why = (over) => noMatchupReason({ ...base, ...over });

t("pre_draft", why({ status: "pre_draft" }), "not_started");
t("drafting", why({ status: "drafting" }), "not_started");
t("before the start week", why({ week: 2, startWeek: 3 }), "not_started");
t("on the start week", why({ week: 3, startWeek: 3, playoffStart: 15 }), "bye");
t("league complete", why({ status: "complete" }), "season_over");
t("after the last week", why({ week: 18, lastWeek: 17 }), "season_over");
t("on the last week", why({ week: 17, lastWeek: 17, rosterId: 7 }), "missed_playoffs");
t("week not paired yet", why({ anyMatchup: false }), "not_set");
t("regular-season week not paired yet", why({ week: 14, anyMatchup: false }), "not_set");
t("regular-season week with others paired", why({ week: 14 }), "bye");
t("last regular-season week", why({ week: 14, playoffStart: 15 }), "bye");
t("lost a playoff game", why({ rosterId: 9 }), "eliminated");
t("never in the winners bracket", why({ rosterId: 7 }), "missed_playoffs");
t("no bracket data", why({ rosterId: 7, winners: null }), "missed_playoffs");
t("first-round bye", why({ week: 15, rosterId: 8 }), "playoff_bye");
t("bye team in its first round", why({ week: 16, rosterId: 8 }), "not_set");
t("alive, round not paired", why({ week: 15, rosterId: 2 }), "not_set");

t("one week per round, first week", playoffRound(15, 15, 0, 3), 1);
t("one week per round, third week", playoffRound(17, 15, 0, 3), 3);
t("two-week final, last week", playoffRound(18, 15, 1, 3), 3);
t("two-week final, before the final", playoffRound(16, 15, 1, 3), 2);
t("two weeks per round, second week", playoffRound(16, 15, 2, 3), 1);
t("two weeks per round, third week", playoffRound(17, 15, 2, 3), 2);
t("two-week rounds bye", why({ week: 16, roundType: 2, rosterId: 8 }), "playoff_bye");
t("two-week final bye counts the final", why({ week: 15, roundType: 1, rosterId: 8 }), "playoff_bye");

for (const reason of Object.keys(NO_MATCHUP_NOTES)) t("note for " + reason, typeof NO_MATCHUP_NOTES[reason] === "string" && NO_MATCHUP_NOTES[reason].length > 10, true);
t("note count", Object.keys(NO_MATCHUP_NOTES).length, 7);
t("not_set note", NO_MATCHUP_NOTES.not_set, "Sleeper has not set this week's matchups yet. In the playoffs it pairs the next round once the current round is final.");

console.log(`matchup reasons: ${n - f} passed, ${f} failed`);
if (f) process.exit(1);
