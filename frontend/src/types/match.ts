import type { IsoDate } from "./api";
import type { TeamSummary } from "./team";

/** match/entity/MatchStatus */
export type MatchStatus = "SCHEDULED" | "IN_PROGRESS" | "FINISHED" | "CANCELED";

/** match/dto/MatchActions — 경기 상태별 버튼 규칙 */
export interface MatchActions {
  /** 예정 경기의 예매 주소 */
  ticketUrl: string | null;
  /** 종료 경기의 하이라이트 영상 주소 */
  highlightUrl: string | null;
}

/** match/dto/MatchSummaryResponse */
export interface MatchSummary {
  id: number;
  kboGameId: string;
  season: number;
  matchDate: IsoDate;
  /** HH:MM:SS */
  matchTime: string | null;
  stadium: string | null;
  status: MatchStatus | string;
  doubleheader: number | null;
  sequence: number | null;
  awayTeam: TeamSummary | null;
  homeTeam: TeamSummary | null;
  awayScore: number | null;
  homeScore: number | null;
  result: "HOME_WIN" | "AWAY_WIN" | "DRAW" | null;
  highlightCount: number;
  actions: MatchActions;
}
