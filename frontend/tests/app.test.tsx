import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { AxiosError } from "axios";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { RouterProvider, createMemoryRouter } from "react-router";
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { fetchPlayer } from "@/api";
import { ENDPOINTS, NAV } from "@/constants";
import { standingsQuery } from "@/features/standing";
import { ApiError, apiClient, createQueryClient, serializeParams } from "@/lib";
import { createRoutes } from "@/router";
import { formatStat, safeLink, shiftDate } from "@/utils";

/*
 * 화면 테스트는 백엔드 API 응답을 녹화한 파일(tests/fixtures/api.json)로 돈다.
 * 백엔드에 실제 데이터를 넣고 서버를 켠 상태에서 아래처럼 실행하면 응답을 다시 녹화한다.
 *   KBO_RECORD_API=http://localhost:8080 pnpm test
 */
// jsdom 환경에서는 import.meta.url 이 file: 주소가 아니어서 프로젝트 폴더 기준 경로를 쓴다.
const FIXTURE = resolve(process.cwd(), "tests/fixtures/api.json");
const recordFrom = process.env.KBO_RECORD_API;
type Saved = { status: number; body: unknown };
const fixtures: Record<string, Saved> = recordFrom ? {} : JSON.parse(readFileSync(FIXTURE, "utf8"));
const requested: string[] = [];
// axios 요청을 실제 네트워크 대신 녹화 파일에서 응답한다 (키: /api/...?쿼리, 운영과 같은 쿼리 직렬화).
apiClient.defaults.adapter = async (config) => {
  const url = apiClient.getUri(config);
  requested.push(url);
  if (recordFrom) {
    const res = await fetch(recordFrom + url);
    fixtures[url] = { status: res.status, body: await res.json() };
  }
  const saved = fixtures[url];
  if (!saved) throw new Error("녹화된 응답이 없습니다: " + url);
  const response = { data: saved.body, status: saved.status, statusText: "", headers: {}, config };
  if (saved.status >= 200 && saved.status < 300) return response;
  throw new AxiosError("HTTP " + saved.status, AxiosError.ERR_BAD_RESPONSE, config, null, response);
};
afterAll(() => {
  if (recordFrom) {
    const sorted = Object.fromEntries(Object.entries(fixtures).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(FIXTURE, JSON.stringify(sorted, null, 1) + "\n");
  }
});

// 테스트마다 새 캐시로 시작해 앞 테스트의 응답이 요청 기록에 영향을 주지 않게 한다.
let qc: QueryClient;
beforeEach(() => {
  qc = createQueryClient();
  requested.length = 0;
});

/** 주소(예: "/players?season=2025")의 화면을 그리고, 로더가 끝나 본문이 나올 때까지 기다린다. */
async function open(path: string, waitFor: string | RegExp): Promise<HTMLElement> {
  const router = createMemoryRouter(createRoutes(qc), { initialEntries: [path] });
  render(
    <QueryClientProvider client={qc}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findAllByText(waitFor, {}, { timeout: 8000 });
  return document.querySelector("main")!;
}

/** 한 테스트 안에서 다른 화면을 새로 그릴 때 이전 화면과 요청 기록을 지운다. */
function reset() {
  cleanup();
  requested.length = 0;
}

describe("기록 계산", () => {
  test("빈 기록, 0, 분수 이닝을 구분한다", () => {
    expect(formatStat(19, "outs")).toBe("6⅓");
    expect(formatStat("0", "rate")).toBe(".000");
    expect(formatStat(0, "rate")).toBe(".000");
    expect(formatStat(2.249, "era")).toBe("2.25");
    expect(formatStat("", "era")).toBe("—");
    expect(formatStat(null, "era")).toBe("—");
    expect(formatStat(0)).toBe("0");
    expect(shiftDate("2025-01-01", -1)).toBe("2024-12-31");
    expect(safeLink("javascript:alert(1)")).toBe("");
  });
});

describe("화면", () => {
  test("홈: 주소에 날짜가 없으면 가장 최근 경기일까지의 최근 경기 7개", async () => {
    const main = await open("/", /7경기/);
    expect(requested).toContain("/api/matches?date=2026-10-12");
    expect(main.querySelector(".game-card time")?.getAttribute("datetime")).toBe("2026-10-12");
  });

  test("홈: 기준 날짜까지 최근 경기(최신순, 날짜 표시)와 그 시즌 팀 순위", async () => {
    const main = await open("/home?date=2025-06-01", /7경기/);
    // 경기가 있었던 날을 최근 30일 범위에서 찾아 최신 날짜부터 채운다
    expect(requested).toContain("/api/matches/dates?from=2025-05-02&to=2025-06-01");
    const dates = [...main.querySelectorAll(".game-card time")].map((t) => t.getAttribute("datetime"));
    expect(dates).toHaveLength(7);
    expect(dates.slice(0, 5)).toEqual(Array(5).fill("2025-06-01"));
    expect(dates.slice(5)).toEqual(["2025-05-31", "2025-05-31"]);
    expect(main.querySelector(".game-card time")?.textContent).toBe("6.1 (일) · ");
    expect(requested).toContain("/api/standings?season=2025");
    expect(main.querySelectorAll(".standings tbody tr")).toHaveLength(10);
  });

  test("팀 순위의 시즌 선택기는 순위가 있는 시즌 목록을 쓴다", async () => {
    await open("/teams?season=2024", /2024\.10\.31/);
    const select = screen.getByLabelText("시즌") as HTMLSelectElement;
    const seasons = within(select).getAllByRole<HTMLOptionElement>("option");
    expect(seasons.map((o) => o.value)).toEqual(["2026", "2025", "2024"]);
  });

  test("브라우저 탭 제목은 어느 화면에서나 KBO", async () => {
    expect(readFileSync(resolve(process.cwd(), "index.html"), "utf8")).toContain("<title>KBO</title>");
    document.title = "KBO";
    await open("/teams?season=2025", /2025\.10\.31/);
    expect(document.title).toBe("KBO");
  });

  test("머리글 메뉴에는 '기록' 문구가 없다", async () => {
    await open("/home?date=2025-06-01", /7경기/);
    const menu = within(screen.getByRole("navigation", { name: "주 메뉴" }));
    expect(menu.getAllByRole("link").map((a) => a.textContent)).toEqual(["홈", "경기", "선수", "팀", "선수 비교"]);
    expect(NAV.some(([, label]) => label.includes("기록"))).toBe(false);
  });

  test("홈: 종료 경기 카드는 하이라이트 영상을 새 탭으로 연다", async () => {
    const main = await open("/home?date=2025-06-01", /7경기/);
    const card = main.querySelector<HTMLAnchorElement>("a.game-card");
    expect(card?.getAttribute("href")).toMatch(/^https:\/\/www\.youtube\.com\//);
    expect(card?.getAttribute("target")).toBe("_blank");
    expect(card?.textContent).toMatch(/하이라이트/);
  });

  test("팀: 팀마다 선수 기록 옆에 예매 사이트 버튼", async () => {
    const main = await open("/teams?season=2025", /2025\.10\.31/);
    const rows = Array.from(main.querySelectorAll<HTMLElement>("table.standings tbody tr"));
    expect(rows).toHaveLength(10);
    for (const row of rows) {
      const links = within(row).getAllByRole("link");
      expect(links.map((a) => a.textContent)).toEqual(["선수 기록", "예매 사이트"]);
      expect(links[1]?.getAttribute("href")).toMatch(/^https:\/\//);
      expect(links[1]?.getAttribute("target")).toBe("_blank");
    }
  });

  test("홈의 순위표에는 바로가기 버튼이 없다", async () => {
    const main = await open("/home?date=2025-06-01", /7경기/);
    expect(within(main).queryByRole("link", { name: "예매 사이트" })).toBeNull();
  });

  test("경기 목록: 종료 경기는 하이라이트 버튼만", async () => {
    const main = await open("/games?date=2025-06-01", "5경기");
    const rows = Array.from(main.querySelectorAll<HTMLElement>("table.matches tbody tr"));
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      expect(within(row).getAllByRole("link").map((a) => a.textContent)).toEqual(["하이라이트"]);
    }
  });

  test("제거한 경기 상세·일별 기록 주소는 없는 화면", async () => {
    await open("/game?id=1116", "페이지를 찾을 수 없습니다.");
    reset();
    await open("/daily?date=2025-06-01", "페이지를 찾을 수 없습니다.");
    expect(requested.some((u) => u.includes("player-records") || u.startsWith("/api/matches/1116"))).toBe(false);
  });

  test("경기 목록: 그 주의 경기 없는 날을 표시한다", async () => {
    const main = await open("/games?date=2025-06-01", "5경기");
    expect(requested).toContain("/api/matches/dates?from=2025-05-26&to=2025-06-01");
    // 6월 2일(월)은 KBO 휴식일
    expect(main.querySelectorAll(".week a.no-games").length).toBeGreaterThan(0);
  });

  test("경기 목록: 예정 경기는 예매하기만, 취소 경기는 버튼 없음 (서버 actions 규칙)", async () => {
    // 녹화된 6월 1일 응답을 바탕으로 첫 경기를 예정, 둘째 경기를 취소 상태로 바꿔 본다 (실제 데이터엔 예정 경기가 없다).
    const key = "/api/matches?date=2025-06-01";
    const saved = fixtures[key]!;
    type Row = { status: string; actions: Record<string, unknown> };
    const rows = structuredClone(saved.body) as Row[];
    const [first, second] = rows;
    if (!first || !second) throw new Error("6월 1일 녹화 응답에 경기가 2개 이상 있어야 합니다");
    first.status = "SCHEDULED";
    first.actions = { ticketUrl: "https://www.ticketlink.co.kr/sports", highlightUrl: null };
    second.status = "CANCELED";
    second.actions = { ticketUrl: null, highlightUrl: null };
    fixtures[key] = { status: 200, body: rows };
    try {
      const main = await open("/games?date=2025-06-01", "5경기");
      const [scheduled, canceled] = Array.from(main.querySelectorAll<HTMLElement>("table.matches tbody tr"));
      if (!scheduled || !canceled) throw new Error("경기 목록 줄이 없습니다");
      const ticket = within(scheduled).getByRole("link", { name: "예매하기" });
      expect(ticket.getAttribute("href")).toBe("https://www.ticketlink.co.kr/sports");
      expect(within(canceled).queryAllByRole("link")).toHaveLength(0);
    } finally {
      fixtures[key] = saved;
    }
  });

  test("선수 기록: 처음에는 KBO 기록실처럼 규정타석·규정이닝 이상", async () => {
    await open("/players?season=2025", "규정타석 이상 (446타석)");
    expect(requested.some((u) => u.includes("minPa=446") && u.includes("sort=avg"))).toBe(true);
    reset();
    await open("/players?season=2025&type=pit", "규정이닝 이상 (144이닝)");
    expect(requested.some((u) => u.includes("minInnings=144") && u.includes("sort=era"))).toBe(true);
  });

  test("선수 기록: 필터·정렬·페이지는 서버에 넘긴다", async () => {
    await open("/players?season=2025&q=김도영", "김도영");
    expect(
      requested.some(
        (u) =>
          u.startsWith("/api/records/batters?") &&
          u.includes("keyword=%EA%B9%80%EB%8F%84%EC%98%81") &&
          u.includes("sort=avg") &&
          u.includes("order=desc"),
      ),
    ).toBe(true);
    reset();
    await open("/players?season=2025&type=pit&min=100&team=HT", "네일");
    expect(requested.some((u) => u.includes("minInnings=100") && u.includes("teamId="))).toBe(true);
  });

  test("선수 상세", async () => {
    await open("/player?id=264&type=bat&season=2025", "디아즈");
  });

  test("선수 비교: 기본 투수 쌍", async () => {
    await open("/compare?type=pit", "원태인");
    expect(screen.getAllByText("김택연").length).toBeGreaterThan(0);
    expect(requested.some((u) => u.startsWith("/api/records/pitchers/compare?"))).toBe(true);
  });

  test("검색: 선수와 팀", async () => {
    await open("/search?q=KIA", "KIA 타이거즈");
  });
});

test("같은 쿼리는 캐시에서 읽고 한 번만 요청한다", async () => {
  await qc.ensureQueryData(standingsQuery("2025"));
  await qc.ensureQueryData(standingsQuery("2025"));
  expect(requested.filter((u) => u === "/api/standings?season=2025")).toHaveLength(1);
});

describe("API 클라이언트 (axios)", () => {
  test("빈 조건은 쿼리에서 빼고 백엔드 순서대로 붙인다", () => {
    expect(serializeParams({ date: "2025-06-01", teamId: "", status: undefined })).toBe("date=2025-06-01");
    expect(apiClient.getUri({ url: ENDPOINTS.MATCHES, params: { date: "2025-06-01", teamId: 7 } })).toBe(
      "/api/matches?date=2025-06-01&teamId=7",
    );
  });

  test("실패 응답은 백엔드 ErrorResponse 의 코드를 담은 ApiError 로 바뀐다", async () => {
    const error = await fetchPlayer(999999).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: "P001" });
  });
});
