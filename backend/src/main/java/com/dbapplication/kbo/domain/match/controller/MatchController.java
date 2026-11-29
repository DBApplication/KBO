package com.dbapplication.kbo.domain.match.controller;

import com.dbapplication.kbo.domain.match.dto.MatchSummaryResponse;
import com.dbapplication.kbo.domain.match.service.MatchService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Match")
@RestController
@RequestMapping("/api/matches")
@RequiredArgsConstructor
public class MatchController {

    private final MatchService matchService;

    @Operation(summary = "[경기 기록] 날짜별 경기 목록",
            description = "그 날짜의 경기를 시작 시각 순서로 준다.")
    @GetMapping
    public List<MatchSummaryResponse> getMatches(
            @Parameter(description = "조회할 경기 날짜 (yyyy-MM-dd)", example = "2025-06-01")
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Parameter(description = "팀 ID 필터. 홈·원정 어느 쪽이든 그 팀의 경기를 준다 (미지정 시 전체 팀)")
            @RequestParam(required = false) Long teamId,
            @Parameter(description = "경기 상태 필터: SCHEDULED | IN_PROGRESS | FINISHED | CANCELED (대소문자 무시, 미지정 시 전체)",
                    example = "FINISHED")
            @RequestParam(required = false) String status) {
        return matchService.getMatches(date, teamId, status);
    }

    @Operation(summary = "[경기 기록] 달력: 경기가 있는 날짜 목록",
            description = "from~to 기간 안에서 경기가 하루라도 있는 날짜만 오름차순으로 준다. 달력에 점을 찍는 용도.")
    @GetMapping("/dates")
    public List<LocalDate> getMatchDates(
            @Parameter(description = "조회 시작일 (yyyy-MM-dd, 포함)", example = "2025-06-01")
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @Parameter(description = "조회 종료일 (yyyy-MM-dd, 포함)", example = "2025-06-30")
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @Parameter(description = "팀 ID 필터 (미지정 시 전체 팀)")
            @RequestParam(required = false) Long teamId) {
        return matchService.getMatchDates(from, to, teamId);
    }
}
