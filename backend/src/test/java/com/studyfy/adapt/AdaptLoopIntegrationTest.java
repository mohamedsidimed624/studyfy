package com.studyfy.adapt;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.studyfy.support.StudentApiTestBase;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * The full loop: plan → a block doesn't happen (with a reason) → replan preview → accept or reject.
 * Preview never changes the active plan; apply is idempotent and refuses an outdated preview.
 */
class AdaptLoopIntegrationTest extends StudentApiTestBase {
    @Autowired
    JdbcTemplate jdbc;

    private void logMiss(String token, long blockId, String reason) throws Exception {
        mvc.perform(post("/api/sessions").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"blockId":%d,"outcome":"MISSED","reason":"%s"}""".formatted(blockId, reason)))
                .andExpect(status().isOk());
    }

    private String apply(String token, long proposalId) throws Exception {
        return mvc.perform(post("/api/adapt/" + proposalId + "/apply").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    private static long proposalId(String preview) {
        return ((Number) JsonPath.read(preview, "$.proposalId")).longValue();
    }

    private long userId(String token) throws Exception {
        return ((Number) JsonPath.read(mvc.perform(get("/api/auth/me").header("Authorization", bearer(token)))
                .andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }

    @Test
    void tooBigMissIsReplannedInShorterBlocksWithoutCrammingAndOnlyAfterTheStudentAccepts() throws Exception {
        String token = student();
        long essay = addTask(token, "History essay draft", "WRITING", "2026-12-18", 200, 4);
        addTask(token, "Biology chapter 7", "READING", "2026-12-17", 120, 3);
        String v1 = generate(token);
        Map<String, Object> first = workBlocks(v1, "$.blocks", null).stream()
                .filter(b -> ((Number) b.get("taskId")).longValue() == essay && MONDAY.equals(b.get("date")))
                .findFirst().orElseThrow();

        logMiss(token, id(first), "TOO_BIG");
        assertThat(stale(token)).as("a reported miss makes the plan out of date").isTrue();

        String preview = preview(token);
        assertThat((Integer) JsonPath.read(preview, "$.basedOnVersion")).isEqualTo(1);
        assertThat((Boolean) JsonPath.read(preview, "$.upToDate")).isFalse();
        assertThat((Boolean) JsonPath.read(preview, "$.noChanges")).isFalse();
        List<String> triggers = JsonPath.read(preview, "$.triggers");
        assertThat(triggers).contains("MISS_REPORTED");
        List<Map<String, Object>> changes = JsonPath.read(preview, "$.changes");
        assertThat(changes).isNotEmpty().allSatisfy(c -> {
            List<Map<String, Object>> reasons = (List<Map<String, Object>>) c.get("reasons");
            assertThat(reasons).as("every change explains itself").isNotEmpty();
            assertThat((String) reasons.get(0).get("text")).isNotBlank();
        });
        Map<String, Object> essayChange = changes.stream()
                .filter(c -> c.get("taskId") != null && ((Number) c.get("taskId")).longValue() == essay)
                .findFirst().orElseThrow();
        assertThat(essayChange.get("kind")).isEqualTo("SHORTER_BLOCKS");

        List<Map<String, Object>> proposed = workBlocks(preview, "$.proposal.blocks", null);
        assertThat(proposed).filteredOn(b -> ((Number) b.get("taskId")).longValue() == essay)
                .isNotEmpty().allSatisfy(b -> assertThat((Integer) b.get("minutes")).isLessThanOrEqualTo(25));
        Map<String, Integer> perDay = new HashMap<>();
        proposed.forEach(b -> perDay.merge((String) b.get("date"), (Integer) b.get("minutes"), Integer::sum));
        assertThat(perDay.values()).as("no cramming: the daily cap still holds").allMatch(m -> m <= MAX_PER_DAY);
        assertThat(proposed).allSatisfy(b -> {
            assertThat(LocalTime.parse((String) b.get("end"))).isBeforeOrEqualTo(LocalTime.of(21, 0));
            assertThat(LocalDate.parse((String) b.get("date")).getDayOfWeek().getValue()).isLessThanOrEqualTo(5);
        });

        assertThat((Integer) JsonPath.read(plan(token), "$.plan.version")).as("preview changes nothing").isEqualTo(1);

        long id = proposalId(preview);
        String applied = apply(token, id);
        assertThat((Integer) JsonPath.read(applied, "$.version")).isEqualTo(2);
        assertThat((Integer) JsonPath.read(apply(token, id), "$.version")).as("apply is idempotent").isEqualTo(2);
        String now = plan(token);
        assertThat((Integer) JsonPath.read(now, "$.plan.version")).isEqualTo(2);
        assertThat((Boolean) JsonPath.read(now, "$.stale")).isFalse();
        assertThat(jdbc.queryForObject("select count(*) from adaptation_event where user_id = ? and decision = 'ACCEPTED'",
                Integer.class, userId(token))).isEqualTo(1);
        assertThat((Boolean) JsonPath.read(preview(token), "$.upToDate")).as("nothing left to change").isTrue();

        // blocks of the replaced version can no longer be logged; the new plan's can, without re-offering a replan
        long oldBlock = id(workBlocks(v1, "$.blocks", MONDAY).stream()
                .filter(b -> "PLANNED".equals(b.get("status"))).findFirst().orElseThrow());
        mvc.perform(post("/api/sessions").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"blockId\":%d,\"outcome\":\"DONE\"}".formatted(oldBlock)))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("BLOCK_NOT_IN_CURRENT_PLAN"));
        long rescheduled = id(workBlocks(now, "$.plan.blocks", MONDAY).stream()
                .filter(b -> ((Number) b.get("taskId")).longValue() == essay).findFirst().orElseThrow());
        mvc.perform(post("/api/sessions").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"blockId\":%d,\"outcome\":\"DONE\"}".formatted(rescheduled)))
                .andExpect(status().isOk());
        assertThat(stale(token)).as("doing the rescheduled work does not nag for another replan").isFalse();
    }

    @Test
    void aTaskWhoseEstimateIsUsedUpIsListedNotCalledFinished() throws Exception {
        String token = student();
        long set = addTask(token, "Statistics problem set", "PROBLEM_SET", "2026-12-18", 60, 3);
        String v1 = generate(token);
        Map<String, Object> first = workBlocks(v1, "$.blocks", null).stream()
                .filter(b -> ((Number) b.get("taskId")).longValue() == set).findFirst().orElseThrow();
        // the student logs the whole estimate as done, but doesn't say the task is finished
        mvc.perform(post("/api/sessions").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"blockId\":%d,\"outcome\":\"DONE\",\"actualMin\":60}".formatted(id(first))))
                .andExpect(status().isOk());
        // logged minutes alone don't make the plan out of date; the next morning's update is where it shows
        assertThat((Boolean) JsonPath.read(preview(token), "$.upToDate")).isTrue();
        setParisTime("2026-12-15", 9, 0);

        String preview = preview(token);
        List<String> triggers = JsonPath.read(preview, "$.triggers");
        assertThat(triggers).as("nothing was finished").doesNotContain("TASK_FINISHED");
        List<Map<String, Object>> changes = JsonPath.read(preview, "$.changes");
        List<Map<String, Object>> forSet = changes.stream()
                .filter(c -> c.get("taskId") != null && ((Number) c.get("taskId")).longValue() == set).toList();
        assertThat(forSet).singleElement().satisfies(c -> {
            assertThat(c.get("kind")).isEqualTo("DEFERRED");
            List<Map<String, Object>> reasons = (List<Map<String, Object>>) c.get("reasons");
            assertThat(reasons.get(0).get("code")).isEqualTo("ESTIMATE_USED_UP");
            assertThat((String) reasons.get(0).get("text")).contains("expected to take").doesNotContain("Finished or removed");
        });
        assertThat(workBlocks(preview, "$.proposal.blocks", null))
                .as("no time is invented for it").noneMatch(b -> ((Number) b.get("taskId")).longValue() == set);

        apply(token, proposalId(preview));
        String now = plan(token);
        List<Map<String, Object>> unscheduled = JsonPath.read(now, "$.plan.unscheduled");
        assertThat(unscheduled).as("still open, so still visible").anySatisfy(u -> {
            assertThat(((Number) u.get("taskId")).longValue()).isEqualTo(set);
            assertThat(u.get("reason")).isEqualTo("ESTIMATE_USED_UP");
        });

        // a bigger estimate gives it time again
        mvc.perform(put("/api/tasks/" + set).header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Statistics problem set","type":"PROBLEM_SET","dueDate":"2026-12-18","importance":3,
                                 "estimateMin":90,"status":"TODO"}"""))
                .andExpect(status().isOk());
        assertThat(workBlocks(preview(token), "$.proposal.blocks", null))
                .filteredOn(b -> ((Number) b.get("taskId")).longValue() == set)
                .extracting(b -> (Integer) b.get("minutes")).containsExactly(30);
    }

    @Test
    void calibrationComparesLoggedTimeWithTheFirstEstimateNotARaisedOne() throws Exception {
        String token = student();
        long set = addTask(token, "Statistics problem set", "PROBLEM_SET", "2026-12-18", 60, 3);
        long reading = addTask(token, "Biology chapter", "READING", "2026-12-18", 50, 3);
        String v1 = generate(token);
        Map<String, Object> first = workBlocks(v1, "$.blocks", null).stream()
                .filter(b -> ((Number) b.get("taskId")).longValue() == set).findFirst().orElseThrow();
        LocalDate day = LocalDate.parse((String) first.get("date"));
        setParisTime(day.toString(), 22, 0);
        mvc.perform(post("/api/sessions").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"blockId\":%d,\"outcome\":\"DONE\",\"actualMin\":60}".formatted(id(first))))
                .andExpect(status().isOk());
        putEstimate(token, set, "Statistics problem set", "PROBLEM_SET", 90);
        putEstimate(token, reading, "Biology chapter", "READING", 70);
        String tasks = mvc.perform(get("/api/tasks").header("Authorization", bearer(token)))
                .andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<List<Integer>>read(tasks, "$[?(@.id == %d)].firstEstimateMin".formatted(set)))
                .as("raised after work was logged: the forecast stays").containsExactly(60);
        assertThat(JsonPath.<List<Integer>>read(tasks, "$[?(@.id == %d)].firstEstimateMin".formatted(reading)))
                .as("changed before any work: still the forecast").containsExactly(70);

        setParisTime(day.plusDays(1).toString(), 9, 0);
        String preview = preview(token);
        apply(token, proposalId(preview));
        Map<String, Object> rest = workBlocks(plan(token), "$.plan.blocks", null).stream()
                .filter(b -> ((Number) b.get("taskId")).longValue() == set).findFirst().orElseThrow();
        assertThat((Integer) rest.get("minutes")).as("the raised estimate is planned as given").isEqualTo(30);
        setParisTime((String) rest.get("date"), 22, 0);
        mvc.perform(post("/api/sessions").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"blockId\":%d,\"outcome\":\"DONE\",\"actualMin\":30,\"finishesTask\":true}"
                                .formatted(id(rest))))
                .andExpect(status().isOk());

        // 90 min logged against a first estimate of 60: one sample of 1.5, shrunk towards 1 -> 1.13 (not 1.0)
        assertThat(((Number) JsonPath.read(preview(token), "$.proposal.ratios.PROBLEM_SET")).doubleValue()).isEqualTo(1.13);
    }

    private void putEstimate(String token, long id, String title, String type, int minutes) throws Exception {
        mvc.perform(put("/api/tasks/" + id).header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"%s","type":"%s","dueDate":"2026-12-18","importance":3,"estimateMin":%d,"status":"TODO"}"""
                                .formatted(title, type, minutes)))
                .andExpect(status().isOk());
    }

    @Test
    void anOutdatedPreviewCannotBeApplied() throws Exception {
        String token = student();
        long task = addTask(token, "Statistics problem set 5", "PROBLEM_SET", "2026-12-18", 200, 4);
        String v1 = generate(token);
        long block = id(workBlocks(v1, "$.blocks", MONDAY).stream()
                .filter(b -> ((Number) b.get("taskId")).longValue() == task).findFirst().orElseThrow());
        logMiss(token, block, "AVOIDED");
        String preview = preview(token);
        List<Map<String, Object>> starter = workBlocks(preview, "$.proposal.blocks", null).stream()
                .filter(b -> ((List<Map<String, Object>>) b.get("reasons")).stream()
                        .anyMatch(r -> "STARTER_STEP".equals(r.get("code")))).toList();
        assertThat(starter).as("avoided → a 10-minute first step").hasSize(1)
                .allSatisfy(b -> assertThat((Integer) b.get("minutes")).isEqualTo(10));

        addTask(token, "Lab report", "WRITING", "2026-12-16", 60, 4);
        mvc.perform(post("/api/adapt/" + proposalId(preview) + "/apply").header("Authorization", bearer(token)))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("PREVIEW_OUTDATED"));
        assertThat((Integer) JsonPath.read(plan(token), "$.plan.version")).isEqualTo(1);

        String fresh = preview(token);
        assertThat(proposalId(fresh)).isNotEqualTo(proposalId(preview));
        mvc.perform(post("/api/adapt/" + proposalId(preview) + "/apply").header("Authorization", bearer(token)))
                .andExpect(status().isNotFound()); // an older proposal is replaced by the new preview
        assertThat((Integer) JsonPath.read(apply(token, proposalId(fresh)), "$.version")).isEqualTo(2);
    }

    @Test
    void rejectingKeepsThePlanAndTheSameReplanIsNotSuggestedAgain() throws Exception {
        String token = student();
        long task = addTask(token, "Biology chapter 7", "READING", "2026-12-18", 150, 3);
        String v1 = generate(token);
        logMiss(token, id(workBlocks(v1, "$.blocks", MONDAY).get(0)), "UNEXPECTED");
        assertThat(stale(token)).isTrue();

        long id = proposalId(preview(token));
        mvc.perform(post("/api/adapt/" + id + "/reject").header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        String after = plan(token);
        assertThat((Integer) JsonPath.read(after, "$.plan.version")).isEqualTo(1);
        assertThat((Boolean) JsonPath.read(after, "$.stale")).as("the student's decision is respected").isFalse();
        mvc.perform(post("/api/adapt/" + id + "/apply").header("Authorization", bearer(token)))
                .andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("select count(*) from adaptation_event where user_id = ? and decision = 'REJECTED'",
                Integer.class, userId(token))).isEqualTo(1);

        addTask(token, "Lab report", "WRITING", "2026-12-16", 60, 4);
        assertThat(stale(token)).as("something new changes the picture again").isTrue();
        mvc.perform(get("/api/account/export").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.replanDecisions.length()").value(1))
                .andExpect(jsonPath("$.replanDecisions[0].decision").value("REJECTED"));
        assertThat(task).isPositive();
    }

    @Test
    void returningAfterDaysAwayIsAFreshStartNotAListOfMisses() throws Exception {
        String token = student();
        addTask(token, "Statistics problem set 5", "PROBLEM_SET", "2026-12-21", 300, 4);
        addTask(token, "Biology chapter 7", "READING", "2026-12-22", 200, 3);
        generate(token);

        setParisTime("2026-12-17", 9, 0); // Thursday: Mon–Wed passed without logging anything
        String preview = preview(token);
        assertThat((Boolean) JsonPath.read(preview, "$.welcomeBack")).isTrue();
        List<String> triggers = JsonPath.read(preview, "$.triggers");
        assertThat(triggers).contains("NEW_DAY", "NOT_LOGGED").doesNotContain("MISS_REPORTED");
        assertThat((String) JsonPath.read(preview, "$.proposal.startDate")).isEqualTo("2026-12-17");
        assertThat(workBlocks(preview, "$.proposal.blocks", null)).allSatisfy(b ->
                assertThat(LocalDate.parse((String) b.get("date"))).isAfterOrEqualTo(LocalDate.of(2026, 12, 17)));
        String all = preview.toLowerCase();
        assertThat(all).doesNotContain("missed").doesNotContain("failed").doesNotContain("behind");
    }

    @Test
    void proposalsArePrivate() throws Exception {
        String owner = student();
        addTask(owner, "Biology chapter 7", "READING", "2026-12-18", 150, 3);
        String v1 = generate(owner);
        logMiss(owner, id(workBlocks(v1, "$.blocks", MONDAY).get(0)), "LOW_ENERGY");
        long id = proposalId(preview(owner));

        String other = student();
        mvc.perform(post("/api/adapt/" + id + "/apply").header("Authorization", bearer(other)))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/adapt/" + id + "/reject").header("Authorization", bearer(other)))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/adapt/preview").header("Authorization", bearer(other)))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("NO_PLAN_YET"));
        assertThat((Integer) JsonPath.read(apply(owner, id), "$.version")).isEqualTo(2);
    }
}
