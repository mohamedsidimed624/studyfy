package com.studyfy.support;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.http.MediaType;

/**
 * A student in Europe/Paris with clear limits, at a fixed time: Monday 14 Dec 2026, 09:00 local
 * (studies Mon–Fri, Sunday is a rest day, at most 180 min a day, nothing after 21:00, mornings, 50-min sessions).
 */
public abstract class StudentApiTestBase extends ApiTestBase {
    protected static final Instant MONDAY_9_PARIS = Instant.parse("2026-12-14T08:00:00Z");
    protected static final String MONDAY = "2026-12-14";
    protected static final int MAX_PER_DAY = 180;

    @BeforeEach
    void pinClock() {
        clock.set(MONDAY_9_PARIS);
    }

    /** Moves "now" to the given local time in Paris (UTC+1 in December). */
    protected void setParisTime(String date, int hour, int minute) {
        clock.set(Instant.parse("%sT%02d:%02d:00Z".formatted(date, hour - 1, minute)));
    }

    protected String student() throws Exception {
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

    protected long addTask(String token, String title, String type, String due, int estimate, int importance)
            throws Exception {
        String body = """
                {"title":"%s","type":"%s","dueDate":%s,"estimateMin":%d,"importance":%d}"""
                .formatted(title, type, due == null ? "null" : "\"" + due + "\"", estimate, importance);
        String json = mvc.perform(post("/api/tasks").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }

    protected String generate(String token) throws Exception {
        return mvc.perform(post("/api/plan/generate").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    protected String plan(String token) throws Exception {
        return mvc.perform(get("/api/plan").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    protected String today(String token) throws Exception {
        return mvc.perform(get("/api/today").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    protected String preview(String token) throws Exception {
        return mvc.perform(post("/api/adapt/preview").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    protected boolean stale(String token) throws Exception {
        return JsonPath.read(plan(token), "$.stale");
    }

    /** Work (non-break) blocks of a plan JSON, optionally only for one date. */
    protected static List<Map<String, Object>> workBlocks(String planJson, String path, String date) {
        List<Map<String, Object>> blocks = JsonPath.read(planJson, path);
        return blocks.stream().filter(b -> !"BREAK".equals(b.get("kind")))
                .filter(b -> date == null || date.equals(b.get("date"))).toList();
    }

    protected static long id(Map<String, Object> block) {
        return ((Number) block.get("id")).longValue();
    }
}
