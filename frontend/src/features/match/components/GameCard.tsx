import { TeamLogo } from "@/components";
import { teamShort } from "@/features/team";
import type { MatchSummary } from "@/types";
import { formatStat, safeLink, shortDate } from "@/utils";
import { statusLabel } from "../status";

/** 카드가 열 외부 주소와 아래쪽 안내. 종료 경기는 하이라이트, 예정 경기는 예매 페이지. */
function cardAction(g: MatchSummary): { href: string; label: string } {
  const highlight = safeLink(g.actions.highlightUrl);
  if (highlight) return { href: highlight, label: "하이라이트" };
  if (g.status !== "SCHEDULED") return { href: "", label: "" };
  const start = `${g.matchTime?.slice(0, 5) ?? "시각 미정"} 시작`;
  const ticket = safeLink(g.actions.ticketUrl);
  return { href: ticket, label: ticket ? `${start} · 예매하기` : start };
}

/**
 * 구장, 경기 상태, 홈·원정 점수를 한 장의 경기 카드로 표시한다. showDate 면 경기 날짜도 함께 보여 준다.
 * 열 주소(하이라이트·예매)가 있는 카드만 새 탭 링크가 된다.
 */
export function GameCard({ game: g, showDate = false }: { game: MatchSummary; showDate?: boolean }) {
  /** 지정한 팀의 점수를 표시하고 종료 경기에서 이긴 팀에 승리 표시를 붙인다. */
  const side = (s: "away" | "home") => {
    const winner = s === "home" ? g.result === "HOME_WIN" : g.result === "AWAY_WIN";
    const team = s === "home" ? g.homeTeam : g.awayTeam;
    return (
      <div className={`scoreline ${winner ? "winner" : ""}`}>
        <span className="team-name">
          <TeamLogo team={team} />
          {teamShort(team)}
          <small>{s === "away" ? "원정" : "홈"}</small>
          {winner ? <b>승</b> : null}
        </span>
        <strong>{formatStat(s === "home" ? g.homeScore : g.awayScore)}</strong>
      </div>
    );
  };
  const { href, label } = cardAction(g);
  const body = (
    <>
      <div className="card-meta">
        <span>
          {showDate ? <time dateTime={g.matchDate}>{shortDate(g.matchDate)} · </time> : null}
          {g.stadium}
        </span>
        <span>{statusLabel(g.status)}</span>
      </div>
      {side("away")}
      {side("home")}
      {label ? (
        <div className="card-bottom">
          {label} {href ? <span aria-hidden="true">↗</span> : null}
        </div>
      ) : null}
    </>
  );
  return href ? (
    <a className="game-card" href={href} target="_blank" rel="noopener noreferrer">
      {body}
    </a>
  ) : (
    <div className="game-card">{body}</div>
  );
}
