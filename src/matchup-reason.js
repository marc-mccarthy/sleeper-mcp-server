// Why a roster has no matchup in a week: Sleeper gives every unpaired roster a null matchup_id
// and says nothing about the cause, so it is worked out from the league, the week and the brackets.
export const NO_MATCHUP_NOTES = {
	not_started: "The league's season has not started yet.",
	season_over: "The league's season is over.",
	not_set: "Sleeper has not set this week's matchups yet. In the playoffs it pairs the next round once the current round is final.",
	eliminated: "This team was knocked out of the playoffs.",
	missed_playoffs: "This team did not make the playoffs.",
	playoff_bye: "This team has a playoff bye this round.",
	bye: "This team has no opponent this week.",
};

export function playoffRound(week, playoffStart, roundType, rounds) {
	const d = week - playoffStart;
	if (roundType === 2) return Math.floor(d / 2) + 1;
	if (roundType === 1) return Math.min(d + 1, rounds);
	return d + 1;
}

export function noMatchupReason({ status, week, startWeek, playoffStart, lastWeek, roundType, rosterId, anyMatchup, winners }) {
	if (status === "pre_draft" || status === "drafting" || week < startWeek) return "not_started";
	if (status === "complete" || week > lastWeek) return "season_over";
	if (!anyMatchup) return "not_set";
	if (week < playoffStart) return "bye";
	const games = winners || [];
	if (games.some((g) => g.l === rosterId)) return "eliminated";
	const playsIn = games.filter((g) => g.t1 === rosterId || g.t2 === rosterId).map((g) => g.r);
	if (playsIn.length === 0) return "missed_playoffs";
	const round = playoffRound(week, playoffStart, roundType, Math.max(...games.map((g) => g.r)));
	if (Math.min(...playsIn) > round) return "playoff_bye";
	return "not_set";
}
