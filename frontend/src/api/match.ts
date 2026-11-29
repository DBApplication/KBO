import { ENDPOINTS } from "@/constants";
import { get } from "@/lib";
import type { IsoDate, MatchSummary } from "@/types";

export interface MatchFilter {
  teamId?: number | "";
  /** SCHEDULED | IN_PROGRESS | FINISHED | CANCELED */
  status?: string;
}

/** GET /api/matches?date=&teamId=&status= — 날짜별 경기 목록 */
export const fetchMatches = (date: IsoDate, { teamId, status }: MatchFilter = {}) =>
  get<MatchSummary[]>(ENDPOINTS.MATCHES, { date, teamId, status });

/** GET /api/matches/dates?from=&to=&teamId= — 기간 안에 경기가 있는 날짜 */
export const fetchMatchDates = (from: IsoDate, to: IsoDate, teamId?: number | "") =>
  get<IsoDate[]>(ENDPOINTS.MATCH_DATES, { from, to, teamId });
