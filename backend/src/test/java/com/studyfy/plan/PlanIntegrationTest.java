package com.studyfy.plan;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.studyfy.support.ApiTestBase;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Plan API against the real database at a fixed time: Monday 14 Dec 2026, 08:00 UTC = 09:00 in Europe/Paris.
 * Checks the wellbeing guarantees end to end (rest days, daily cap, protected evening, nothing in the past),
 * idempotent generation, staleness, ownership, export and delete.
 */
class PlanIntegrationTest extends ApiTestBase {
    static final Instant MONDAY_9_PARIS = Instant.parse("2026-12-14T08:00:00Z");
    static final int MAX_PER_DAY = 180;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void pinClock() {
        clock.set(MONDAY_9_PARIS);
    }

    private String studentWithLimits() throws Exception {
        String token = registerAndGetToken();
        mvc.perform(patch("/api/profile").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"weeklyHours":12,"studyDays":["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY"],
                                 "restDays":["SUNDAY"],"maxMinutesPerDay":%d,"noStudyAfter":"21:00",
                                 "preferredTime":"MORNING","sessionLengthMin":50,"timezone":"Europe/Paris",
                                 "consentData":true,"onboardingCompleted":true}""".formatted(MAX_PER_DAY)))
                .andExpect(status().isOk());
        return token;
    }

    private long addTask(String token, String title, String type, String due, int estimate, int importance)
            throws Exception {
        String body = """
                {"title":"%s","type":"%s","dueDate":%s,"estimateMin":%d,"importance":%d}"""
                .formatted(title, type, due == null ? "null" : "\"" + due + "\"", estimate, importance);
        String json = mvc.perform(post("/api/tasks").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }

    private String generate(String token) throws Exception {
        return mvc.perform(post("/api/plan/generate").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    private String current(String token) throws Exception {
        return mvc.perform(get("/api/plan").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    @Test
    void firstPlanRespectsLimitsAndExplainsEveryBlock() throws Exception {
        String token = studentWithLimits();
        addTask(token, "Statistics problem set 5", "PROBLEM_SET", "2026-12-17", 240, 4);
        addTask(token, "Biology chapter 7", "READING", null, 120, 3);

        String before = current(token);
        assertThat((Object) JsonPath.read(before, "$.plan")).isNull();
        assertThat((Boolean) JsonPath.read(before, "$.stale")).isTrue();

        String plan = generate(token);
        assertThat((Integer) JsonPath.read(plan, "$.version")).isEqualTo(1);
        assertThat((String) JsonPath.read(plan, "$.startDate")).isEqualTo("2026-12-14");
        assertThat((String) JsonPath.read(plan, "$.verdict")).isEqualTo("ON_TRACK");
        assertThat((String) JsonPath.read(plan, "$.limits.noStudyAfter")).startsWith("21:00");

        List<Map<String, Object>> blocks = JsonPath.read(plan, "$.blocks");
        assertThat(blocks).isNotEmpty();
        Map<String, Integer> studyMinutesPerDay = new HashMap<>();
        for (Map<String, Object> b : blocks) {
            LocalDate date = LocalDate.parse((String) b.get("date"));
            LocalTime start = LocalTime.parse((String) b.get("start"));
            LocalTime end = LocalTime.parse((String) b.get("end"));
            assertThat(date.getDayOfWeek()).as("no blocks on rest or non-study days")
                    .isNotIn(DayOfWeek.SATURDAY, DayOfWeek.SUNDAY);
            assertThat(end).as("protected evening").isBeforeOrEqualTo(LocalTime.of(21, 0));
            if (date.equals(LocalDate.of(2026, 12, 14))) {
                assertThat(start).as("nothing planned in the past").isAfterOrEqualTo(LocalTime.of(9, 0));
            }
            List<Map<String, Object>> reasons = (List<Map<String, Object>>) b.get("reasons");
            assertThat(reasons).as("every block explains itself").isNotEmpty();
            assertThat((String) reasons.get(0).get("text")).isNotBlank();
            if (!"BREAK".equals(b.get("kind"))) {
                studyMinutesPerDay.merge((String) b.get("date"), (Integer) b.get("minutes"), Integer::sum);
            }
        }
        assertThat(studyMinutesPerDay.values()).as("daily cap").allMatch(m -> m <= MAX_PER_DAY);
        int problemSetMinutes = blocks.stream()
                .filter(b -> ((String) b.get("title")).startsWith("Statistics") && !"BREAK".equals(b.get("kind")))
                .mapToInt(b -> (Integer) b.get("minutes")).sum();
        assertThat(problemSetMinutes).as("the dated task is fully planned before its due date").isGreaterThanOrEqualTo(240);

        List<Map<String, Object>> days = JsonPath.read(plan, "$.days");
        assertThat(days).hasSize(7);
        assertThat(days).filteredOn(d -> "2026-12-20".equals(d.get("date")))
                .first().satisfies(d -> assertThat(d.get("status")).isEqualTo("REST_DAY"));
    }

    @Test
    void generateIsIdempotentAndChangesMakeThePlanStale() throws Exception {
        String token = studentWithLimits();
        long taskId = addTask(token, "Essay outline", "WRITING", "2026-12-18", 90, 3);

        generate(token);
        String again = generate(token);
        assertThat((Integer) JsonPath.read(again, "$.version")).as("same inputs, same version").isEqualTo(1);
        assertThat((Boolean) JsonPath.read(current(token), "$.stale")).isFalse();

        clock.set(MONDAY_9_PARIS.plusSeconds(3 * 3600));
        assertThat((Boolean) JsonPath.read(current(token), "$.stale")).as("time of day alone does not invalidate")
                .isFalse();

        addTask(token, "Lab report", "WRITING", "2026-12-16", 60, 4);
        assertThat((Boolean) JsonPath.read(current(token), "$.stale")).isTrue();
        assertThat((Integer) JsonPath.read(generate(token), "$.version")).isEqualTo(2);

        mvc.perform(delete("/api/tasks/" + taskId).header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        assertThat((Boolean) JsonPath.read(current(token), "$.stale")).isTrue();

        clock.set(MONDAY_9_PARIS.plusSeconds(24 * 3600));
        String nextDay = generate(token);
        assertThat((String) JsonPath.read(nextDay, "$.startDate")).as("a new day starts a new plan").isEqualTo("2026-12-15");
    }

    @Test
    void overcommittedWeekGetsVerdictAndOptionsButNeverExceedsTheCap() throws Exception {
        String token = studentWithLimits();
        addTask(token, "Exam prep: statistics", "EXAM_PREP", "2026-12-15", 600, 5);
        addTask(token, "Biology reading", "READING", "2026-12-16", 240, 2);

        String plan = generate(token);
        assertThat((String) JsonPath.read(plan, "$.verdict")).isEqualTo("OVERCOMMITTED");
        List<Map<String, Object>> options = JsonPath.read(plan, "$.options");
        assertThat(options).hasSizeGreaterThanOrEqualTo(2);
        assertThat(options).allSatisfy(o -> assertThat((String) o.get("text")).isNotBlank());
        List<Map<String, Object>> unscheduled = JsonPath.read(plan, "$.unscheduled");
        assertThat(unscheduled).isNotEmpty().allSatisfy(u -> assertThat((String) u.get("text")).isNotBlank());

        List<Map<String, Object>> days = JsonPath.read(plan, "$.days");
        assertThat(days).allSatisfy(d -> assertThat((Integer) d.get("plannedMin"))
                .isLessThanOrEqualTo(Math.min(MAX_PER_DAY, (Integer) d.get("capacityMin"))));
    }

    @Test
    void plansArePrivateExportedAndDeletedWithTheAccount() throws Exception {
        String owner = studentWithLimits();
        addTask(owner, "Statistics problem set 5", "PROBLEM_SET", "2026-12-17", 120, 3);
        generate(owner);

        String other = studentWithLimits();
        assertThat((Object) JsonPath.read(current(other), "$.plan")).as("another student sees nothing").isNull();

        mvc.perform(get("/api/account/export").header("Authorization", bearer(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.plans.length()").value(1))
                .andExpect(jsonPath("$.plans[0].blocks.length()").isNumber());

        long userId = ((Number) JsonPath.read(mvc.perform(get("/api/auth/me").header("Authorization", bearer(owner)))
                .andReturn().getResponse().getContentAsString(), "$.id")).longValue();
        mvc.perform(delete("/api/account").header("Authorization", bearer(owner))).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from plan_run where user_id = ?", Integer.class, userId)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from plan_block where user_id = ?", Integer.class, userId)).isZero();
    }

    @Test
    void planEndpointsNeedAuthentication() throws Exception {
        mvc.perform(get("/api/plan")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/plan/generate")).andExpect(status().isUnauthorized());
    }
}
