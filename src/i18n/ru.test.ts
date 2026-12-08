import { describe, expect, it } from "vitest";
import { accountLine, errorText, formatImages, formatRange, formatResultDates, jobMessage, versionLine } from "./ru";

describe("ru", () => {
  it("counts images in Russian", () => {
    expect([1, 3, 5, 11, 21, 22].map(formatImages)).toEqual(["1 снимок", "3 снимка", "5 снимков", "11 снимков", "21 снимок", "22 снимка"]);
  });

  it("a v1 result is dated by its scene, a pipeline result by its interval and images", () => {
    const v1 = { scene_date: "2021-07-14", start_date: null, end_date: null, n_images: null };
    expect(formatResultDates(v1)).toBe("снимок 14 июля 2021 г.");
    const season = { scene_date: null, start_date: "2021-03-01", end_date: "2021-09-30", n_images: 7 };
    expect(formatResultDates(season)).toBe(`${formatRange("2021-03-01", "2021-09-30")} · 7 снимков`);
    expect(formatResultDates(season, true)).toBe(formatRange("2021-03-01", "2021-09-30"));
  });

  it("job messages of the runner in Russian, unknown ones as they are", () => {
    expect(jobMessage("imagery download failed")).toBe("Сбой загрузки снимков Sentinel-2. Попробуйте ещё раз.");
    expect(jobMessage("542 fields")).toBe("542 полей");
    expect(jobMessage("GPU busy: 6.2 GiB free, 10.5 GiB needed")).toBe("GPU занята другой задачей: свободно 6,2 из нужных 10,5 ГиБ, жду");
    expect(jobMessage("GPU busy: 2.0 GiB free, 15 GiB needed")).toBe("GPU занята другой задачей: свободно 2 из нужных 15 ГиБ, жду");
    expect(jobMessage("not started within 24 hours")).toBe("Раннер не взял задачу за 24 ч (сервер расчёта был недоступен): запустите её заново");
    expect(jobMessage("RuntimeError: out of memory")).toBe("RuntimeError: out of memory");
  });

  it("says the job limits in Russian, other errors as they are", () => {
    expect(errorText("at most 1 jobs in progress per user")).toBe("Не больше 1 задачи в работе одновременно: дождитесь окончания текущей");
    expect(errorText("at most 5 jobs per 24 hours per user")).toBe("Не больше 5 задач за сутки: лимит исчерпан, попробуйте позже");
    expect(errorText("the queue is full: at most 10 jobs wait for the runner")).toBe("Очередь расчёта заполнена (не больше 10 задач у всех): попробуйте позже");
    expect(errorText("lon/lat out of range")).toBe("lon/lat out of range");
  });

  it("the version line: the commit (else Cloudflare's id) and the day of the deploy; nothing when unknown", () => {
    const v = { commit: "fd400f4a", worker_version: "9a511902-1c2d-4e5f-8a9b-0123456789ab", deployed_at: "2026-12-02T12:00:00Z" };
    expect(versionLine(v)).toBe("Версия fd400f4a · 2 декабря 2026 г.");
    expect(versionLine({ ...v, commit: null })).toBe("Версия 9a511902 · 2 декабря 2026 г.");
    expect(versionLine({ ...v, deployed_at: null })).toBe("Версия fd400f4a");
    expect(versionLine({ commit: null, worker_version: null, deployed_at: null })).toBeNull();
  });

  it("the account line: role, a tester's end, jobs left", () => {
    const me = { role: "member" as const, expires_at: null, max_jobs_per_day: 20, jobs_today: 3 };
    expect(accountLine(me)).toBe("Участник · осталось задач на сутки: 17 из 20");
    expect(accountLine({ ...me, role: "owner", max_jobs_per_day: null })).toBe("Владелец");
    expect(accountLine({ role: "tester", expires_at: "2026-12-06T10:00:00Z", max_jobs_per_day: 5, jobs_today: 7 })).toBe(
      "Тестовый доступ до 6 декабря · осталось задач на сутки: 0 из 5",
    );
  });
});
