import { DataTable, ExternalLink, NextLink, TeamLogo } from "@/components";
import { ROUTES } from "@/constants";
import type { StandingRow, StatFormat } from "@/types";
import { formatStat, to } from "@/utils";

const columns: [keyof StandingRow, StatFormat?][] = [
  ["games"],
  ["wins"],
  ["losses"],
  ["draws"],
  ["winPct", "rate"],
  ["gamesBehind"],
  ["last10"],
  ["streak"],
];

const headers = ["순위", "팀", "경기", "승", "패", "무", "승률", "게임 차", "최근 10경기", "연속"];

/**
 * 정규시즌 팀 순위표. withActions 를 주면 팀마다 소속 선수 기록과 구단 예매 사이트로 가는 버튼을 붙인다
 * (팀 화면에서만. 홈에서는 표만 보여 준다).
 */
export function StandingsTable({
  rows,
  season,
  withActions = false,
}: {
  rows: StandingRow[];
  season: string;
  withActions?: boolean;
}) {
  return (
    <DataTable
      caption="정규시즌 팀 순위"
      className={withActions ? "standings standings-actions" : "standings"}
      // 마지막 열은 버튼만 있어 머리글을 보이지 않게 두되, 화면 낭독기에는 읽히도록 남긴다.
      headers={withActions ? [...headers, <span className="sr">바로가기</span>] : headers}
      rows={rows.map((r) => {
        const cells = [
          r.rank,
          <span className="team-name">
            <TeamLogo team={r.team} />
            {r.team.name}
          </span>,
          ...columns.map(([k, f]) => formatStat(r[k], f)),
        ];
        return withActions
          ? [
              ...cells,
              <div className="row-actions">
                <NextLink variant="button" to={to(ROUTES.PLAYERS, { team: r.team.code, season })}>
                  선수 기록
                </NextLink>
                <ExternalLink variant="button" href={r.ticketUrl}>
                  예매 사이트
                </ExternalLink>
              </div>,
            ]
          : cells;
      })}
    />
  );
}
