package com.dbapplication.kbo.domain.match.service;

import com.dbapplication.kbo.domain.match.dto.MatchSummaryResponse;
import com.dbapplication.kbo.domain.match.entity.Match;
import com.dbapplication.kbo.domain.match.entity.MatchHighlight;
import com.dbapplication.kbo.domain.match.entity.MatchStatus;
import com.dbapplication.kbo.domain.match.repository.MatchHighlightRepository;
import com.dbapplication.kbo.domain.match.repository.MatchRepository;
import com.dbapplication.kbo.domain.team.entity.TeamTicketSite;
import com.dbapplication.kbo.domain.team.repository.TeamTicketSiteRepository;
import com.dbapplication.kbo.global.error.BusinessException;
import com.dbapplication.kbo.global.error.ErrorCode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MatchService {

    /** 달력 조회는 한 번에 최대 1년까지. */
    private static final long MAX_DATE_RANGE_DAYS = 366;

    private final MatchRepository matchRepository;
    private final MatchHighlightRepository highlightRepository;
    private final TeamTicketSiteRepository ticketSiteRepository;

    /** 경기 기록 화면: 날짜 + 팀 + 상태 조건. 영상은 경기 수와 상관없이 쿼리 1번으로 붙인다. */
    public List<MatchSummaryResponse> getMatches(LocalDate date, Long teamId, String status) {
        String statusFilter = status == null || status.isBlank()
                ? null
                : MatchStatus.parse(status)
                        .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_INPUT_VALUE,
                                "status 는 " + Arrays.toString(MatchStatus.values()) + " 중 하나여야 합니다."))
                        .name();

        List<Match> matches = matchRepository.findByDate(date, teamId, statusFilter);
        if (matches.isEmpty()) {
            return List.of();
        }
        Map<Long, List<String>> urlsByMatch = highlightRepository
                .findByMatchIds(matches.stream().map(Match::getId).toList()).stream()
                .collect(Collectors.groupingBy(h -> h.getMatch().getId(),
                        Collectors.mapping(MatchHighlight::getUrl, Collectors.toList())));
        Map<String, String> ticketSites = ticketSites();
        return matches.stream()
                .map(m -> MatchSummaryResponse.of(m, urlsByMatch.getOrDefault(m.getId(), List.of()),
                        ticketUrl(m, ticketSites)))
                .toList();
    }

    /** 구단 코드 → 예매 페이지 (10행). */
    private Map<String, String> ticketSites() {
        return ticketSiteRepository.findAll().stream()
                .collect(Collectors.toMap(TeamTicketSite::getTeamCode, TeamTicketSite::getUrl));
    }

    /** 경기별 예매 주소가 있으면 그 주소, 없으면 홈팀 구단 예매 페이지. 버튼 노출 여부는 MatchActions 가 상태로 정한다. */
    private static String ticketUrl(Match match, Map<String, String> ticketSites) {
        if (match.getTicketUrl() != null && !match.getTicketUrl().isBlank()) {
            return match.getTicketUrl();
        }
        return match.getHomeTeam() == null ? null : ticketSites.get(match.getHomeTeam().getCode());
    }

    /** 달력: 기간 안에서 경기가 있는 날짜만. */
    public List<LocalDate> getMatchDates(LocalDate from, LocalDate to, Long teamId) {
        if (from.isAfter(to) || ChronoUnit.DAYS.between(from, to) > MAX_DATE_RANGE_DAYS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT_VALUE,
                    "from 은 to 보다 늦을 수 없고, 기간은 최대 " + MAX_DATE_RANGE_DAYS + "일입니다.");
        }
        return matchRepository.findMatchDates(from, to, teamId);
    }
}
