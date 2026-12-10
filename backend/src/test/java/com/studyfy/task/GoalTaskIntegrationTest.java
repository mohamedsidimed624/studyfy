package com.studyfy.task;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.studyfy.support.ApiTestBase;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class GoalTaskIntegrationTest extends ApiTestBase {

    private long createGoal(String token) throws Exception {
        String json = mvc.perform(post("/api/goals").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Pass statistics","horizon":"TERM","importance":5,"reason":"Core module"}"""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.horizon").value("TERM"))
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }

    private long createTask(String token, Long goalId, int estimate) throws Exception {
        String json = mvc.perform(post("/api/tasks").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Problem set 5","type":"PROBLEM_SET","dueDate":"2026-12-18","importance":4,
                                 "estimateMin":%d,"goalId":%s,"firstStep":"Attempt problem 1"}"""
                                .formatted(estimate, goalId)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }

    @Test
    void goalCrud() throws Exception {
        String token = registerAndGetToken();
        long id = createGoal(token);
        mvc.perform(put("/api/goals/" + id).header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Pass statistics well","horizon":"TERM","importance":4}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Pass statistics well"))
                .andExpect(jsonPath("$.importance").value(4));
        mvc.perform(get("/api/goals").header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        mvc.perform(delete("/api/goals/" + id).header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/goals").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void goalValidation() throws Exception {
        String token = registerAndGetToken();
        mvc.perform(post("/api/goals").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"","horizon":"TERM","importance":9}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.length()").value(2));
    }

    @Test
    void taskCrudLinkedToGoal() throws Exception {
        String token = registerAndGetToken();
        long goal = createGoal(token);
        long task = createTask(token, goal, 120);
        mvc.perform(put("/api/tasks/" + task).header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Problem set 5","type":"PROBLEM_SET","importance":4,"estimateMin":90,
                                 "goalId":%d,"status":"DONE"}""".formatted(goal)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estimateMin").value(90))
                .andExpect(jsonPath("$.status").value("DONE"));
        // deleting the goal keeps the task but unlinks it
        mvc.perform(delete("/api/goals/" + goal).header("Authorization", bearer(token))).andExpect(status().isNoContent());
        mvc.perform(get("/api/tasks").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$[0].goalId").doesNotExist());
    }

    @Test
    void splitPreservesTotalEstimate() throws Exception {
        String token = registerAndGetToken();
        long task = createTask(token, null, 100);
        String json = mvc.perform(post("/api/tasks/" + task + "/split").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"steps":[{"title":"Problems 1-3"},{"title":"Problems 4-6"},{"title":"Check answers","estimateMin":20}]}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.parent.status").value("SPLIT"))
                .andExpect(jsonPath("$.steps.length()").value(3))
                .andReturn().getResponse().getContentAsString();
        List<Integer> minutes = JsonPath.read(json, "$.steps[*].estimateMin");
        assertThat(minutes).containsExactly(40, 40, 20);
        assertThat(minutes.stream().mapToInt(Integer::intValue).sum()).isEqualTo(100);
        List<Integer> parents = JsonPath.read(json, "$.steps[*].parentTaskId");
        assertThat(parents).allMatch(p -> p.longValue() == task);

        // cannot split again, cannot split a step
        mvc.perform(post("/api/tasks/" + task + "/split").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"steps":[{"title":"a"},{"title":"b"}]}"""))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("CANNOT_SPLIT"));
        long step = ((Number) JsonPath.read(json, "$.steps[0].id")).longValue();
        mvc.perform(post("/api/tasks/" + step + "/split").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"steps":[{"title":"a"},{"title":"b"}]}"""))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("CANNOT_SPLIT_STEP"));
    }

    @Test
    void splitRejectsMismatchedEstimates() throws Exception {
        String token = registerAndGetToken();
        long task = createTask(token, null, 60);
        mvc.perform(post("/api/tasks/" + task + "/split").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"steps":[{"title":"a","estimateMin":30},{"title":"b","estimateMin":20}]}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("SPLIT_ESTIMATE_MISMATCH"));
        mvc.perform(post("/api/tasks/" + task + "/split").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"steps":[{"title":"only one"}]}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_FAILED"));
    }
}
