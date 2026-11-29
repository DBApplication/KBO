package com.dbapplication.kbo.domain.match.dto;

import com.dbapplication.kbo.domain.match.entity.MatchStatus;
import java.net.URI;
import java.util.List;
import java.util.Locale;

/**
 * 경기 목록·카드에 보여 줄 버튼. 예매와 하이라이트는 함께 나오지 않는다.
 *
 * <ul>
 *   <li>예정 + 예매 URL 있음 → 예매하기</li>
 *   <li>종료 + 영상 있음 → 하이라이트(새 탭). 영상이 여러 개면 첫 번째 영상</li>
 *   <li>진행 중·취소 → 버튼 없음</li>
 *   <li>주소가 없거나 http(s) 가 아니면 그 버튼은 숨김</li>
 * </ul>
 *
 * @param ticketUrl    예매하기 버튼 주소. null 이면 숨김
 * @param highlightUrl 하이라이트 버튼 주소. null 이면 숨김
 */
public record MatchActions(
        String ticketUrl,
        String highlightUrl
) {

    public static MatchActions of(MatchStatus status, String ticketUrl, List<String> highlightUrls) {
        if (status == MatchStatus.SCHEDULED) {
            return new MatchActions(safeLink(ticketUrl), null);
        }
        if (status != MatchStatus.FINISHED) {
            return new MatchActions(null, null);
        }
        String highlight = highlightUrls.stream()
                .map(MatchActions::safeLink)
                .filter(link -> link != null)
                .findFirst()
                .orElse(null);
        return new MatchActions(null, highlight);
    }

    /** 외부로 여는 주소는 절대 http·https 만 허용한다. */
    static String safeLink(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            URI uri = URI.create(value.trim());
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            return (scheme.equals("http") || scheme.equals("https")) && uri.getHost() != null
                    ? uri.toString()
                    : null;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
