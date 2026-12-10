package com.studyfy.review;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.studyfy.support.StudentApiTestBase;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Weekly review over the demo student's past week (Mon 7 – Sun 13 Dec, reviewed on Monday 14 Dec, 09:00 Paris).
 * The seeded week: 12 blocks planned on six study days (520 min), 11 logged (390 min), one not logged (45 min),
 * Sunday kept free. 4 of 11 logged blocks were only partly done or felt too big, at 45 min each.
 */
class ReviewIntegrationTest extends StudentApiTestBase {
    @Autowired
    JdbcTemplate jdbc;

    private String review(String token) throws Exception {
        return mvc.perform(get("/api/review/week").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    private ResultActions decide(String token, String kind, String to, String choice) throws Exception {
        return mvc.perform(post("/api/review/decision").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"kind\":\"%s\",\"toValue\":\"%s\",\"choice\":\"%s\"}".formatted(kind, to, choice)));
    }

    private String demoStudent() throws Exception {
        String token = student();
        mvc.perform(post("/api/demo/seed").header("Authorization", bearer(token))).andExpect(status().isOk());
        return token;
    }

    private int profileSession(String token) throws Exception {
        String profile = mvc.perform(get("/api/profile").header("Authorization", bearer(token)))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(profile, "$.sessionLengthMin");
    }

    @Test
    void aNewStudentHasAnEmptyWeekAndNoSuggestion() throws Exception {
        String r = review(student());
        assertThat((String) JsonPath.read(r, "$.from")).isEqualTo("2026-12-07");
        assertThat((String) JsonPath.read(r, "$.to")).isEqualTo("2026-12-13");
        assertThat((Boolean) JsonPath.read(r, "$.hasData")).isFalse();
        assertThat((List<?>) JsonPath.read(r, "$.days")).hasSize(7);
        assertThat((Object) JsonPath.read(r, "$.suggestion")).isNull();
        assertThat((List<?>) JsonPath.read(r, "$.estimates")).isEmpty();
        mvc.perform(get("/api/review/week")).andExpect(status().isUnauthorized());
    }

    @Test
    void theReviewCountsWhatWasPlannedAndLogged() throws Exception {
        String token = demoStudent();
        String r = review(token);
        assertThat((Boolean) JsonPath.read(r, "$.hasData")).isTrue();
        assertThat((Integer) JsonPath.read(r, "$.plannedMin")).isEqualTo(520);
        assertThat((Integer) JsonPath.read(r, "$.loggedMin")).isEqualTo(390);
        assertThat((Integer) JsonPath.read(r, "$.notLoggedMin")).isEqualTo(45);
        assertThat((Map<String, Object>) JsonPath.read(r, "$.counts"))
                .containsEntry("done", 7).containsEntry("partial", 3).containsEntry("missed", 1)
                .containsEntry("notLogged", 1);
        assertThat((List<Integer>) JsonPath.read(r, "$.days[*].plannedMin")).containsExactly(90, 75, 90, 90, 85, 90, 0);
        assertThat((String) JsonPath.read(r, "$.days[6].kind")).isEqualTo("REST_DAY");
        assertThat((Integer) JsonPath.read(r, "$.restDaysKept")).isEqualTo(1);
        assertThat((Integer) JsonPath.read(r, "$.daysOverMax")).isZero();
        assertThat((Integer) JsonPath.read(r, "$.byTime[0].counts.done")).as("mornings").isEqualTo(7);
        assertThat((Map<String, Object>) JsonPath.read(r, "$.byTime[2].counts")).as("evenings")
                .containsEntry("done", 0).containsEntry("partial", 2).containsEntry("missed", 1)
                .containsEntry("notLogged", 1);
        assertThat((Integer) JsonPath.read(r, "$.estimates[0].tasks")).isEqualTo(2);
        assertThat((Double) JsonPath.read(r, "$.estimates[0].observedRatio")).isEqualTo(1.38);
        assertThat((Double) JsonPath.read(r, "$.estimates[0].plannerRatio")).isEqualTo(1.15);
        assertThat((String) JsonPath.read(r, "$.suggestion.kind")).isEqualTo("SESSION_LENGTH");
        assertThat((String) JsonPath.read(r, "$.suggestion.fromValue")).isEqualTo("50");
        assertThat((String) JsonPath.read(r, "$.suggestion.toValue")).isEqualTo("35");
        assertThat(stale(token)).as("the seeded week and the current plan agree").isFalse();
    }

    @Test
    void keepingTheSettingChangesNothingAndQuietsSuggestionsForAWeek() throws Exception {
        String token = demoStudent();
        decide(token, "SESSION_LENGTH", "35", "KEEP").andExpect(status().isOk())
                .andExpect(jsonPath("$.suggestion").doesNotExist())
                .andExpect(jsonPath("$.lastDecision.decision").value("KEPT"))
                .andExpect(jsonPath("$.lastDecision.nextSuggestionOn").value("2026-12-21"));
        assertThat(profileSession(token)).isEqualTo(50);
        assertThat(stale(token)).isFalse();
        decide(token, "SESSION_LENGTH", "35", "ACCEPT").andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("SUGGESTION_ALREADY_ANSWERED"));

        mvc.perform(get("/api/account/export").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.reviewDecisions[0].decision").value("KEPT"))
                .andExpect(jsonPath("$.reviewDecisions[0].to").value("35"));
    }

    @Test
    void acceptingChangesOneSettingAndThePlanOnlyThroughAPreview() throws Exception {
        String token = demoStudent();
        int versionBefore = JsonPath.read(plan(token), "$.plan.version");
        decide(token, "SESSION_LENGTH", "35", "ACCEPT").andExpect(status().isOk())
                .andExpect(jsonPath("$.lastDecision.decision").value("ACCEPTED"));
        assertThat(profileSession(token)).isEqualTo(35);
        String plan = plan(token);
        assertThat((Integer) JsonPath.read(plan, "$.plan.version")).as("not applied yet").isEqualTo(versionBefore);
        assertThat((Boolean) JsonPath.read(plan, "$.stale")).isTrue();
        String preview = preview(token);
        List<Integer> minutes = JsonPath.read(preview, "$.proposal.blocks[?(@.kind != 'BREAK')].minutes");
        assertThat(minutes).isNotEmpty().allSatisfy(m -> assertThat(m).isLessThanOrEqualTo(35));
        // the preview names the real cause: last week's misses were already handled by the current plan
        assertThat((List<String>) JsonPath.read(preview, "$.triggers")).as("why the update")
                .contains("SETTINGS_CHANGED").doesNotContain("MISS_REPORTED", "NEW_WORK");
        assertThat((List<String>) JsonPath.read(preview, "$.changes[?(@.title == 'Statistics problem set 5')].kind"))
                .containsExactly("SHORTER_BLOCKS");
        assertThat((List<String>) JsonPath.read(preview,
                "$.changes[?(@.title == 'Statistics problem set 5')].reasons[0].text")).singleElement().asString()
                .contains("35 min");
    }

    @Test
    void anOutdatedOrInvalidAnswerIsRefused() throws Exception {
        String token = demoStudent();
        decide(token, "SESSION_LENGTH", "30", "ACCEPT").andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("SUGGESTION_CHANGED"));
        decide(token, "WEEKLY_HOURS", "35", "ACCEPT").andExpect(status().isConflict());
        decide(token, "SESSION_LENGTH", "35", "MAYBE").andExpect(status().isBadRequest());
        mvc.perform(post("/api/review/decision").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content("{\"kind\":\"SESSION_LENGTH\"}"))
                .andExpect(status().isBadRequest());
        assertThat(profileSession(token)).isEqualTo(50);
        String student = student();
        decide(student, "SESSION_LENGTH", "35", "ACCEPT").andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("SUGGESTION_CHANGED"));
    }

    @Test
    void noticedSetsWhatTheStudentSaidNextToWhatTheirLogsShow() throws Exception {
        String token = demoStudent();
        String n = mvc.perform(get("/api/review/noticed").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat((String) JsonPath.read(n, "$.from")).isEqualTo("2026-11-16");
        assertThat((String) JsonPath.read(n, "$.to")).isEqualTo("2026-12-13");
        // done or partly done with time: 60+55+25+45+50+30+45 + 30+20+30 = 390 over 10 sessions
        assertThat((Integer) JsonPath.read(n, "$.statedSessionMin")).isEqualTo(50);
        assertThat((Integer) JsonPath.read(n, "$.avgSessionMin")).isEqualTo(39);
        assertThat((Integer) JsonPath.read(n, "$.sessions")).isEqualTo(10);
        assertThat((String) JsonPath.read(n, "$.statedTime")).isEqualTo("MORNING");
        assertThat((String) JsonPath.read(n, "$.bestTime")).isEqualTo("MORNING");
        assertThat((Integer) JsonPath.read(n, "$.bestTimeDone")).isEqualTo(7);
        assertThat((Integer) JsonPath.read(n, "$.timesCompared")).as("morning and evening have 3+ logs").isEqualTo(2);
        assertThat((Integer) JsonPath.read(n, "$.statedWeeklyHours")).isEqualTo(14);
        assertThat((Integer) JsonPath.read(n, "$.daysCovered")).as("data since Mon 7 Dec").isEqualTo(7);
        assertThat((Integer) JsonPath.read(n, "$.loggedMinPerWeek")).isEqualTo(390);
        assertThat((String) JsonPath.read(n, "$.estimates[0].type")).isEqualTo("READING");

        String fresh = mvc.perform(get("/api/review/noticed").header("Authorization", bearer(student())))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat((Boolean) JsonPath.read(fresh, "$.hasData")).isFalse();
        assertThat((Object) JsonPath.read(fresh, "$.avgSessionMin")).isNull();
        assertThat((Object) JsonPath.read(fresh, "$.bestTime")).isNull();
        assertThat((Object) JsonPath.read(fresh, "$.loggedMinPerWeek")).isNull();
    }

    @Test
    void deletingTheAccountRemovesReviewAnswers() throws Exception {
        String token = demoStudent();
        decide(token, "SESSION_LENGTH", "35", "KEEP").andExpect(status().isOk());
        String me = mvc.perform(get("/api/auth/me").header("Authorization", bearer(token)))
                .andReturn().getResponse().getContentAsString();
        long userId = ((Number) JsonPath.read(me, "$.id")).longValue();
        mvc.perform(delete("/api/account").header("Authorization", bearer(token))).andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("select count(*) from review_decision where user_id = ?", Integer.class, userId))
                .isZero();
    }
}
