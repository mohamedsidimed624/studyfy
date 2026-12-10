package com.studyfy.tracking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.studyfy.support.StudentApiTestBase;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

/** Check-ins, session logs and the Today screen against the real database at Monday 09:00 (Paris). */
class TrackingIntegrationTest extends StudentApiTestBase {
    @Autowired
    JdbcTemplate jdbc;

    private ResultActions checkIn(String token, String day, String body) throws Exception {
        return mvc.perform(put("/api/checkins/" + day).header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions log(String token, String body) throws Exception {
        return mvc.perform(post("/api/sessions").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    @Test
    void checkInIsSavedReplacedAndLimitedToANearbyDay() throws Exception {
        String token = student();
        checkIn(token, MONDAY, """
                {"availableMin":120,"energy":2,"focus":3}""").andExpect(status().isOk())
                .andExpect(jsonPath("$.day").value(MONDAY)).andExpect(jsonPath("$.energy").value(2));
        checkIn(token, MONDAY, """
                {"energy":1}""").andExpect(status().isOk())
                .andExpect(jsonPath("$.energy").value(1))
                .andExpect(jsonPath("$.availableMin").doesNotExist());
        mvc.perform(get("/api/checkins/" + MONDAY).header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.energy").value(1));

        checkIn(token, "2026-12-12", "{}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("CHECKIN_DATE_OUT_OF_RANGE"));
        checkIn(token, "2026-12-21", "{}").andExpect(status().isBadRequest());
        checkIn(token, "2026-12-13", "{}").andExpect(status().isOk()); // yesterday is fine
        checkIn(token, MONDAY, """
                {"energy":4}""").andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("VALIDATION_FAILED"));
        checkIn(token, MONDAY, """
                {"availableMin":-5}""").andExpect(status().isBadRequest());
        mvc.perform(get("/api/checkins/2026-12-15").header("Authorization", bearer(token)))
                .andExpect(status().isNotFound());
    }

    @Test
    void lowEnergyAndLessTimeShrinkTodayInTheNextPlan() throws Exception {
        String token = student();
        addTask(token, "Statistics problem set 5", "PROBLEM_SET", "2026-12-18", 300, 4);
        addTask(token, "Biology chapter 7", "READING", "2026-12-18", 240, 3);
        String first = generate(token);
        int mondayBefore = workBlocks(first, "$.blocks", MONDAY).stream().mapToInt(b -> (Integer) b.get("minutes")).sum();
        assertThat(mondayBefore).isPositive();

        checkIn(token, MONDAY, """
                {"availableMin":60,"energy":1,"focus":2}""").andExpect(status().isOk());
        assertThat(stale(token)).as("a check-in that changes today makes the plan out of date").isTrue();

        String p = preview(token);
        int mondayAfter = workBlocks(p, "$.proposal.blocks", MONDAY).stream().mapToInt(b -> (Integer) b.get("minutes")).sum();
        assertThat(mondayAfter).as("today is lighter and within the 60 minutes available").isLessThan(mondayBefore)
                .isLessThanOrEqualTo(60);
        List<String> kinds = JsonPath.read(p, "$.changes[*].kind");
        assertThat(kinds).contains("LIGHTER_DAY");
        List<String> triggers = JsonPath.read(p, "$.triggers");
        assertThat(triggers).contains("LOW_ENERGY");
    }

    @Test
    void loggingABlockUpdatesItsStatusAndTodayWithoutMakingThePlanStale() throws Exception {
        String token = student();
        long taskId = addTask(token, "Biology chapter 7", "READING", "2026-12-15", 100, 3);
        String plan = generate(token);
        List<Map<String, Object>> monday = workBlocks(plan, "$.blocks", MONDAY);
        assertThat(monday).isNotEmpty();
        long blockId = id(monday.get(0));
        int planned = (Integer) monday.get(0).get("minutes");

        log(token, """
                {"blockId":%d,"outcome":"DONE"}""".formatted(blockId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.actualMin").value(planned))
                .andExpect(jsonPath("$.taskFinished").value(false));
        assertThat(stale(token)).as("progress alone does not change the plan").isFalse();
        String afterLog = plan(token);
        assertThat(workBlocks(afterLog, "$.plan.blocks", MONDAY).get(0).get("status")).isEqualTo("DONE");

        String today = today(token);
        assertThat((Integer) JsonPath.read(today, "$.doneMin")).isEqualTo(planned);
        assertThat((String) JsonPath.read(today, "$.items[0].status")).isEqualTo("DONE");

        // logging again replaces the earlier log (one log per block)
        log(token, """
                {"blockId":%d,"outcome":"PARTIAL","actualMin":20,"reason":"RAN_OUT_OF_TIME"}""".formatted(blockId))
                .andExpect(status().isOk()).andExpect(jsonPath("$.outcome").value("PARTIAL"));
        assertThat((Integer) JsonPath.read(today(token), "$.doneMin")).isEqualTo(20);

        mvc.perform(delete("/api/sessions/" + blockId).header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        assertThat((Integer) JsonPath.read(today(token), "$.doneMin")).isZero();
        assertThat((String) JsonPath.read(today(token), "$.items[0].status")).isEqualTo("PLANNED");

        log(token, """
                {"blockId":%d,"outcome":"DONE","actualMin":45,"finishesTask":true}""".formatted(blockId))
                .andExpect(status().isOk()).andExpect(jsonPath("$.taskFinished").value(true));
        mvc.perform(get("/api/tasks").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$[?(@.id == %d)].status".formatted(taskId)).value("DONE"));
        assertThat(stale(token)).as("a finished task frees its remaining blocks").isTrue();
    }

    @Test
    void invalidLogsAreRefusedWithClearCodes() throws Exception {
        String token = student();
        addTask(token, "Statistics problem set 5", "PROBLEM_SET", "2026-12-18", 300, 4);
        String plan = generate(token);
        List<Map<String, Object>> blocks = JsonPath.read(plan, "$.blocks");
        long work = id(workBlocks(plan, "$.blocks", MONDAY).get(0));
        long brk = blocks.stream().filter(b -> "BREAK".equals(b.get("kind"))).map(b -> id(b)).findFirst().orElseThrow();
        long future = id(workBlocks(plan, "$.blocks", null).stream().filter(b -> !MONDAY.equals(b.get("date")))
                .findFirst().orElseThrow());

        log(token, """
                {"blockId":%d,"outcome":"PARTIAL"}""".formatted(work)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("ACTUAL_MINUTES_REQUIRED"));
        log(token, """
                {"blockId":%d,"outcome":"DONE","reason":"AVOIDED"}""".formatted(work)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("REASON_ONLY_FOR_MISSES"));
        log(token, """
                {"blockId":%d,"outcome":"MISSED","finishesTask":true}""".formatted(work)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("CANNOT_FINISH_WITHOUT_WORK"));
        log(token, """
                {"blockId":%d,"outcome":"DONE"}""".formatted(brk)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("CANNOT_LOG_BREAK"));
        log(token, """
                {"blockId":%d,"outcome":"DONE"}""".formatted(future)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("BLOCK_NOT_STARTED"));
        log(token, """
                {"blockId":%d,"outcome":"MAYBE"}""".formatted(work)).andExpect(status().isBadRequest());
        log(token, """
                {"blockId":%d,"outcome":"MISSED","reason":"BORED"}""".formatted(work)).andExpect(status().isBadRequest());

        String other = student();
        log(other, """
                {"blockId":%d,"outcome":"DONE"}""".formatted(work)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/sessions/" + work).header("Authorization", bearer(other)))
                .andExpect(status().isNotFound());
    }

    @Test
    void todayIsCappedSuggestsAFirstStepAndSaysWhenItIsEnough() throws Exception {
        String token = student();
        long hard = addTask(token, "Statistics problem set 5", "PROBLEM_SET", "2026-12-15", 150, 5);
        addTask(token, "Biology chapter 7", "READING", "2026-12-18", 40, 2);
        generate(token);

        String today = today(token);
        assertThat((String) JsonPath.read(today, "$.date")).isEqualTo(MONDAY);
        assertThat((String) JsonPath.read(today, "$.dayStatus")).isEqualTo("STUDY");
        assertThat((Boolean) JsonPath.read(today, "$.planCoversToday")).isTrue();
        assertThat((String) JsonPath.read(today, "$.noStudyAfter")).startsWith("21:00");
        List<Map<String, Object>> items = JsonPath.read(today, "$.items");
        List<Map<String, Object>> work = items.stream().filter(i -> !"BREAK".equals(i.get("kind"))).toList();
        assertThat(work).isNotEmpty().hasSizeLessThanOrEqualTo(5);
        assertThat(items.get(0).get("kind")).as("the list starts with work, not a break").isNotEqualTo("BREAK");
        assertThat(items.get(items.size() - 1).get("kind")).isNotEqualTo("BREAK");

        Map<String, Object> hardItem = work.stream().filter(i -> ((Number) i.get("taskId")).longValue() == hard)
                .findFirst().orElseThrow();
        assertThat(hardItem.get("hard")).isEqualTo(true);
        assertThat(hardItem.get("firstStep")).isEqualTo("Attempt problem 1 only.");
        assertThat(hardItem.get("firstStepSuggested")).isEqualTo(true);
        assertThat(hardItem.get("canSplit")).isEqualTo(true);
        assertThat(hardItem.get("suggestSplit")).isEqualTo(true);
        assertThat((Boolean) JsonPath.read(today, "$.enough")).isFalse();

        for (Map<String, Object> i : work) {
            log(token, i);
        }
        String done = today(token);
        assertThat((Boolean) JsonPath.read(done, "$.enough")).isTrue();
        assertThat((Integer) JsonPath.read(done, "$.doneMin")).isEqualTo(JsonPath.read(done, "$.plannedMin"));
    }

    private void log(String token, Map<String, Object> item) throws Exception {
        log(token, """
                {"blockId":%d,"outcome":"DONE"}""".formatted(((Number) item.get("blockId")).longValue()))
                .andExpect(status().isOk());
    }

    @Test
    void restDayShowsAsRestAndCheckInsSessionsAndDecisionsAreExportedAndDeleted() throws Exception {
        String token = student();
        addTask(token, "Biology chapter 7", "READING", "2026-12-18", 60, 3);
        generate(token);
        long block = id(workBlocks(plan(token), "$.plan.blocks", MONDAY).get(0));
        checkIn(token, MONDAY, """
                {"availableMin":90,"energy":2,"focus":2}""").andExpect(status().isOk());
        log(token, """
                {"blockId":%d,"outcome":"MISSED","reason":"UNEXPECTED"}""".formatted(block)).andExpect(status().isOk());

        mvc.perform(get("/api/account/export").header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.checkIns.length()").value(1))
                .andExpect(jsonPath("$.sessions.length()").value(1))
                .andExpect(jsonPath("$.sessions[0].reason").value("UNEXPECTED"))
                .andExpect(jsonPath("$.replanDecisions.length()").value(0));

        setParisTime("2026-12-20", 10, 0); // Sunday, the rest day
        assertThat((String) JsonPath.read(today(token), "$.dayStatus")).isEqualTo("REST_DAY");

        long userId = ((Number) JsonPath.read(mvc.perform(get("/api/auth/me").header("Authorization", bearer(token)))
                .andReturn().getResponse().getContentAsString(), "$.id")).longValue();
        mvc.perform(delete("/api/account").header("Authorization", bearer(token))).andExpect(status().isNoContent());
        for (String table : List.of("check_in", "session_log", "adaptation_event", "plan_run")) {
            assertThat(jdbc.queryForObject("select count(*) from " + table + " where user_id = ?", Integer.class, userId))
                    .as(table + " rows are deleted with the account").isZero();
        }
    }

    @Test
    void trackingEndpointsNeedAuthentication() throws Exception {
        mvc.perform(get("/api/today")).andExpect(status().isUnauthorized());
        mvc.perform(put("/api/checkins/" + MONDAY).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/sessions").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/adapt/preview")).andExpect(status().isUnauthorized());
    }
}
